import './styles/savora-theme.css'
import { createRoot } from 'react-dom/client'
import React from 'react'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import App from './App'
import AboutPage from './components/AboutPage'
import LoginPage from './components/LoginPage'
import CartPage from './components/CartPage'
import HomePage from './components/HomePage'
import ItemsPage from './components/ItemsPage'
import FoodDetail from './components/v2/FoodDetail'
import ProfilePage from './components/ProfilePage'
import OrdersPage from './components/Orders'
import ProtectedRoute from './components/ProtectedRoute'
import NotFoundPage from './components/NotFoundPage'
import EchoHub from './components/v2/EchoHub'
import FavoritesPage from './components/v2/FavoritesPage'
import AddressesPage from './components/v2/AddressesPage'
import './styles/savora-v2.css'
import './styles/savora-completion.css'

const router = createBrowserRouter([{
  path: '/', element: <App />, children: [
    { index: true, element: <HomePage /> },
    { path: 'about', element: <AboutPage /> },
    { path: 'login', element: <LoginPage /> },
    { path: 'cart', element: <CartPage /> },
    { path: 'echo', element: <EchoHub /> },
    { path: 'favorites', element: <FavoritesPage /> },
    { path: 'addresses', element: <AddressesPage /> },
    { path: 'profile', element: <ProtectedRoute><ProfilePage /></ProtectedRoute> },
    { path: 'orders', element: <ProtectedRoute><OrdersPage /></ProtectedRoute> },
    { path: 'home', element: <Navigate to="/" replace /> },
    { path: 'menu', element: <main className="s3-shell"><ItemsPage /></main> },
    { path: 'food/:id', element: <FoodDetail /> },
    { path: '*', element: <NotFoundPage /> },
  ],
}])

createRoot(document.getElementById('root')).render(
  <React.StrictMode><RouterProvider router={router} /></React.StrictMode>
)

// Cache only the application shell and public assets; never cache customer API responses.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))
}
