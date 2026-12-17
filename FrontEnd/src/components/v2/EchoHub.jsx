import { AudioLines, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import EchoChatBox from './EchoChatBox'
import MealBuilder from './MealBuilder'
export default function EchoHub() {
  return <main className="sv-page sv-echo-page"><header className="page-heading"><span className="eyebrow"><AudioLines size={16} /> ECHO BY SAVORA</span><h1>Your craving. A conversation.</h1><p>Find a meal within your budget, discover a dish, or get a hand with your cart.</p></header><EchoChatBox /><Link to="/cart" className="text-link echo-cart-link">Review your cart <ArrowRight size={17} /></Link><details className="meal-builder-disclosure"><summary>Prefer to build your own meal?</summary><MealBuilder /></details></main>
}
