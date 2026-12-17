import { useContext } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, ShoppingBag } from 'lucide-react'
import { GlobalStateContext } from '../../context/GlobalStateContext'
import { formatINR } from '../../utils/currency'
import { categoryLabel, dietaryLabel, isAvailable } from '../../utils/menu'
import FoodImage from '../FoodImage'
import FoodCard from '../FoodCard'
import FavoriteButton from '../FavoriteButton'
import CartAction from '../CartAction'
export default function FoodDetail() {
  const { id } = useParams()
  const { foodData, loading, foodError, fetchFoodData } = useContext(GlobalStateContext)
  const item = foodData.find(value => String(value.FoodID) === id)
  const related = item ? foodData.filter(value => value.Category === item.Category && value.FoodID !== item.FoodID).slice(0, 4) : []
  return <main className="s3-shell food-detail-page"><Link className="s3-back" to="/menu"><ArrowLeft size={18} /> Back to menu</Link>{loading && !item ? <p role="status">Loading dish…</p> : !item ? <div className="empty-state"><h1>{foodError ? 'Could not load this dish' : 'Dish not found'}</h1><p>{foodError || 'Explore the menu to find something delicious.'}</p>{foodError && <button onClick={fetchFoodData}>Retry</button>}</div> : <><article className="s3-detail"><div className="detail-image"><FoodImage src={item.ImageName} alt={item.FoodName} width="720" height="720" fetchPriority="high" /><FavoriteButton food={item} /></div><div className="detail-body"><span className="eyebrow">{categoryLabel(item.Category)}</span><h1>{item.FoodName}</h1><strong className="detail-price">{formatINR(item.Price)}</strong><p>{item.Description || 'Prepared fresh when you order.'}</p><p className="availability"><CheckCircle2 size={17} />{isAvailable(item) ? 'Available to order' : 'Currently unavailable'}</p>{dietaryLabel(item) && <p className="dietary-label">{dietaryLabel(item)}</p>}<p className="field-note">Ask the restaurant about ingredients or allergens before ordering if you have dietary requirements.</p><Link className="text-link" to="/cart"><ShoppingBag size={17} /> Review your cart</Link></div></article><div className="detail-purchase"><div><small>Your selection</small><strong>{item.FoodName} · {formatINR(item.Price)}</strong></div><CartAction food={item} /></div>{foodError && <p className="notice error" role="alert">{foodError}</p>}{related.length > 0 && <section><div className="section-heading"><h2>More to enjoy</h2><Link className="text-link" to={`/menu?category=${encodeURIComponent(item.Category)}`}>See category</Link></div><div className="cards-grid">{related.map(food => <FoodCard item={food} key={food.FoodID} />)}</div></section>}</>}</main>
}
