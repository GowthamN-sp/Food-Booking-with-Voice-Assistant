import { useContext } from 'react'
import { Heart } from 'lucide-react'
import PropTypes from 'prop-types'
import { GlobalStateContext } from '../context/GlobalStateContext'

export default function FavoriteButton({ food }) {
  const { favoriteIds, toggleFavorite } = useContext(GlobalStateContext)
  const saved = favoriteIds.includes(Number(food.FoodID))
  return <button className={`icon-button favorite-button ${saved ? 'is-saved' : ''}`} type="button" aria-pressed={saved} aria-label={`${saved ? 'Remove' : 'Save'} ${food.FoodName} ${saved ? 'from' : 'to'} favorites`} onClick={() => toggleFavorite(food.FoodID)}><Heart size={20} fill={saved ? 'currentColor' : 'none'} /></button>
}
FavoriteButton.propTypes = { food: PropTypes.object.isRequired }
