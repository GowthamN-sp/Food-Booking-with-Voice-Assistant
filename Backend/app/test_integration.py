"""Database-backed API regressions. Gateway/AI calls are mocked, not charged."""
import hashlib
import hmac
import json
import os
from datetime import timedelta
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch, MagicMock
from django.contrib.auth.hashers import make_password
from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import Client, TestCase, override_settings
from django.utils import timezone
from razorpay.errors import SignatureVerificationError
from .models import FoodItems, Orders, Users, SessionCarts
from .views import _issue_token, _legacy_password_check


@override_settings(AUTH_RATE_LIMIT=100, VOICE_RATE_LIMIT=100, VOICE_GLOBAL_RATE_LIMIT=100)
class APIIntegrationTests(TestCase):
    def setUp(self):
        self.food = FoodItems.objects.create(foodname='Masala Dosa', category='South Indian', price='99.00', imagename='/food/masala-dosa.svg', stock=10, trackinventory=1)
        self.user = Users.objects.create(name='Portfolio User', email='test@example.com', password=make_password('Demo-pass-984!'))
        self.headers = {'HTTP_AUTHORIZATION': 'Bearer ' + _issue_token(self.user.pk)}
        self.guest = 'guest_550e8400-e29b-41d4-a716-446655440000'

    def post(self, path, data, auth=True):
        return self.client.post(path, json.dumps(data), content_type='application/json', **(self.headers if auth else {}))

    def order(self, method='COD'):
        return self.post('/create-order/', {'items': [{'FoodID': self.food.pk, 'Quantity': 2, 'Price': '0.01'}], 'paymentMethod': method, 'deliveryAddress': '123 Portfolio Street, Bengaluru', 'phone': '9876543210'})

    def test_health_and_menu_case_preserved(self):
        self.assertEqual(self.client.get('/health/').status_code, 200)
        with self.settings(SECURE_SSL_REDIRECT=True):
            secure_client = Client()
            self.assertEqual(secure_client.get('/health/').status_code, 200)
            self.assertEqual(secure_client.get('/').status_code, 301)
        menu = self.client.get('/').json()
        self.assertEqual(menu[0]['FoodName'], 'Masala Dosa')
        self.assertEqual(menu[0]['Price'], '99.00')
        self.assertEqual(menu[0]['Quantity'], 0)

    def test_signup_login_logout_revokes_token(self):
        response = self.post('/signup/', {'name': 'New User', 'email': 'NEW@example.com', 'password': 'Distinct-pass-938!'}, False)
        self.assertEqual(response.status_code, 201, response.content)
        uid = response.json()['user']['user_id']
        self.assertTrue(uid)
        account = Users.objects.get(pk=uid)
        self.assertNotEqual(account.password, 'Distinct-pass-938!')
        login = self.post('/login/', {'email': 'new@example.com', 'password': 'Distinct-pass-938!'}, False)
        self.assertEqual(login.status_code, 200)
        headers = {'HTTP_AUTHORIZATION': 'Bearer ' + login.json()['token']}
        self.assertEqual(self.client.post(f'/logout/{uid}/', **headers).status_code, 200)
        self.assertEqual(self.client.get(f'/orders/{uid}/', **headers).status_code, 401)
        self.assertEqual(self.post('/login/', {'email': 'new@example.com', 'password': 'wrong'}, False).status_code, 401)

    def test_password_hash_cannot_be_used_as_password(self):
        self.assertEqual(_legacy_password_check(self.user.password, self.user.password), (False, False))

    def test_guest_transfer_is_idempotent_and_carts_are_private(self):
        response = self.post('/session-cart/', {'sessionId': self.guest, 'foodId': self.food.pk, 'delta': 2}, False)
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(self.client.get('/?sessionId=' + self.guest).json()[0]['Quantity'], 2)
        self.assertEqual(self.client.get('/?sessionId=guest_someone_else').json()[0]['Quantity'], 0)
        for _ in range(2):
            self.assertEqual(self.post('/session-cart/transfer/', {'sessionId': self.guest}).status_code, 200)
        self.assertEqual(self.client.get('/', **self.headers).json()[0]['Quantity'], 2)
        self.assertEqual(self.client.get(f'/session-cart/user_{self.user.pk}/').status_code, 403)
        self.assertEqual(self.post('/session-cart/', {'sessionId': f'user_{self.user.pk}', 'foodId': self.food.pk, 'delta': 1}, False).status_code, 400)
        self.assertEqual(self.client.delete(f'/session-cart/clear/user_{self.user.pk}/', **self.headers).status_code, 200)
        self.assertFalse(SessionCarts.objects.exists())

    def test_cart_stock_limit(self):
        response = self.post(f'/update-quantity/{self.food.pk}/', {'quantity': 11})
        self.assertEqual(response.status_code, 409)
        self.assertFalse(SessionCarts.objects.exists())

    def test_cod_uses_server_price_reserves_stock_and_owns_order(self):
        result = self.order()
        self.assertEqual(result.status_code, 201, result.content)
        self.assertEqual(result.json()['amount'], '198.00')
        self.food.refresh_from_db(); self.assertEqual(self.food.stock, 8)
        history = self.client.get(f'/orders/{self.user.pk}/', **self.headers)
        self.assertEqual(history.json()[0]['payment_status'], 'cod_due')
        self.assertEqual(self.client.get(f'/orders/{self.user.pk + 1}/', **self.headers).status_code, 403)
        self.assertEqual(self.post('/update-order-status/' + result.json()['orderId'] + '/', {'status': 'confirmed'}).status_code, 403)

    @override_settings(CORS_ALLOWED_ORIGINS=['https://savora.vercel.app'])
    def test_cross_origin_bearer_preflight_and_no_shared_cache(self):
        allowed = self.client.options('/create-order/', HTTP_ORIGIN='https://savora.vercel.app', HTTP_ACCESS_CONTROL_REQUEST_METHOD='POST', HTTP_ACCESS_CONTROL_REQUEST_HEADERS='authorization,content-type')
        self.assertEqual(allowed['Access-Control-Allow-Origin'], 'https://savora.vercel.app')
        blocked = self.client.options('/create-order/', HTTP_ORIGIN='https://evil.example', HTTP_ACCESS_CONTROL_REQUEST_METHOD='POST')
        self.assertNotIn('Access-Control-Allow-Origin', blocked)
        self.assertEqual(self.client.get('/')['Cache-Control'], 'no-store')

    @patch.dict(os.environ, {'GROQ_API_KEY': '', 'OPENAI_API_KEY': 'not-enabled'})
    @patch('app.views.OpenAI')
    def test_free_voice_fallback_and_missing_quantity(self, ai):
        response = self.post('/voice/', {'transcript': 'add masala dosa'}, False)
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(response.json()['aiResponse']['items'][0]['quantity'], 1)
        summary = self.post('/voice/', {'transcript': 'show my cart total'}, False)
        self.assertEqual(summary.json()['aiResponse']['command'], 'CART_SUMMARY')
        ai.assert_not_called()

    @patch.dict(os.environ, {'GROQ_API_KEY': 'test-groq-key', 'OPENAI_API_KEY': 'disabled-paid-key'})
    @patch('app.views.OpenAI')
    def test_groq_outage_falls_back_without_paid_call(self, ai):
        ai.side_effect = TimeoutError('provider timeout')
        response = self.post('/voice/', {'transcript': 'add two masala dosas'}, False)
        self.assertEqual(response.json()['aiResponse']['command'], 'ORDER')
        self.assertEqual(ai.call_count, 1)
        self.assertEqual(ai.call_args.kwargs['base_url'], 'https://api.groq.com/openai/v1')

    @override_settings(VOICE_GLOBAL_RATE_LIMIT=1)
    @patch.dict(os.environ, {'GROQ_API_KEY': ''})
    def test_voice_limit_returns_retry_after(self):
        self.assertEqual(self.post('/voice/', {'transcript': 'open menu'}, False).status_code, 200)
        response = self.post('/voice/', {'transcript': 'open menu'}, False)
        self.assertEqual(response.status_code, 429)
        self.assertEqual(response['Retry-After'], '60')

    @override_settings(AUTH_RATE_LIMIT=1)
    def test_auth_limit(self):
        self.post('/login/', {'email': 'none@example.com', 'password': 'wrong'}, False)
        self.assertEqual(self.post('/login/', {}, False).status_code, 429)

    @patch.dict(os.environ, {'RAZORPAY_KEY_ID': 'rzp_test_portfolio', 'RAZORPAY_KEY_SECRET': 'test-gateway-secret'})
    @patch('app.views.razorpay.Client')
    def test_payment_capture_verification_and_replay(self, gateway):
        gateway.return_value.order.create.return_value = {'id': 'order_test_123'}
        result = self.order('RAZORPAY')
        self.assertEqual(result.status_code, 201, result.content)
        oid = result.json()['orderId']
        details = {'orderId': oid, 'razorpay_order_id': 'order_test_123', 'razorpay_payment_id': 'pay_test_123', 'razorpay_signature': 'bad'}
        gateway.return_value.utility.verify_payment_signature.side_effect = SignatureVerificationError('bad signature')
        self.assertEqual(self.post('/verify-payment/', details).status_code, 400)
        self.assertEqual(Orders.objects.get(order_id=oid).payment_status, 'pending')
        gateway.return_value.utility.verify_payment_signature.side_effect = None
        gateway.return_value.payment.fetch.return_value = {'order_id': 'order_test_123', 'amount': 1, 'currency': 'INR', 'status': 'captured'}
        self.assertEqual(self.post('/verify-payment/', details).status_code, 400)
        gateway.return_value.payment.fetch.return_value['amount'] = 19800
        self.assertEqual(self.post('/verify-payment/', details).status_code, 200)
        self.assertEqual(self.post('/verify-payment/', details).status_code, 200)
        self.assertEqual(Orders.objects.get(order_id=oid).payment_status, 'paid')
        self.food.refresh_from_db(); self.assertEqual(self.food.stock, 8)

    @patch.dict(os.environ, {'RAZORPAY_KEY_ID': 'rzp_live_unwanted', 'RAZORPAY_KEY_SECRET': 'test-gateway-secret'})
    def test_live_payment_keys_are_rejected(self):
        self.assertEqual(self.order('RAZORPAY').status_code, 503)
        self.assertFalse(Orders.objects.exists())

    @patch.dict(os.environ, {'RAZORPAY_KEY_ID': 'rzp_test_portfolio', 'RAZORPAY_KEY_SECRET': 'test-gateway-secret'})
    @patch('app.views.razorpay.Client')
    def test_gateway_failure_releases_stock(self, gateway):
        gateway.return_value.order.create.side_effect = RuntimeError('gateway down')
        self.assertEqual(self.order('RAZORPAY').status_code, 502)
        self.food.refresh_from_db(); self.assertEqual(self.food.stock, 10)
        self.assertEqual(Orders.objects.get().order_status, 'cancelled')

    @patch.dict(os.environ, {'RAZORPAY_WEBHOOK_SECRET': 'test-webhook-secret'})
    def test_signed_webhook_and_expiry_are_idempotent(self):
        order = Orders.objects.create(order_id='SAV-TEST', razorpay_order_id='order_test', amount='99', payment_method='RAZORPAY', user_id=self.user.pk, payment_status='pending', order_status='awaiting_payment', items=json.dumps([{'food_id': self.food.pk, 'quantity': 1, 'stock_reserved': True}]))
        self.food.stock=9; self.food.save()
        Orders.objects.filter(pk=order.pk).update(created_at=timezone.now()-timedelta(hours=1))
        call_command('expire_savora_pending_orders', stdout=StringIO())
        call_command('expire_savora_pending_orders', stdout=StringIO())
        self.food.refresh_from_db(); self.assertEqual(self.food.stock,10)
        body=json.dumps({'event':'payment.captured','payload':{'payment':{'entity':{'id':'pay_test','order_id':'order_test','amount':9900,'currency':'INR','status':'captured'}}}}).encode()
        self.assertEqual(self.client.post('/razorpay/webhook/',body,content_type='application/json',HTTP_X_RAZORPAY_SIGNATURE='invalid').status_code,400)
        signature=hmac.new(b'test-webhook-secret',body,hashlib.sha256).hexdigest()
        for _ in range(2):
            self.assertEqual(self.client.post('/razorpay/webhook/',body,content_type='application/json',HTTP_X_RAZORPAY_SIGNATURE=signature).status_code,200)
        order.refresh_from_db(); self.assertEqual(order.payment_status,'paid'); self.assertEqual(order.order_status,'cancelled')
        self.food.refresh_from_db(); self.assertEqual(self.food.stock,10)

    def test_seed_and_menu_transfer_preserve_existing_data(self):
        call_command('seed_food_items', stdout=StringIO()); count=FoodItems.objects.count()
        call_command('seed_food_items', stdout=StringIO()); self.assertEqual(FoodItems.objects.count(),count)
        self.food.refresh_from_db(); self.assertEqual(self.food.stock,10)
        with TemporaryDirectory() as temp:
            path=Path(temp)/'menu.json'
            call_command('menu_data','export',str(path),stdout=StringIO())
            call_command('menu_data','import',str(path),stdout=StringIO())
            call_command('menu_data','import',str(path),apply=True,stdout=StringIO())
            self.assertEqual(FoodItems.objects.count(),count)
            with self.assertRaises(CommandError):
                call_command('menu_data','export',str(path),stdout=StringIO())
            data=json.loads(path.read_text(encoding='utf-8'))
            data['items'][0]['price']='-1'; path.write_text(json.dumps(data),encoding='utf-8')
            with self.assertRaises(CommandError):
                call_command('menu_data','import',str(path),apply=True,stdout=StringIO())
            self.assertEqual(FoodItems.objects.count(),count)

    @patch.dict(os.environ, {'GROQ_API_KEY': 'test-groq-key', 'OPENAI_API_KEY': ''})
    @patch('app.views.OpenAI')
    def test_groq_structured_response_is_validated(self, ai):
        response = MagicMock()
        response.choices[0].message.content = json.dumps({'command': 'ORDER', 'items': [{'name': 'Masala Dosa', 'quantity': 2}]})
        client = ai.return_value.__enter__.return_value
        client.chat.completions.create.return_value = response
        result = self.post('/voice/', {'transcript': 'please add two dosas'}, False)
        self.assertEqual(result.json()['aiResponse']['items'], [{'name': 'Masala Dosa', 'quantity': 2}])
        self.assertEqual(client.chat.completions.create.call_args.kwargs['model'], 'openai/gpt-oss-20b')
        response.choices[0].message.content = 'not json'
        result = self.post('/voice/', {'transcript': 'add masala dosa'}, False)
        self.assertTrue(result.json()['fallback'])
        self.assertEqual(result.json()['aiResponse']['command'], 'ORDER')

    @override_settings(ALLOW_OPENAI_FALLBACK=True)
    @patch.dict(os.environ, {'GROQ_API_KEY': 'test-groq-key', 'OPENAI_API_KEY': 'opted-in-key'})
    @patch('app.views.OpenAI')
    def test_paid_fallback_requires_explicit_opt_in(self, ai):
        ai.side_effect = TimeoutError('test provider timeout')
        self.post('/voice/', {'transcript': 'open menu'}, False)
        self.assertEqual(ai.call_count, 2)
        self.assertEqual(ai.call_args.kwargs['base_url'], 'https://api.openai.com/v1')

    def test_fractional_and_boolean_quantities_rejected(self):
        for value in (1.5, True, '1.5'):
            self.assertEqual(self.post(f'/update-quantity/{self.food.pk}/', {'quantity': value}).status_code, 400)

    def test_missing_auth_and_invalid_json(self):
        self.assertEqual(self.post('/create-order/', {}, False).status_code, 401)
        response = self.client.post('/voice/', 'invalid', content_type='application/json')
        self.assertEqual(response.status_code, 400)
        response = self.post('/voice/', {'transcript': 'a' * 501}, False)
        self.assertEqual(response.status_code, 400)

    def test_portable_migration_adopts_existing_tables_without_ddl(self):
        from importlib import import_module
        from types import SimpleNamespace
        from django.apps import apps
        from django.db import connection
        migration = import_module('app.migrations.0002_portable_schema')
        editor = SimpleNamespace(connection=connection, create_model=MagicMock())
        migration.adopt_or_create(apps, editor)
        editor.create_model.assert_not_called()

    @patch.dict(os.environ, {'RAZORPAY_KEY_ID': 'rzp_test_portfolio', 'RAZORPAY_KEY_SECRET': 'test-gateway-secret'})
    @patch('app.views.razorpay.Client')
    def test_capture_racing_with_expiry_does_not_reopen_order(self, gateway):
        gateway.return_value.order.create.return_value = {'id': 'order_race'}
        result = self.order('RAZORPAY')
        oid = result.json()['orderId']
        def fetch_payment(_):
            from .views import _cancel_pending_order_and_release
            _cancel_pending_order_and_release(oid, 'expired')
            return {'order_id': 'order_race', 'amount': 19800, 'currency': 'INR', 'status': 'captured'}
        gateway.return_value.payment.fetch.side_effect = fetch_payment
        result = self.post('/verify-payment/', {'orderId': oid, 'razorpay_order_id': 'order_race', 'razorpay_payment_id': 'pay_race', 'razorpay_signature': 'verified-by-mock'})
        self.assertEqual(result.status_code, 200)
        self.assertTrue(result.json()['manualRefundReview'])
        self.assertEqual(Orders.objects.get(order_id=oid).order_status, 'cancelled')
        self.food.refresh_from_db(); self.assertEqual(self.food.stock, 10)
