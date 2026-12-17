import { useContext } from 'react'
import { Link } from 'react-router-dom'
import PropTypes from 'prop-types'
import { GlobalStateContext } from '../context/GlobalStateContext'
import { formatINR, toAmount } from '../utils/currency'
import { categoryLabel, dietaryLabel, isAvailable } from '../utils/menu'
import FoodImage from './FoodImage'
import FavoriteButton from './FavoriteButton'
import CartAction from './CartAction'
import './CSS/Items.css'

export default function FoodCard({ item }) {
  const { foodData } = useContext(GlobalStateContext)
  const food = foodData.find(value => Number(value.FoodID) === Number(item.FoodID)) || item
  const diet = dietaryLabel(food)
  return <article className={`card ${!isAvailable(food) ? 'is-unavailable' : ''}`} aria-label={food.FoodName}>
    <div className="card-image"><Link to={`/food/${food.FoodID}`}><FoodImage src={food.ImageName} alt={food.FoodName} loading="lazy" width="720" height="720" /></Link><FavoriteButton food={food} />{!isAvailable(food) && <span className="unavailable-badge">Currently unavailable</span>}</div>
    <div className="card-content"><div className="card-meta"><span className="card-category">{categoryLabel(food.Category) || 'Menu'}</span>{diet && <span className="dietary-label">{diet}</span>}</div><h3 className="card-title"><Link to={`/food/${food.FoodID}`}>{food.FoodName}</Link></h3><p className="card-description">{food.Description || 'Prepared fresh when you order.'}</p></div>
    <div className="card-footer"><span className="card-price">{toAmount(food.Price) > 0 ? formatINR(food.Price) : 'Price unavailable'}</span><CartAction food={food} /></div>
  </article>
}
FoodCard.propTypes = { item: PropTypes.object.isRequired }
