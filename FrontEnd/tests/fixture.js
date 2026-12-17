// Isolated browser fixture. Never included in the production entry point.
import menu from './menu.fixture.json'
const params = new URLSearchParams(location.search)
const route = params.get('route') || '/menu'
const mode = params.get('mode') || 'guest'
const cart = JSON.parse(sessionStorage.getItem('savora-ui-test-cart') || '{}')
const foods = menu.items.map(item => ({ FoodID: item.foodid, FoodName: item.foodname, Category: item.category, Description: item.description, Price: item.price, ImageName: item.imagename, IsAvailable: item.isavailable, Stock: item.stock, TrackInventory: item.trackinventory, Quantity: cart[item.foodid] || 0 }))
const originalFetch = window.fetch.bind(window)
window.uiRequests = []
window.uiErrors = []
addEventListener('error', event => window.uiErrors.push(event.message))
window.SpeechRecognition = class { start() { this.onerror?.({error:'not-allowed'}) } abort() {} stop() {} }
window.webkitSpeechRecognition = undefined
localStorage.setItem('sessionId','guest_savora_ui_disposable')
if (mode === 'auth') { localStorage.setItem('savoraToken','ui-fixture-token'); localStorage.setItem('user',JSON.stringify({user_id:999999,name:'UI Test Customer',email:'ui-check@example.test'})) }
else { localStorage.removeItem('savoraToken'); localStorage.removeItem('user') }
const json = (data, status=200) => new Response(JSON.stringify(data), { status, headers: {'Content-Type':'application/json'} })
window.fetch = async (input, options={}) => {
 const url = new URL(typeof input === 'string' ? input : input.url, location.origin)
 if (url.port !== '8000') return originalFetch(input, options)
 window.uiRequests.push({path:url.pathname,method:options.method || 'GET'})
 if (mode === 'loading' && url.pathname === '/') await new Promise(resolve=>setTimeout(resolve,1500))
 if (mode === 'error' && url.pathname === '/') return json({error:'Test menu service unavailable'},503)
 if (url.pathname === '/') return json(foods)
 if (url.pathname === '/session-cart/' || url.pathname.startsWith('/update-quantity/')) {
  if(mode==='cart-error') return json({error:'Could not update the cart.'},503)
  const body = JSON.parse(options.body); const id = body.foodId || Number(url.pathname.split('/')[2]); const food = foods.find(item=>item.FoodID===id)
  await new Promise(resolve=>setTimeout(resolve,150))
  food.Quantity = Math.max(0, food.Quantity + (body.delta ?? body.quantity)); cart[id]=food.Quantity; sessionStorage.setItem('savora-ui-test-cart',JSON.stringify(cart)); return json({success:true,newQuantity:food.Quantity})
 }
 if (url.pathname === '/v2/favorites/') return json({success:true,foodIds:[]})
 if (url.pathname === '/v2/addresses/') return json({success:true,items:[]})
 if (url.pathname === '/v2/echo/history/') return json({messages:[]})
 if (url.pathname === '/v2/echo/stream/') {
  const payload = {tool:'build_meal',reply:'Food subtotal: INR 159; delivery not included.',items:foods.filter(food=>[1,10,30].includes(food.FoodID))}
  const reply = 'Here is a meal within your budget.\n\n| Food | Price |\n|---|---|\n| Margherita Pizza | ₹1 |\n| Obbattu | ₹79 |\n| Fresh Lime Soda | ₹79 |\n\n**Subtotal:** ₹159.\nDelivery is calculated at checkout.'
  const encoded = new TextEncoder().encode(`event: tool.completed\ndata: ${JSON.stringify(payload)}\n\nevent: text.delta\ndata: ${JSON.stringify({text:mode==='empty-narration'?'':reply})}\n\nevent: message.completed\ndata: {}\n\n`)
  return new Response(new ReadableStream({start(controller){controller.enqueue(encoded);controller.close()}}),{headers:{'Content-Type':'text/event-stream'}})
 }
 if (url.pathname.startsWith('/orders/')) return json([])
 if (url.pathname === '/login/' || url.pathname === '/signup/') return json({success:true,token:'ui-fixture-token',user:{user_id:999999,name:'UI Test Customer',email:'ui-check@example.test'}})
 if (url.pathname === '/session-cart/transfer/') return json({success:true})
 if (url.pathname === '/create-order/' || url.pathname === '/verify-payment/') throw Error('Payment is intentionally blocked in UI checks')
 throw Error(`Unmocked fixture request: ${url.pathname}`)
}
history.replaceState(null,'',route)
await import('/src/main.jsx')
