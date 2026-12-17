import { useContext } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { AudioLines, Heart, MapPin, ShoppingBag, UserRound, ChevronDown } from 'lucide-react'
import { navigationSection } from '../utils/navigation'
import { GlobalStateContext } from '../context/GlobalStateContext'
export default function Navbar() {
  const { isLoggedIn, cartCount, deliveryAddress } = useContext(GlobalStateContext)
  const { pathname } = useLocation()
  const section = navigationSection(pathname)
  const accountPath = isLoggedIn ? '/profile' : '/login'
  return <><a className="skip-link" href="#main-content">Skip to content</a><header className="s3-header"><nav aria-label="Main navigation"><Link className="s3-brand" to="/" aria-label="Savora home">savora<span>.</span></Link><Link className="s3-location" to="/addresses" title={deliveryAddress || 'Set delivery location'}><MapPin size={18} /><span><small>DELIVER TO</small><strong>{deliveryAddress || 'Set delivery location'}</strong></span><ChevronDown size={14} /></Link><div className="s3-nav"><NavLink to="/" end>Home</NavLink><Link to="/menu" aria-current={section === 'menu' ? (pathname === '/menu' ? 'page' : 'location') : undefined}>Menu</Link><NavLink className="echo-nav" to="/echo"><AudioLines size={18} /> Echo</NavLink><NavLink className="icon-button" to="/favorites" aria-label="Favorites"><Heart size={20} /></NavLink><NavLink className="icon-button nav-cart" to="/cart" aria-label={`Cart, ${cartCount} items`}><ShoppingBag size={20} />{cartCount > 0 && <span className="nav-badge">{cartCount}</span>}</NavLink><Link className="s3-account" to={accountPath} aria-current={section === 'account' ? (pathname === accountPath ? 'page' : 'location') : undefined}><UserRound size={17} />{isLoggedIn ? 'Account' : 'Sign in'}</Link></div></nav></header></>
}
