import { useContext, useState } from 'react'
import PropTypes from "prop-types";
import { Repeat2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { GlobalStateContext } from '../../context/GlobalStateContext'

export default function ReorderButton({ items }) {
  const { foodData, updateQuantity } = useContext(GlobalStateContext)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const navigate = useNavigate()
  const reorder = async () => {
    if (busy || !Array.isArray(items) || !items.length) return
    setBusy(true)
    setNotice('')
    let added = 0
    let skipped = 0
    for (const item of items) {
      const foodId = Number(item.food_id ?? item.FoodID)
      const matches = Number.isInteger(foodId) && foodId > 0
        ? foodData.filter(food => Number(food.FoodID) === foodId)
        : foodData.filter(food => food.FoodName.toLowerCase() === String(item.name || item.FoodName || '').toLowerCase())
      if (matches.length !== 1 || Number(matches[0].IsAvailable) !== 1) { skipped++; continue }
      const quantity = Number(item.quantity ?? item.Quantity) || 1
      if (!Number.isInteger(quantity) || quantity < 1) { skipped++; continue }
      const clamped = Math.min(quantity, 10)
      const ok = await updateQuantity(matches[0].FoodID, clamped)
      if (ok) added++; else skipped++
    }
    setBusy(false)
    if (added && !skipped) navigate('/cart')
    else setNotice(added ? `${added} dishes added, ${skipped} unavailable or failed. Review the cart before paying.` : 'No order items could be added. Check the live menu.')
  }
  return <div className="sv-reorder-row">
    <button type="button" disabled={busy || !items?.length} onClick={reorder}><Repeat2 size={16} /> {busy ? 'Adding to cart…' : 'Reorder at current prices'}</button>
    {notice && <span role="status">{notice}</span>}
  </div>
}
ReorderButton.propTypes = {
  items: PropTypes.array.isRequired,
};