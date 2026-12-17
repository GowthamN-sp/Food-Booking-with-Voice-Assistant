// Run only in a disposable guest browser. Never places orders or sends payments.
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const until=async(fn,label,timeout=60000)=>{const start=Date.now();while(Date.now()-start<timeout){const value=fn();if(value)return value;await wait(100)}throw Error('Timed out: '+label)}
const input=async(value)=>{const el=document.querySelector('[aria-label="Ask Echo"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,value);el.dispatchEvent(new Event('input',{bubbles:true}));await wait(80)}
const send=async(value)=>{await input(value);document.querySelector('.sv-chat-form').requestSubmit();await until(()=>document.querySelector('[aria-label="Stop response"]'),'Echo started');await until(()=>document.querySelector('.echo-status').textContent==='Ready to help','Echo reply');await wait(200)}
const menu=async()=>fetch('http://localhost:8000/?sessionId='+encodeURIComponent(localStorage.getItem('sessionId'))).then(response=>response.json())
const post=async()=>{await fetch('http://127.0.0.1:8767/report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(window.savoraLiveResults)})}
window.savoraLiveResults={scope:'live Django and Groq guest session',flows:[],started:new Date().toISOString()}
const check=(name,pass,details)=>{window.savoraLiveResults.flows.push({name,pass,details})}
const echoLink=document.querySelector('a[href="/echo"]');if(echoLink)echoLink.click()
await until(()=>document.querySelector('[aria-label="Ask Echo"]'),'Echo composer')
await send('meal under 400')
const explanation=document.querySelector('.sv-chat-bubble:last-child .sv-chat-markdown').textContent
check('Live budget response is clean and has menu cards',!/[|]|\*\*/.test(explanation)&&document.querySelectorAll('.sv-chat-items .card').length>0,explanation)
window.savoraLiveResults.phase='meal-ready';await post()
const history=document.querySelector('.sv-chat-history');history.scrollTop=history.scrollHeight;document.querySelector('.sv-chat-form').scrollIntoView({block:'end'})
window.runLiveCartChecks=async()=>{
 const before=await menu()
 const add=document.querySelector('.sv-chat-items .add-btn');const name=add.closest('.card').getAttribute('aria-label');add.click()
 await until(()=>!document.querySelector('.sv-chat-items [aria-busy=true]'),'card add')
 const after=await menu();check('Live Echo card updates cart',after.reduce((sum,item)=>sum+item.Quantity,0)===before.reduce((sum,item)=>sum+item.Quantity,0)+1,name)
 const preMulti=await menu();await send('Add 1 Margherita Pizza and 1 Obbattu to my cart')
 const postMulti=await menu();const changed=[1,10].every(id=>(postMulti.find(item=>item.FoodID===id)?.Quantity||0)===(preMulti.find(item=>item.FoodID===id)?.Quantity||0)+1)
 check('Live Echo adds two different dishes in one request',changed,document.querySelector('.sv-chat-bubble:last-child .sv-chat-markdown').textContent)
 document.querySelector('a[href="/cart"]').click();await until(()=>document.querySelector('.summary-total strong'),'cart summary')
 const expected=postMulti.reduce((sum,item)=>sum+Number(item.Price)*item.Quantity,0),rendered=Number(document.querySelector('.summary-total strong').textContent.replace(/[^\d.]/g,''));check('Live cart total matches API quantities and prices',expected===rendered,{expected,rendered})
 // All quantities belong to this disposable guest session; remove only these test additions.
 while(document.querySelector('.savora-remove-btn')){document.querySelector('.savora-remove-btn').click();await wait(300);await until(()=>![...document.querySelectorAll('.savora-remove-btn')].some(button=>button.disabled),'cart removal')}
 check('Live cart removal returns to empty state',!!document.querySelector('.empty-cart'))
 window.savoraLiveResults.phase='complete';window.savoraLiveResults.finished=new Date().toISOString();await post();return window.savoraLiveResults
}
