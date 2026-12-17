"""Savora V2 regression tests. Use DJANGO_SETTINGS_MODULE=Backend.test_settings."""
import json
from django.test import TestCase
from .models import Users, FoodItems
from .views import _issue_token

class V2CustomerEndpointsTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.alice=Users.objects.create(name='Alice',email='alice-v2@example.test',password='hashed')
        cls.bob=Users.objects.create(name='Bob',email='bob-v2@example.test',password='hashed')
        FoodItems.objects.create(foodname='Masala Dosa',price='99.00',category='South Indian',imagename='/food/masala-dosa.jpg',isavailable=1,stock=20,trackinventory=1)
        FoodItems.objects.create(foodname='Chicken Biryani',price='249.00',category='Main Course',imagename='/food/chicken-biryani.jpg',isavailable=1,stock=15,trackinventory=1)

    def auth(self,user):
        return {'HTTP_AUTHORIZATION':'Bearer '+_issue_token(user.user_id,user.token_version)}

    def request_json(self,path,obj,user=None,method='post'):
        return getattr(self.client,method)(path,data=json.dumps(obj),content_type='application/json',**(self.auth(user) if user else {}))

    def test_favorites_require_auth_and_are_isolated(self):
        self.assertEqual(self.client.get('/v2/favorites/').status_code,401)
        f=FoodItems.objects.first()
        self.assertEqual(self.request_json('/v2/favorites/',{'foodId':f.foodid},self.alice).status_code,200)
        self.assertIn(f.foodid,self.client.get('/v2/favorites/',**self.auth(self.alice)).json()['foodIds'])
        self.assertNotIn(f.foodid,self.client.get('/v2/favorites/',**self.auth(self.bob)).json()['foodIds'])

    def test_addresses_need_valid_address_and_account(self):
        self.assertEqual(self.request_json('/v2/addresses/',{'address':'short'},self.alice).status_code,400)
        response=self.request_json('/v2/addresses/',{'address':'12, Second Main Road, Bengaluru','label':'Home'},self.alice)
        self.assertEqual(response.status_code,201)
        self.assertEqual(len(self.client.get('/v2/addresses/',**self.auth(self.alice)).json()['items']),1)
        self.assertEqual(len(self.client.get('/v2/addresses/',**self.auth(self.bob)).json()['items']),0)

    def test_budget_tool_uses_real_menu_prices(self):
        response=self.request_json('/v2/echo/',{'message':'Build a meal under 300','sessionId':'guest_savora_test_123'})
        self.assertEqual(response.status_code,200)
        data=response.json()
        self.assertEqual(data['tool'],'build_meal')
        self.assertLessEqual(sum(float(x['Price']) for x in data['items']),300)

    def test_invalid_guest_key_rejected(self):
        response=self.request_json('/v2/echo/',{'message':'Find dosa','sessionId':'user_1'})
        self.assertEqual(response.status_code,400)
