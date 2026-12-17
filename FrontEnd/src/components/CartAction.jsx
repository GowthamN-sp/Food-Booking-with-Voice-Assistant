import { useContext, useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import PropTypes from 'prop-types'
import { GlobalStateContext } from '../context/GlobalStateContext'
import { isAvailable, quantityLimit } from '../utils/menu'
import { toAmount } from '../utils/currency'

export default function CartAction({ food }) {
  const { updateQuantity, pendingFoodIds } = useContext(GlobalStateContext)
  const [notice, setNotice] = useState('')
  const [failed, setFailed] = useState(false)
  const pending = pendingFoodIds.includes(Number(food.FoodID))
  const quantity = Math.max(0, Number(food.Quantity) || 0)
  const available = isAvailable(food)
  const price = toAmount(food.Price)
  const change = async delta => {
    const ok = await updateQuantity(food.FoodID, delta)
    setFailed(!ok)
    setNotice(ok ? (delta > 0 ? `${food.FoodName} added to cart.` : `${food.FoodName} quantity reduced.`) : 'Could not update this dish. Please try again.')
  }
  return <div className="cart-action" aria-busy={pending}>{quantity > 0 ? <div className="quantity-controls"><button type="button" className="quantity-btn" disabled={pending} onClick={() => change(-1)} aria-label={`Remove one ${food.FoodName}`}><Minus size={17} /></button><span className="quantity-display" aria-live="polite">{quantity}</span><button type="button" className="quantity-btn" disabled={pending || !available || quantity >= quantityLimit(food)} onClick={() => change(1)} aria-label={`Add one ${food.FoodName}`}><Plus size={17} /></button></div> : <button type="button" className="add-btn" disabled={pending || !available || price === null || price <= 0} onClick={() => change(1)} aria-label={`Add ${food.FoodName} to cart`}><Plus size={17} />{pending ? 'Adding…' : available ? 'Add to cart' : 'Unavailable'}</button>}<span className={failed ? 'card-action-error' : 'sr-only'} role={failed ? 'alert' : 'status'}>{notice}</span></div>
}
CartAction.propTypes = { food: PropTypes.object.isRequired }
