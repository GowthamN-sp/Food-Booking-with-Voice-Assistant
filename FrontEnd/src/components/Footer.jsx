import { Link } from 'react-router-dom'
import './CSS/Footer.css'
export default function Footer() {
  return <footer className="outerFooter"><div className="Footer"><div className="footer-brand-block"><Link className="s3-brand" to="/" aria-label="Savora home">savora<span>.</span></Link><p>Good food. Your way.</p></div><nav className="FooterContent" aria-label="Footer navigation"><section className="FooterSection"><h2>Discover</h2><Link to="/menu">Menu</Link><Link to="/echo">Ask Echo</Link><Link to="/about">About Savora</Link></section><section className="FooterSection"><h2>Your Savora</h2><Link to="/cart">Your cart</Link><Link to="/favorites">Favorites</Link><Link to="/orders">My orders</Link><Link to="/addresses">Delivery addresses</Link></section></nav><div className="FooterBottom"><span>© {new Date().getFullYear()} Savora</span><span>Prices in INR. Final total confirmed at checkout.</span></div></div></footer>
}
