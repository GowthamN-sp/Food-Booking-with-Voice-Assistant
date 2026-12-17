import test from 'node:test'
import assert from 'node:assert/strict'
import { filterMenu, dietaryLabel, isAvailable, quantityLimit } from '../src/utils/menu.js'
import { navigationSection } from '../src/utils/navigation.js'
import { replyBlocks, inlineParts } from '../src/utils/echoMarkdown.js'

const foods = [
  { FoodID: 1, FoodName: 'Veggie Burger', Category: 'Burger', Description: 'Crispy patty', Price: '149', IsAvailable: 1 },
  { FoodID: 2, FoodName: 'Chicken Burger', Category: 'Burger', Description: 'Crispy chicken', Price: '169', IsAvailable: 1, TrackInventory: 1, Stock: 0 },
  { FoodID: 3, FoodName: 'Paneer Dosa', Category: 'South Indian', Description: 'Crispy dosa', Price: '99', IsAvailable: 1 },
]
test('combined category, description search, price and availability filters', () => {
  assert.deepEqual(filterMenu(foods, { category: 'Burger', query: 'crispy', maxPrice: 160, availableOnly: true }).map(food => food.FoodID), [1])
  assert.equal(filterMenu(foods, { category: 'Burger', query: 'dosa' }).length, 0)
  assert.equal(filterMenu(foods, { query: 'burgers' }).length, 2)
})
test('sorting preserves original menu order and handles current numeric prices', () => {
  assert.deepEqual(filterMenu(foods, { sort: 'price-asc' }).map(food => food.FoodID), [3, 1, 2])
  assert.deepEqual(filterMenu(foods, { sort: 'price-desc' }).map(food => food.FoodID), [2, 1, 3])
  assert.deepEqual(foods.map(food => food.FoodID), [1, 2, 3])
})
test('dietary classifications require explicit supported metadata', () => {
  assert.equal(dietaryLabel(foods[0]), null)
  assert.equal(dietaryLabel({ ...foods[0], DietaryType: 'Vegetarian' }), 'Vegetarian')
  assert.equal(dietaryLabel({ DietaryType: '<script>' }), null)
})
test('tracked stock and the cart quantity ceiling are respected', () => {
  assert.equal(isAvailable(foods[1]), false)
  assert.equal(quantityLimit({ TrackInventory: 1, Stock: 3 }), 3)
  assert.equal(quantityLimit({ Stock: 100 }), 25)
})
test('structured cards replace dish tables while explanations and subtotals remain', () => {
  const content = 'Here is your meal.\n\n| Food | Price |\n|---|---|\n| Dosa | ₹99 |\n\n**Subtotal:** ₹99\nDelivery calculated at checkout.'
  const blocks = replyBlocks(content, true)
  assert.ok(!blocks.some(block => block.text.includes('Dosa')))
  assert.ok(blocks.some(block => block.text.includes('Subtotal')))
  assert.ok(blocks.some(block => block.text.includes('Delivery')))
  assert.ok(replyBlocks(content, false).some(block => block.text.includes('Dosa')))
})
test('Markdown supports bold, lists and headings without executable HTML or URLs', () => {
  const blocks = replyBlocks('# Your meal\n- **Dosa**\n[Open](javascript:alert(1))\n<img src=x onerror=alert(1)>')
  assert.equal(blocks[0].type, 'heading')
  assert.equal(blocks[1].type, 'list')
  assert.equal(inlineParts('**Dosa**')[0].type, 'strong')
  assert.ok(!JSON.stringify(blocks).includes('onerror'))
  assert.ok(!JSON.stringify(blocks).includes('javascript:'))
})
test('machine output and partial streamed JSON are never exposed', () => {
  assert.equal(replyBlocks('{"tool":"update_cart","arguments":{"id":1}}')[0].text, 'Please explore the suggested dishes or try another request.')
  assert.equal(replyBlocks('{"reply":"A meal for you."}')[0].text, 'A meal for you.')
  assert.equal(replyBlocks('{"tool":')[0].text, 'Preparing your reply…')
})

test('dish details select Menu and account subpages select Profile', () => {
  assert.equal(navigationSection('/food/1'), 'menu')
  assert.equal(navigationSection('/orders'), 'account')
  assert.equal(navigationSection('/addresses', true), 'account')
  assert.equal(navigationSection('/favorites', true), 'account')
  assert.equal(navigationSection('/favorites'), 'favorites')
  assert.equal(navigationSection('/'), 'home')
  assert.equal(navigationSection('/missing'), null)
})
