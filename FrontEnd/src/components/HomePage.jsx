import { useContext, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, AudioLines, Search } from 'lucide-react'
import { GlobalStateContext } from '../context/GlobalStateContext'
import { categoryLabel, filterMenu, isAvailable } from '../utils/menu'
import FoodImage from './FoodImage'
import FoodCard from './FoodCard'
import MenuSearch from './MenuSearch'

export default function HomePage() {
  const { foodData, loading, foodError, fetchFoodData } = useContext(GlobalStateContext)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const navigate = useNavigate()
  const categories = useMemo(() => ['All', ...new Set(foodData.map(item => item.Category).filter(Boolean))], [foodData])
  const featured = useMemo(() => {
    const filtered = filterMenu(foodData, { query, category })
    if (query || category !== 'All') return filtered.slice(0, 6)
    const picks = []
    const seen = new Set()
    for (const item of filtered.filter(isAvailable)) if (!seen.has(item.Category)) { picks.push(item); seen.add(item.Category) }
    return picks.slice(0, 6)
  }, [foodData, query, category])
  return <main className="s3-shell">
    <section className="s3-hero"><div><span className="eyebrow">GOOD FOOD. YOUR WAY.</span><h1>What are you<br />craving today<span className="accent">?</span></h1><p>Your favourites, a new discovery, or a meal made for your mood. Let&apos;s find your next bite.</p><div className="s3-actions"><Link className="primary-button" to="/menu"><Search size={18} /> Explore menu <ArrowRight size={17} /></Link><Link className="secondary-button" to="/echo"><AudioLines size={20} /> Ask Echo</Link></div></div><FoodImage src="/food/butter-chicken.jpg" alt="Butter chicken in a creamy tomato gravy" width="720" height="720" fetchPriority="high" /></section>
    <section className="home-discovery" aria-labelledby="home-picks"><div className="section-heading"><div><span className="eyebrow">SOMETHING FOR EVERY CRAVING</span><h2 id="home-picks">A few delicious places to start.</h2></div><Link className="text-link" to="/menu">View full menu <ArrowRight size={17} /></Link></div><MenuSearch value={query} onChange={setQuery} onSubmit={() => navigate(`/menu?q=${encodeURIComponent(query)}`)} /><div className="categories-nav" role="group" aria-label="Featured categories" tabIndex={0}>{categories.map(value => <button className="category-btn" aria-pressed={category === value} key={value} onClick={() => setCategory(value)}>{categoryLabel(value)}</button>)}</div>{foodError && <div className="notice error" role="alert">{foodError}<button onClick={fetchFoodData}>Retry menu</button></div>}{loading && !foodData.length ? <p role="status">Finding something delicious…</p> : featured.length ? <div className="cards-grid">{featured.map(item => <FoodCard item={item} key={item.FoodID} />)}</div> : !foodError && <div className="empty-state"><h3>No matching dishes</h3><button onClick={() => { setQuery(''); setCategory('All') }}>Clear search and category</button></div>}<Link className="secondary-button view-full-menu" to={`/menu${query ? `?q=${encodeURIComponent(query)}` : ''}`}>View full menu <ArrowRight size={18} /></Link></section>
    <section className="home-echo"><span className="echo-mark"><AudioLines size={26} /></span><div><span className="eyebrow">MEET ECHO</span><h2>A good meal starts with a conversation.</h2><p>Try “meal under 400”, find a dish, or add favourites to your cart.</p></div><Link className="primary-button" to="/echo">Let&apos;s talk <ArrowRight size={18} /></Link></section>
  </main>
}
