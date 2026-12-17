import { useContext, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Sparkles, Wallet, ArrowRight } from 'lucide-react'
import { GlobalStateContext } from '../../context/GlobalStateContext'
import { formatINR, foodImageSrc, toAmount } from '../../utils/currency'
function findMeal(items,budget,category) {
  const choices=items.filter(v=>Number(v.IsAvailable)===1 && (category==='All' || v.Category===category)).map(v=>({...v,amount:toAmount(v.Price)})).filter(v=>v.amount>0&&v.amount<=budget)
  // Deterministic, actual-price recommendation with at most three different dishes.
  // Avoid making allergen/nutrition claims without verified menu metadata.
  const sorted=[...choices].sort((a,b)=>a.amount-b.amount)
  let best=[], bestTotal=0
  for(let i=0;i<sorted.length;i++) {
    const trial=[sorted[i]];let sum=sorted[i].amount
    for(let j=i+1;j<sorted.length && trial.length<3;j++) {
      if(sum+sorted[j].amount<=budget) {trial.push(sorted[j]);sum+=sorted[j].amount}
    }
    if(sum>bestTotal){best=trial;bestTotal=sum}
  }
  return {items:best,total:bestTotal}
}

export default function MealBuilder() {
 const { foodData, updateQuantity } = useContext(GlobalStateContext)
 const [budget, setBudget] = useState(450)
 const [category, setCategory] = useState('All')
 const [notice, setNotice] = useState('')
 const categories = useMemo(() => ['All', ...new Set(foodData.map(value => value.Category).filter(Boolean))], [foodData])
 const meal = useMemo(() => findMeal(foodData, budget, category), [foodData, budget, category])
 return (<section className="sv-meal-builder" aria-label="Smart meal builder">
      <div className="sv-eyebrow"><Sparkles size={16}/> MEAL BUILDER</div>
      <h2>Make a meal your way.</h2>
      <div className="sv-meal-filters"><label><Wallet size={17}/> Budget <select value={budget} onChange={e=>setBudget(Number(e.target.value))}>{[200,300,450,600,800,1000].map(v=><option key={v} value={v}>{formatINR(v)}</option>)}</select></label><label>Category <select value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(v=><option key={v}>{v}</option>)}</select></label></div>
      {meal.items.length?<><div className="sv-discovery-list">{meal.items.map(item=><div className="sv-meal-line" key={item.FoodID}><img src={foodImageSrc(item.ImageName)} alt="" loading="lazy"/><span><strong>{item.FoodName}</strong><small>{formatINR(item.Price)}</small></span><button type="button" onClick={async()=>setNotice(await updateQuantity(item.FoodID,1)?`${item.FoodName} added.`:'Could not add dish.')}>Add</button></div>)}</div><div className="sv-meal-total"><strong>Menu subtotal</strong><strong>{formatINR(meal.total)}</strong></div><small>Delivery fees and taxes, if applicable, are calculated at checkout. Suggestions use listed prices, not nutrition or allergen data.</small></>:<p>No available dishes fit this budget. Try a higher amount or a different category.</p>}
      {notice&&<p role="status">{notice}</p>}
      <Link to="/cart" className="sv-primary-link">Review cart <ArrowRight size={17}/></Link>
    </section> )
}
