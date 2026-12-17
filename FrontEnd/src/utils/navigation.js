/** Keep detail and account subpages in one clearly selected navigation section. */
export function navigationSection(pathname, mobile = false) {
  if (pathname === '/' || pathname === '/home') return 'home'
  if (pathname === '/menu' || pathname.startsWith('/food/')) return 'menu'
  if (pathname === '/echo') return 'echo'
  if (pathname === '/cart') return 'cart'
  if (pathname === '/favorites') return mobile ? 'account' : 'favorites'
  if (['/login', '/profile', '/orders', '/addresses'].includes(pathname)) return 'account'
  return null
}
