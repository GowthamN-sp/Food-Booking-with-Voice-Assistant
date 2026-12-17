"""Savora V2 additive endpoints. Existing payment and cart authorization stays in views.py."""
from __future__ import annotations
import json
import logging
import re
from decimal import Decimal
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
from django.db import transaction
from . import views
from .models import FoodItems, Orders
from .v2_models import Favorite, SavedAddress, EchoMessage
from .rate_limits import rate_limit

logger=logging.getLogger(__name__)

def _body(request):
    try:
        data=json.loads(request.body or b'{}')
        return data if isinstance(data,dict) else None
    except (ValueError,UnicodeDecodeError):return None

def _json_error(message,status=400):return JsonResponse({'success':False,'error':message},status=status)

def _user(request):
    return views._require_user(request)

@csrf_exempt
@require_http_methods(['GET','POST','DELETE'])
def favorites(request):
    user,error=_user(request)
    if error:return error
    uid=user['user_id']
    if request.method=='GET':
        return JsonResponse({'success':True,'foodIds':list(Favorite.objects.filter(user_id=uid).values_list('food_id',flat=True))})
    data=_body(request)
    if data is None:return _json_error('Invalid JSON.')
    try:fid=views._integer(data.get('foodId'))
    except (ValueError,TypeError):return _json_error('A valid food ID is required.')
    if request.method=='POST':
        if not FoodItems.objects.filter(foodid=fid).exists():return _json_error('Food item not found.',404)
        Favorite.objects.get_or_create(user_id=uid,food_id=fid)
    else:Favorite.objects.filter(user_id=uid,food_id=fid).delete()
    return JsonResponse({'success':True,'foodId':fid})

@csrf_exempt
@require_http_methods(['GET','POST','DELETE'])
def addresses(request):
    user,error=_user(request)
    if error:return error
    uid=user['user_id']
    if request.method=='GET':
        return JsonResponse({'success':True,'items':list(SavedAddress.objects.filter(user_id=uid).order_by('-created_at').values('id','label','address','latitude','longitude'))})
    data=_body(request)
    if data is None:return _json_error('Invalid JSON.')
    if request.method=='DELETE':
        try:aid=views._integer(data.get('id'))
        except (ValueError,TypeError):return _json_error('A valid address ID is required.')
        count,_=SavedAddress.objects.filter(user_id=uid,id=aid).delete()
        return JsonResponse({'success':bool(count)})
    address=str(data.get('address') or '').strip()
    label=str(data.get('label') or 'Home').strip()[:60]
    if not 10<=len(address)<=500:return _json_error('Enter a complete delivery address (10–500 characters).')
    if SavedAddress.objects.filter(user_id=uid).count()>=10:return _json_error('Maximum ten saved addresses.',409)
    lat=lon=None
    try:
        if data.get('latitude') is not None and data.get('longitude') is not None:
            lat=Decimal(str(data['latitude']));lon=Decimal(str(data['longitude']))
            if not (-90<=lat<=90 and -180<=lon<=180):raise ValueError()
    except (ValueError,TypeError,ArithmeticError):return _json_error('Invalid coordinates.')
    obj=SavedAddress.objects.create(user_id=uid,label=label,address=address,latitude=lat,longitude=lon)
    return JsonResponse({'success':True,'id':obj.id},status=201)

def _public_food(item):
    return {'FoodID':item.foodid,'FoodName':item.foodname,'Price':str(item.price),'Category':item.category,'ImageName':item.imagename,'IsAvailable':item.isavailable}

def _recommend(budget,category=None):
    foods=FoodItems.objects.filter(isavailable=1,price__gt=0).order_by('price','foodid')
    if category:foods=foods.filter(category__iexact=category)
    selected=[];total=Decimal('0')
    for f in foods:
        if len(selected)>=3:break
        if (f.trackinventory and f.stock<=0):continue
        if total+f.price<=budget:selected.append(f);total+=f.price
    return selected,total

def _simple_echo(text,user,session_key):
    """Deterministic, server-authorized functions; no arbitrary SQL or payment operations."""
    query=text.casefold().strip()
    foods=list(FoodItems.objects.filter(isavailable=1).order_by('foodid')[:300])
    matches=[f for f in foods if f.foodname.casefold() in query]
    if any(word in query for word in ('budget','meal','under ₹','under rs','under ')):
        m=re.search(r'(?:under|budget|below)\s*(?:rs\.?|₹)?\s*(\d{2,5})',query)
        budget=Decimal(m.group(1)) if m else Decimal('400')
        budget=min(max(budget,Decimal('100')),Decimal('5000'))
        chosen,total=_recommend(budget)
        return {'reply':f'A meal option within ₹{budget}: '+', '.join(f.foodname for f in chosen)+f'. Listed subtotal ₹{total}. Checkout calculates final charges.' if chosen else 'No available dishes fit that budget.','tool':'build_meal','items':[_public_food(f) for f in chosen]}
    if 'cart' in query and not any(x in query for x in ('add','remove','delete')):
        with views.connection.cursor() as cur:
            quantities=views._get_cart_quantities(cur,session_key)
        chosen=[f for f in foods if f.foodid in quantities]
        total=sum((f.price*quantities[f.foodid] for f in chosen),Decimal('0'))
        return {'reply':f'You have {sum(quantities.values())} items in your cart. Menu subtotal ₹{total}.','tool':'get_cart','items':[_public_food(f) for f in chosen]}
    if matches and any(word in query for word in ('add','remove','delete')):
        if len(matches)!=1:return {'reply':'Please specify one dish at a time for cart changes.','tool':'clarify','items':[]}
        food=matches[0]
        if not session_key:return {'reply':'Start a guest session or sign in first.','tool':'clarify','items':[]}
        qty_match=re.search(r'\b([1-9]|10)\b',query)
        quantity=int(qty_match.group(1)) if qty_match else 1
        if quantity>3:return {'reply':'For safety, add or remove up to three portions per request.','tool':'clarify','items':[]}
        delta=-quantity if any(word in query for word in ('remove','delete')) else quantity
        try:views._update_cart_quantity(session_key,food.foodid,delta=delta)
        except (ValueError,LookupError) as exc:return {'reply':str(exc),'tool':'cart_error','items':[]}
        return {'reply':f'{"Removed" if delta<0 else "Added"} {quantity} × {food.foodname} {"from" if delta<0 else "to"} your cart.','tool':'update_cart','items':[_public_food(food)]}
    if any(word in query for word in ('status','track','order')):
        if not user:return {'reply':'Please sign in to check your order status.','tool':'sign_in','items':[]}
        recent=Orders.objects.filter(user_id=user['user_id']).order_by('-created_at').first()
        return {'reply':f'Your latest order {recent.order_id}: {recent.order_status}. Payment: {recent.payment_status}.' if recent else 'You have no orders yet.','tool':'get_order_status','items':[]}
    if 'favorite' in query and user:
        ids=Favorite.objects.filter(user_id=user['user_id']).values_list('food_id',flat=True)
        chosen=[f for f in foods if f.foodid in ids]
        return {'reply':'Here are your saved dishes.' if chosen else 'You have not saved any favorites yet.','tool':'get_favorites','items':[_public_food(f) for f in chosen]}
    words=[w for w in re.findall(r'[\w]+',query) if len(w)>3]
    chosen=[f for f in foods if any(w in f.foodname.casefold() or w in (f.category or '').casefold() for w in words)][:8]
    return {'reply':'Here are matching dishes from the current menu.' if chosen else 'Try asking for pizza, a meal under ₹400, or your cart.','tool':'search_menu','items':[_public_food(f) for f in chosen]}

@csrf_exempt
@rate_limit('voice')
@require_http_methods(['POST'])
def echo_chat(request):
    # Deliberately bounded server-side tool registry. No payments, arbitrary paths or customer lookups.
    data=_body(request)
    if data is None:return _json_error('Invalid JSON.')
    text=str(data.get('message') or '').strip()
    if not 1<=len(text)<=500:return _json_error('Message must be 1–500 characters.')
    user=views._user_from_token(request)
    if request.headers.get('Authorization') and not user:return _json_error('Session expired.',401)
    session_key=views._user_cart_key(user['user_id']) if user else data.get('sessionId','')
    if not user and not views._valid_guest_session_id(session_key):return _json_error('Invalid guest session.',400)
    try:
        result=_simple_echo(text,user,session_key)
        if user:
            uid=user['user_id']
            with transaction.atomic():
                EchoMessage.objects.create(user_id=uid,role='user',content=text)
                EchoMessage.objects.create(user_id=uid,role='assistant',content=result['reply'])
                # Bounded retention; only latest 40 messages kept.
                keep=list(EchoMessage.objects.filter(user_id=uid).order_by('-id').values_list('id',flat=True)[:40])
                EchoMessage.objects.filter(user_id=uid).exclude(id__in=keep).delete()
        return JsonResponse({'success':True,**result})
    except Exception:
        logger.exception('Echo V2 tool execution failed')
        return _json_error('Echo is unavailable. You can still order from the menu.',503)

@csrf_exempt
@require_http_methods(['GET','DELETE'])
def echo_history(request):
    user,error=_user(request)
    if error:return error
    if request.method=='DELETE':
        EchoMessage.objects.filter(user_id=user['user_id']).delete()
        return JsonResponse({'success':True})
    data=list(EchoMessage.objects.filter(user_id=user['user_id']).order_by('-id').values('role','content','created_at')[:40]);data.reverse()
    return JsonResponse({'success':True,'messages':data})
