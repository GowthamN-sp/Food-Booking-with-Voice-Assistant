import { toAmount } from './currency.js'

export const categoryLabel = category => ({ Burger: 'Burgers', Dessert: 'Desserts' }[category] || category)
export const isAvailable = food => (food.IsAvailable === undefined || Number(food.IsAvailable) === 1) && !(Number(food.TrackInventory) === 1 && Number(food.Stock) <= 0)
export const quantityLimit = food => Number(food.TrackInventory) === 1 ? Math.max(0, Math.min(25, Number(food.Stock) || 0)) : 25
// Only explicit API metadata may classify a dish. Names are never used.
export const dietaryLabel = food => ['Vegetarian', 'Non-vegetarian', 'Vegan'].includes(food.DietaryType) ? food.DietaryType : null

export function filterMenu(foods, { query = '', category = 'All', maxPrice = '', availableOnly = false, dietary = '', sort = 'menu' } = {}) {
  const term = query.trim().toLocaleLowerCase()
  const results = foods.filter(food =>
    (category === 'All' || food.Category === category) &&
    (!term || [food.FoodName, food.Description, food.Category, categoryLabel(food.Category)].some(value => String(value || '').toLocaleLowerCase().includes(term))) &&
    (!maxPrice || (toAmount(food.Price) !== null && toAmount(food.Price) <= Number(maxPrice))) &&
    (!availableOnly || isAvailable(food)) && (!dietary || dietaryLabel(food) === dietary))
  if (sort === 'price-asc') results.sort((a, b) => (toAmount(a.Price) ?? Infinity) - (toAmount(b.Price) ?? Infinity))
  if (sort === 'price-desc') results.sort((a, b) => (toAmount(b.Price) ?? -Infinity) - (toAmount(a.Price) ?? -Infinity))
  if (sort === 'name') results.sort((a, b) => a.FoodName.localeCompare(b.FoodName))
  return results
}
