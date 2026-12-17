import { useContext, useMemo, useState } from 'react'
import { Heart } from 'lucide-react'
import { Link } from 'react-router-dom'
import { GlobalStateContext } from '../../context/GlobalStateContext'
import FoodCard from '../FoodCard'
import MenuSearch from '../MenuSearch'
import { filterMenu } from '../../utils/menu'
export default function FavoritesPage() {
  const { foodData, favoriteIds, favoriteNotice, isLoggedIn, loading, foodError } = useContext(GlobalStateContext)
  const [query, setQuery] = useState('')
  const selected = useMemo(() => filterMenu(foodData.filter(item => favoriteIds.includes(Number(item.FoodID))), { query }), [foodData, favoriteIds, query])
  return <main className="sv-page sv-favorites"><header className="page-heading"><span className="eyebrow">YOUR PERSONAL PICKS</span><h1>Saved cravings<span className="accent">.</span></h1><p>Your favourites, ready when you are.</p></header>{!isLoggedIn && <p className="notice">Guest favorites are saved on this device. Sign in for account favorites.</p>}{favoriteNotice && <p role="status" className="field-note">{favoriteNotice}</p>}{foodError && <p role="alert" className="notice error">{foodError}</p>}<MenuSearch value={query} onChange={setQuery} />{loading && !foodData.length ? <p role="status">Loading your favorites…</p> : selected.length ? <div className="cards-grid">{selected.map(item => <FoodCard item={item} key={item.FoodID} />)}</div> : <div className="empty-state"><Heart size={32} /><h2>{query ? 'No favorites match your search' : 'Save a little inspiration.'}</h2><p>Tap the heart on a dish to keep it here.</p><Link className="primary-button" to="/menu">Explore menu</Link></div>}</main>
}
