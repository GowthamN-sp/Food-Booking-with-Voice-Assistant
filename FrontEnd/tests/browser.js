const frame=document.querySelector('#app'), output=document.querySelector('#results')
const prior = new URLSearchParams(location.search).has('flows') ? await fetch('/tests/matrix-results.json').then(response=>response.json()) : []
const report={layout:prior,flows:[],errors:[],network:[],started:new Date().toISOString()}
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const until=async(fn,label,timeout=15000)=>{const start=Date.now();while(Date.now()-start<timeout){const value=fn();if(value)return value;await wait(40)}throw Error(`Timed out: ${label}`)}
const show=()=>{output.textContent=JSON.stringify({layouts:report.layout.length,layoutFailures:report.layout.filter(row=>!row.pass||row.footerClear===false),flows:report.flows,errors:report.errors,finished:report.finished,pass:report.pass},null,2)}
const check=(name,condition,detail='')=>{report.flows.push({name,pass:!!condition,detail});show()}
const load=async(route,width=390,mode='guest')=>{
 frame.style.width=width+'px';frame.src=`/tests/fixture.html?route=${encodeURIComponent(route)}&mode=${mode}&run=${Date.now()}`
 await new Promise(resolve=>frame.onload=resolve)
 await until(()=>frame.contentDocument.querySelector('main'),'page rendered')
 await until(()=>frame.contentDocument.querySelector('.card,.empty-state,.empty-cart,.login-card,.sv-chat-box,.sv-address-form,.profile-header,.no-orders,.notice.error,.about-header'),'page data')
 await frame.contentDocument.fonts.ready;await wait(60)
 return frame.contentDocument
}
const click=async(selector)=>{const el=frame.contentDocument.querySelector(selector);if(!el)throw Error('Missing '+selector);el.click();await wait(80)}
const input=async(selector,value)=>{const el=frame.contentDocument.querySelector(selector);const proto=el.tagName==='TEXTAREA'?frame.contentWindow.HTMLTextAreaElement.prototype:frame.contentWindow.HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,value);el.dispatchEvent(new frame.contentWindow.Event('input',{bubbles:true}));await wait(100)}
const select=async(selector,value)=>{const el=frame.contentDocument.querySelector(selector);el.value=value;el.dispatchEvent(new frame.contentWindow.Event('change',{bubbles:true}));await wait(100)}
const overflow=(doc,width)=>({pass:doc.documentElement.scrollWidth<=width,scrollWidth:doc.documentElement.scrollWidth,viewport:width,offenders:[...doc.querySelectorAll('body *')].filter(el=>{const r=el.getBoundingClientRect();return r.width&&r.right>width+1&&!el.closest('.categories-nav')}).slice(0,8).map(el=>el.className)})
document.querySelector('#run').onclick=async()=>{
 document.querySelector('#run').disabled=true
 const keys=['sessionId','savoraToken','user','savora:favorites:guest','savora:favorites:user:999999','savora:delivery:guest','savora:delivery:user:999999']
 const stored=Object.fromEntries(keys.map(key=>[key,localStorage.getItem(key)]))
 sessionStorage.removeItem('savora-ui-test-cart')
 try{
  const routes=['/','/menu','/food/1','/favorites','/echo','/cart','/login','/addresses','/profile','/orders','/about']
  if(!prior.length)for(const width of [320,375,390,430,768,1024,1280,1440,1920])for(const route of routes){
   const doc=await load(route,width,['/profile','/orders'].includes(route)?'auth':'guest')
   const result=overflow(doc,width);report.layout.push({route,width,...result})
   report.errors.push(...frame.contentWindow.uiErrors.map(error=>({route,width,error})))
   if(width===390){doc.defaultView.scrollTo(0,doc.documentElement.scrollHeight);await wait(50);const last=doc.querySelector('.FooterBottom').getBoundingClientRect(),tabs=doc.querySelector('.sv-bottom-tabs')?.getBoundingClientRect();report.layout[report.layout.length-1].footerClear=!tabs||last.bottom<=tabs.top+1}
   show()
  }
  let doc=await load('/menu',390)
  ;[...doc.querySelectorAll('.category-btn')].find(button=>button.textContent==='Burgers').click();await wait(100);await input('input[type=search]','chicken')
  check('Combined search and category',doc.querySelectorAll('.card').length===2&&[...doc.querySelectorAll('.card')].every(el=>el.textContent.toLowerCase().includes('chicken')))
  await input('input[type=search]','no-such-dish');check('No matches with reset action',!!doc.querySelector('.empty-state button'))
  await click('.empty-state button');await until(()=>doc.querySelectorAll('.card').length===30,'reset catalog');check('Reset restores all 30 dishes',doc.querySelectorAll('.card').length===30)
  await select('[aria-label="Maximum price"]','100');await select('[aria-label="Sort dishes"]','price-desc')
  const prices=[...doc.querySelectorAll('.card-price')].map(el=>Number(el.textContent.replace(/[^\d.]/g,'')));check('Price filter and sorting',prices.every(v=>v<=100)&&prices.every((v,i)=>!i||prices[i-1]>=v))
  await click('.menu-filters>.text-button');await click('.card .favorite-button');check('Favorite control stays on menu',frame.contentWindow.location.pathname==='/menu'&&doc.querySelector('.favorite-button').getAttribute('aria-pressed')==='true')
  const name=doc.querySelector('.card').getAttribute('aria-label');const expectedPrice=doc.querySelector('.card .card-price').textContent;await click('.card .add-btn');await until(()=>!doc.querySelector('.card [aria-busy=true]'),'cart update')
  check('Guest adds an item',doc.querySelector('.card .quantity-display')?.textContent==='1')
  await click('.card .quantity-btn:last-child');await until(()=>doc.querySelector('.card .quantity-display')?.textContent==='2'&&!doc.querySelector('.card [aria-busy=true]'),'quantity increase')
  await click('.card .quantity-btn:first-child');await until(()=>doc.querySelector('.card .quantity-display')?.textContent==='1'&&!doc.querySelector('.card [aria-busy=true]'),'quantity decrease')
  check('Quantity increases and decreases',true,name)
  doc=await load('/cart',390);check('Cart survives navigation and refresh',!!doc.querySelector('.cart-item')&&doc.querySelector('.summary-total strong')?.textContent===expectedPrice)
  for(const width of [320,375,390,430,768,1024,1280,1440,1920]){frame.style.width=width+'px';await wait(60);report.layout.push({route:'/cart-populated',width,...overflow(doc,width)})}
  await click('.checkout-btn');await until(()=>doc.querySelector('.login-card'),'guest checkout sign in');check('Guest checkout opens sign in',frame.contentWindow.location.pathname==='/login')
  await input('input[type=email]','ui-check@example.test');await input('input[autocomplete=current-password]','ui-fixture-password');doc.querySelector('.login-card').requestSubmit();await until(()=>doc.querySelector('.checkout-btn'),'signed in cart')
  check('Authentication keeps guest cart (fixture)',!!doc.querySelector('.cart-item'))
  await input('textarea','UI Test Lane, Test City 560001');await input('input[type=tel]','9876543210');await click('.checkout-btn');await until(()=>doc.querySelector('dialog[open]'),'payment dialog')
  check('Checkout opens accessible payment choices',doc.querySelector('dialog').matches(':modal')&&doc.querySelectorAll('.payment-option').length===3)
  doc.querySelector('.payment-option.cancel').click();await wait(100);check('Payment cancellation returns to cart',!doc.querySelector('dialog'))
  await click('.savora-remove-btn');await until(()=>doc.querySelector('.empty-cart'),'cart empty');check('Remove returns to empty cart',true)
  doc=await load('/echo',390);await input('[aria-label="Ask Echo"]','meal under 400');await click('[aria-label="Send message"]');await until(()=>doc.querySelectorAll('.sv-chat-items .card').length===3&&!doc.querySelector('[aria-busy=true]'),'Echo response')
  const reply=doc.querySelector('.sv-chat-bubble:last-child');check('Echo clean structured meal reply',!reply.querySelector('.sv-chat-markdown').textContent.includes('|')&&!reply.textContent.includes('**')&&reply.textContent.includes('Subtotal'))
  await click('.sv-chat-items .add-btn');await until(()=>doc.querySelector('.sv-chat-items .quantity-display'),'Echo add');check('Echo cards update cart',true)
  await click('[aria-label="Start microphone"]');check('Microphone denial has text fallback',doc.body.textContent.includes('permission denied')&&!!doc.querySelector('[aria-label="Ask Echo"]'))
  report.network=frame.contentWindow.uiRequests
  doc=await load('/echo',390,'empty-narration');await input('[aria-label="Ask Echo"]','meal under 400');await click('[aria-label="Send message"]');await until(()=>doc.querySelectorAll('.sv-chat-items .card').length===3&&!doc.querySelector('[aria-busy=true]'),'empty narration fallback');check('Verified meal subtotal survives empty narration',doc.querySelector('.sv-chat-bubble:last-child').textContent.includes('159'));
  doc=await load('/menu',390,'cart-error');await click('.card .add-btn');await until(()=>doc.querySelector('.card-action-error'),'visible cart error');check('Cart API failure remains visible on its card',!!doc.querySelector('.card-action-error'));
  doc=await load('/menu',390,'error');check('API error offers retry',!!doc.querySelector('[role=alert] button')&&!doc.querySelector('.empty-state'))
  doc=await load('/menu',390,'loading');await until(()=>doc.querySelectorAll('.card').length===30,'loading resolves');check('Loading resolves into catalog',doc.querySelectorAll('.card').length===30)
  doc=await load('/login',320);await click('.login-toggle button');check('Signup fields render',!!doc.querySelector('input[autocomplete=name]'))
  doc=await load('/favorites',390);check('Saved guest favorite renders as a shared card',doc.querySelectorAll('.card').length===1);
  doc=await load('/addresses',390);await input('textarea','UI Test Lane, Test City 560001');doc.querySelector('.sv-address-form').requestSubmit();await until(()=>doc.querySelector('.s3-location strong').textContent.includes('UI Test Lane'),'delivery selection');check('Selected delivery location appears in navigation',true);
  report.finished=new Date().toISOString();report.pass=report.layout.every(r=>r.pass&&r.footerClear!==false)&&report.flows.every(r=>r.pass)&&!report.errors.length;show()
 }catch(error){report.errors.push({error:error.message});show()}
 finally{for(const [key,value]of Object.entries(stored))if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value);try{await fetch('http://127.0.0.1:8766/report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(report)})}catch(error){output.textContent+='\nReport collector unavailable: '+error.message}document.querySelector('#run').disabled=false}
}
