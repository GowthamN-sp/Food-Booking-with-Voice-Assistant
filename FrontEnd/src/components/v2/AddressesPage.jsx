import { useContext, useEffect, useState } from 'react'
import { MapPin, Navigation, ExternalLink, Trash2, Save } from 'lucide-react'
import { Link } from 'react-router-dom'
import { GlobalStateContext } from '../../context/GlobalStateContext'
import { apiFetch } from '../../config'

export default function AddressesPage() {
  const { isLoggedIn, deliveryAddress, selectDeliveryAddress } = useContext(GlobalStateContext)
  const [lat, setLat] = useState(null)
  const [lon, setLon] = useState(null)
  const [status, setStatus] = useState('')
  const [address, setAddress] = useState(deliveryAddress)
  const [label, setLabel] = useState('Home')
  const [saved, setSaved] = useState([])
  const [busy, setBusy] = useState(false)

  const loadAddresses = async () => {
    try {
      const res = await apiFetch('/v2/addresses/')
      if (res.ok) {
        const data = await res.json()
        setSaved(Array.isArray(data.items) ? data.items : [])
      }
    } catch { setStatus('Saved addresses could not be loaded. Please retry.') }
  }
  useEffect(() => { if (isLoggedIn) loadAddresses() }, [isLoggedIn])

  const locate = () => {
    if (!navigator.geolocation) { setStatus('Location unsupported. Enter your address manually.'); return }
    setStatus('Requesting location permission…')
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      setLat(coords.latitude); setLon(coords.longitude)
      setStatus('Location pin found. Please enter your street, house number, area and PIN code.')
    }, () => setStatus('Location unavailable. You can still enter your address manually.'), {
      enableHighAccuracy: false, timeout: 12000, maximumAge: 60000,
    })
  }
  const mapUrl = lat !== null ? `https://www.openstreetmap.org/export/embed.html?bbox=${lon - .007}%2C${lat - .007}%2C${lon + .007}%2C${lat + .007}&layer=mapnik&marker=${lat}%2C${lon}` : null
  const save = async event => {
    event.preventDefault()
    if (!isLoggedIn) { selectDeliveryAddress(address); setStatus('Delivery location set on this device. Sign in at checkout.'); return }
    if (address.trim().length < 10) { setStatus('Enter a complete address of at least 10 characters.'); return }
    setBusy(true)
    try {
      const res = await apiFetch('/v2/addresses/', { method: 'POST', body: JSON.stringify({ label, address: address.trim(), latitude: lat, longitude: lon }) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) throw Error(data.error || 'Could not save address.')
      selectDeliveryAddress(address)
      setStatus('Address saved and selected for delivery.')
      setAddress('')
      await loadAddresses()
    } catch (err) { setStatus(err.message) }
    finally { setBusy(false) }
  }
  const remove = async id => {
    if (!window.confirm('Delete this saved address?')) return
    try {
      const res = await apiFetch('/v2/addresses/', { method: 'DELETE', body: JSON.stringify({ id }) })
      if (!res.ok) throw Error('Could not delete address.')
      await loadAddresses()
      setStatus('Address deleted.')
    } catch (err) { setStatus(err.message) }
  }
  return <main className="sv-page sv-address-page">
    <div className="sv-eyebrow"><MapPin size={16} /> DELIVERY LOCATION</div>
    <h1>Find your place<span className="sv-accent">.</span></h1>
    <p>Choose a map location and provide your complete address. Delivery coverage and fees are confirmed by the restaurant, not this map.</p>
    <button type="button" className="sv-primary-link" onClick={locate}><Navigation size={17} /> Use my current location</button>
    {status && <p role="status" className="sv-soft-note">{status}</p>}
    {mapUrl && <div className="sv-map"><iframe title="Map of selected location" src={mapUrl} loading="lazy" referrerPolicy="no-referrer" /></div>}
    {lat !== null && <a href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}`} target="_blank" rel="noopener noreferrer">View larger map <ExternalLink size={14} /></a>}
    <form onSubmit={save} className="sv-address-form">
      <label>Address label <select value={label} onChange={e => setLabel(e.target.value)}><option>Home</option><option>Work</option><option>Other</option></select></label>
      <label>Street, house number, area and PIN code <textarea value={address} onChange={e => setAddress(e.target.value)} placeholder="Enter your complete delivery address" maxLength={500} rows={3} required /></label>
      <button type="submit" className="sv-primary-link" disabled={busy}><Save size={17} /> {busy ? 'Saving...' : isLoggedIn ? 'Save and use address' : 'Use this delivery address'}</button>{!isLoggedIn && <p>Saved on this device. <Link to="/login">Sign in</Link> to save addresses to your account.</p>}
    </form>
    {isLoggedIn && <section className="sv-saved-addresses"><h2>Saved addresses</h2>{saved.map(item => <article key={item.id}><div><strong>{item.label}</strong><p>{item.address}</p><button type="button" className="text-button" onClick={() => { selectDeliveryAddress(item.address); setStatus('Delivery location selected.') }}>Use this address</button></div><button type="button" onClick={() => remove(item.id)} aria-label={`Remove ${item.label} address`}><Trash2 size={17} /></button></article>)}{saved.length === 0 && <p>No addresses saved yet.</p>}<Link to="/cart" className="sv-primary-link">Return to cart</Link></section>}
  </main>
}
