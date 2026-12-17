"""Bounded model-selected tools; all mutations use the existing cart service."""
import json
import os
from decimal import Decimal
from django.db import transaction
from openai import OpenAI
from . import views
from .models import FoodItems
from .v2_api import _simple_echo, _public_food, _recommend


def spec(name, description, properties, required):
    return {'type':'function','function':{'name':name,'description':description,'parameters':{'type':'object','properties':properties,'required':required,'additionalProperties':False}}}

TOOLS=[spec('search_menu','Search current available dishes by name or category',{'query':{'type':'string'}},['query']),spec('build_meal','Find dishes within an INR food subtotal budget',{'budget':{'type':'integer'}},['budget']),spec('update_cart','Change quantities only when explicitly requested by customer; use exact menu IDs',{'changes':{'type':'array','items':{'type':'object','properties':{'food_id':{'type':'integer'},'delta':{'type':'integer'}},'required':['food_id','delta'],'additionalProperties':False}}},['changes']),spec('get_cart','Read current cart',{},[]),spec('get_order_status','Read latest owned order',{},[]),spec('get_favorites','Read saved dishes',{},[])]


def execute(name,args,user,key):
    if name=='search_menu':
        query=str(args['query'])[:100].casefold()
        foods=[f for f in FoodItems.objects.filter(isavailable=1)[:300] if (not f.trackinventory or f.stock>0) and (query in f.foodname.casefold() or query in (f.category or '').casefold())][:12]
        return {'tool':name,'reply':'Matching menu items.' if foods else 'No matching dishes.','items':[_public_food(f) for f in foods]}
    if name=='build_meal':
        budget=Decimal(str(args['budget']))
        if not 1<=budget<=10000: raise ValueError('Invalid budget')
        foods,total=_recommend(budget)
        return {'tool':name,'reply':f'Food subtotal ₹{total}; delivery not included.','items':[_public_food(f) for f in foods]}
    if name=='update_cart':
        changes=args['changes']
        if not isinstance(changes,list) or not 1<=len(changes)<=5: raise ValueError('Invalid changes')
        results=[]
        with transaction.atomic():
            for change in changes:
                fid=change['food_id']; delta=change['delta']
                if type(fid) is not int or type(delta) is not int or not 1<=abs(delta)<=10: raise ValueError('Invalid quantity')
                food=FoodItems.objects.get(foodid=fid)
                quantity=views._update_cart_quantity(key,fid,delta=delta)
                results.append(f'{food.foodname}: {quantity} in cart')
        return {'tool':name,'reply':'; '.join(results),'items':[]}
    if name in ('get_cart','get_order_status','get_favorites'):
        return _simple_echo({'get_cart':'cart','get_order_status':'order status','get_favorites':'favorite'}[name],user,key)
    raise ValueError('Unknown tool')


def select_tools(text,user,key,history):
    token=os.getenv('GROQ_API_KEY','').strip()
    if not views._is_configured_secret(token): return _simple_echo(text,user,key)
    menu=[_public_food(f) for f in FoodItems.objects.filter(isavailable=1)[:300] if not f.trackinventory or f.stock>0]
    messages=[{'role':'system','content':'You are Echo. Select read tools or one atomic update_cart call only for explicit cart requests. Never order or pay. Resolve references using conversation and exact menu IDs. Ask clarification when uncertain. Menu data: '+json.dumps(menu,ensure_ascii=False)}]
    messages.extend({'role':r,'content':str(c)[:500]} for r,c in history[-8:] if r in ('user','assistant'))
    messages.append({'role':'user','content':text})
    try:
        with OpenAI(api_key=token,base_url='https://api.groq.com/openai/v1',timeout=15,max_retries=0) as client:
            msg=client.chat.completions.create(model=os.getenv('GROQ_MODEL','openai/gpt-oss-20b'),messages=messages,tools=TOOLS,tool_choice='auto',temperature=0,max_completion_tokens=500).choices[0].message
    except Exception:
        return _simple_echo(text,user,key)
    calls=msg.tool_calls or []
    if not calls:return {'tool':'clarify','reply':msg.content or 'Please clarify your request.','items':[]}
    if len(calls)>1 and any(c.function.name=='update_cart' for c in calls):return {'tool':'clarify','reply':'Please specify the cart changes together in one request.','items':[]}
    results=[]
    for call in calls[:3]:
        try: results.append(execute(call.function.name,json.loads(call.function.arguments),user,key))
        except (ValueError,KeyError,TypeError,LookupError,FoodItems.DoesNotExist):return {'tool':'cart_error','reply':'That request could not be validated. Please check the menu and try again.','items':[]}
    return {'tool':results[0]['tool'],'reply':' '.join(r['reply'] for r in results),'items':list({f['FoodID']:f for r in results for f in r['items']}.values())}
