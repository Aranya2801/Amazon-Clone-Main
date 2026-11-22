const test = require('node:test');
const assert = require('node:assert/strict');
const { priceCart, DELIVERY_FEE } = require('../js/cart.js');

const line = (price, qty = 1, originalPrice = price) => ({ price, originalPrice, qty });

test('empty cart costs nothing', () => {
  const s = priceCart([], null);
  assert.equal(s.total, 0);
  assert.equal(s.delivery, 0);
});

test('small orders pay delivery, larger ones do not', () => {
  assert.equal(priceCart([line(399)], null).delivery, DELIVERY_FEE);
  assert.equal(priceCart([line(499)], null).delivery, 0);
});

test('savings include MRP discount', () => {
  const s = priceCart([line(1000, 2, 1500)], null);
  assert.equal(s.subtotal, 2000);
  assert.equal(s.mrp, 3000);
  assert.equal(s.savings, 1000);
});

test('ARANYA10 gives 10% capped at 1000', () => {
  assert.equal(priceCart([line(5000)], 'aranya10').promo.discount, 500);
  assert.equal(priceCart([line(50000)], 'ARANYA10').promo.discount, 1000);
});

test('SAVE20 needs a minimum order', () => {
  const s = priceCart([line(1500)], 'SAVE20');
  assert.match(s.promo.error, /minimum/);
  assert.equal(s.total, 1500);
});

test('PRIME50 is capped at 500', () => {
  const s = priceCart([line(4000)], 'PRIME50');
  assert.equal(s.promo.discount, 500);
  assert.equal(s.total, 3500);
});

test('unknown codes are rejected without changing the total', () => {
  const s = priceCart([line(2000)], 'FREESTUFF');
  assert.equal(s.promo.error, 'Invalid promo code');
  assert.equal(s.total, 2000);
});

test('discount that drops the order under the free-delivery line adds the fee back', () => {
  const s = priceCart([line(540)], 'ARANYA10'); // 540 - 54 = 486 < 499
  assert.equal(s.delivery, DELIVERY_FEE);
  assert.equal(s.total, 486 + DELIVERY_FEE);
});
