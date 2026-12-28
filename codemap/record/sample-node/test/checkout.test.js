'use strict';
const test = require('node:test'), assert = require('node:assert');
const { Cart, Customer } = require('../shop/models');
const { checkout } = require('../shop/checkout');

test('member with bulk order', () => {
  const cart = new Cart(new Customer('Ada', true));
  cart.add('mug', 12.5, 2); cart.add('pen', 1.2, 10);
  const order = checkout(cart);
  assert.deepStrictEqual(Object.keys(order.discounts), ['member', 'bulk']);
});

test('coupon cannot exceed the cart', () => {
  const cart = new Cart(new Customer('Bo'));
  cart.add('pen', 1.2, 2);
  assert.strictEqual(checkout(cart, 'SPRING10').discounts.coupon, 2.4);
});

test('empty cart is refused', () => {
  assert.throws(() => checkout(new Cart(new Customer('Cy'))), /empty/);
});

/* This one fails on purpose: there is no tax rate for France, so the map has an error to show. */
test('unknown country', () => {
  const cart = new Cart(new Customer('Di', false, 'FR'));
  cart.add('pen', 1.2, 2);
  assert.strictEqual(checkout(cart).total, 7.85);
});
