import { useMemo, useState, useContext, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AlertCircle, RefreshCw, Utensils, SlidersHorizontal } from 'lucide-react'
import { GlobalStateContext } from '../context/GlobalStateContext'
import { categoryLabel, dietaryLabel, filterMenu } from '../utils/menu'
import FoodCard from './FoodCard'
import MenuSearch from './MenuSearch'

export default function ItemsPage() {
  const { foodData, loading, foodError, fetchFoodData } = useContext(GlobalStateContext)
  const [params, setParams] = useSearchParams()
  const query = params.get('q') || ''
  const selectedCategory = params.get('category') || 'All'
  const [maxPrice, setMaxPrice] = useState('')
  const [availableOnly, setAvailableOnly] = useState(false)
  const [dietary, setDietary] = useState('')
  const [sort, setSort] = useState('menu')
  const categories = useMemo(() => ['All', ...new Set(foodData.map(item => item.Category).filter(Boolean))], [foodData])
  const diets = useMemo(() => [...new Set(foodData.map(dietaryLabel).filter(Boolean))], [foodData])
  const changeParam = (key, value) => setParams(previous => { const next = new URLSearchParams(previous); if (value && value !== 'All') next.set(key, value); else next.delete(key); return next }, { replace: true })
  useEffect(() => {
    const filterFromVoice = event => {
      const category = categories.find(value => value.toLowerCase() === String(event.detail?.category || '').toLowerCase())
      if (category) setParams(previous => { const next = new URLSearchParams(previous); next.set('category', category); return next }, { replace: true })
    }
    window.addEventListener('savora:filter-category', filterFromVoice)
    return () => window.removeEventListener('savora:filter-category', filterFromVoice)
  }, [categories, setParams])
  const filteredItems = useMemo(() => filterMenu(foodData, { query, category: selectedCategory, maxPrice, availableOnly, dietary, sort }), [foodData, query, selectedCategory, maxPrice, availableOnly, dietary, sort])
  const reset = () => { setParams({}); setMaxPrice(''); setAvailableOnly(false); setDietary(''); setSort('menu') }
  return <section className="menu-section" id="items" aria-labelledby="menu-title">
    <header className="page-heading"><span className="eyebrow">FRESH FROM THE KITCHEN</span><h1 id="menu-title">The Savora menu<span className="accent">.</span></h1><p>A little craving. A great meal. Find something you&apos;ll love.</p></header>
    <div className="menu-toolbar"><MenuSearch value={query} onChange={value => changeParam('q', value)} /><div className="categories-nav" role="group" aria-label="Filter food by category" tabIndex={0}>{categories.map(category => <button key={category} type="button" className="category-btn" aria-pressed={selectedCategory === category} onClick={() => changeParam('category', category)}>{categoryLabel(category)}</button>)}</div></div>
    <div className="menu-filters"><span className="filter-heading"><SlidersHorizontal size={16} /> Refine</span><label><span className="sr-only">Maximum price</span><select aria-label="Maximum price" value={maxPrice} onChange={event => setMaxPrice(event.target.value)}><option value="">Any price</option>{[100,200,300,400,600].map(price => <option key={price} value={price}>Up to ₹{price}</option>)}</select></label><label className="check-label"><input type="checkbox" checked={availableOnly} onChange={event => setAvailableOnly(event.target.checked)} />Available now</label>{diets.length > 0 && <label><span className="sr-only">Dietary preference</span><select value={dietary} onChange={event => setDietary(event.target.value)}><option value="">All diets</option>{diets.map(diet => <option key={diet}>{diet}</option>)}</select></label>}<label className="sort-filter"><span className="sr-only">Sort dishes</span><select aria-label="Sort dishes" value={sort} onChange={event => setSort(event.target.value)}><option value="menu">Menu order</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option><option value="name">Name: A to Z</option></select></label><button type="button" className="text-button" onClick={reset}>Reset filters</button></div>
    <p className="menu-count" role="status" aria-live="polite">{loading ? 'Loading dishes…' : `${filteredItems.length} ${filteredItems.length === 1 ? 'dish' : 'dishes'}${selectedCategory !== 'All' ? ` in ${categoryLabel(selectedCategory)}` : ' to discover'}`}</p>
    {foodError && <div className="notice error" role="alert"><AlertCircle size={18} /><span>{foodError}</span><button type="button" onClick={fetchFoodData}><RefreshCw size={16} /> Retry</button></div>}
    {loading && foodData.length === 0 ? <div className="cards-grid" aria-label="Loading menu" aria-busy="true">{Array.from({length: 6}, (_,index) => <div className="card skeleton-card" key={index}><div /><span /><span /></div>)}</div> : !filteredItems.length && !foodError ? <div className="empty-state"><Utensils size={30} /><h2>No dishes found</h2><p>Try a different search, category, or price range.</p><button type="button" className="primary-button" onClick={reset}>Reset filters</button></div> : <div className="cards-grid">{filteredItems.map(item => <FoodCard key={item.FoodID} item={item} />)}</div>}
  </section>
}
