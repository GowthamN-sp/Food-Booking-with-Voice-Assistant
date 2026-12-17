import { useContext, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { MapPin } from 'lucide-react'
import { apiFetch } from '../../config'
import { GlobalStateContext } from '../../context/GlobalStateContext'
import PropTypes from "prop-types";

export default function SavedAddressPicker({ onSelect }) {
  const { selectDeliveryAddress } = useContext(GlobalStateContext)
  const [items, setItems] = useState([])
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    apiFetch('/v2/addresses/').then(res => res.ok ? res.json() : Promise.reject(Error('Could not load addresses.'))).then(data => {
      if (active && Array.isArray(data?.items)) setItems(data.items)
    }).catch(() => { if (active) setError('Saved addresses could not be loaded.') })
    return () => { active = false }
  }, [])
  return <div className="sv-address-picker">
    <div className="sv-address-picker-top"><MapPin size={17} /><strong>Saved addresses</strong><Link to="/addresses">Manage</Link></div>
    {items.length > 0 && <select aria-label="Choose a saved delivery address" defaultValue="" onChange={event => {
      const item = items.find(row => String(row.id) === event.target.value)
      if (item) { onSelect(item.address); selectDeliveryAddress(item.address) }
    }}><option value="">Choose a saved address</option>{items.map(item => <option key={item.id} value={item.id}>{item.label}: {item.address.slice(0, 65)}</option>)}</select>}
    {items.length === 0 && <p><Link to="/addresses">Add a saved address</Link> or type one below.</p>}
    {error && <small role="status">{error}</small>}
  </div>
}
SavedAddressPicker.propTypes = {
  onSelect: PropTypes.func.isRequired,
};