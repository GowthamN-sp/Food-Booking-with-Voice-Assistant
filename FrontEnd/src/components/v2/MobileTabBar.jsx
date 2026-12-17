import { useContext } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { House, Utensils, AudioLines, ShoppingBag, UserRound } from 'lucide-react'
import { navigationSection } from '../../utils/navigation'
import { GlobalStateContext } from '../../context/GlobalStateContext'

export default function MobileTabBar() {
  const { cartCount, isLoggedIn } = useContext(GlobalStateContext)
  const location = useLocation()
  const links = [
    { href: '/', label: 'Home', icon: House, end: true },
    { href: '/menu', label: 'Menu', icon: Utensils },
    { href: '/echo', label: 'Echo', icon: AudioLines },
    { href: '/cart', label: 'Cart', icon: ShoppingBag, count: cartCount },
    { href: isLoggedIn ? '/profile' : '/login', label: 'Profile', icon: UserRound },
  ]
  return <nav className="sv-bottom-tabs" aria-label="Mobile navigation">
    {links.map(item => {
      const active = navigationSection(location.pathname, true) === (item.label === 'Profile' ? 'account' : item.label.toLowerCase())
      return <Link to={item.href} key={item.label} aria-current={active ? (location.pathname === item.href ? 'page' : 'location') : undefined} className={`sv-tab ${active ? 'active' : ''} ${item.label === 'Echo' ? 'sv-tab-echo' : ''}`} aria-label={item.label}>
        <item.icon size={20} strokeWidth={active ? 2.5 : 1.8} aria-hidden="true" />
        <span>{item.label}</span>
        {item.count > 0 && <small className="sv-count">{item.count}</small>}
      </Link>
    })}
  </nav>
}
