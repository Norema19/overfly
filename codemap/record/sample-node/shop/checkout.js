'use strict';
const { allDiscounts, round } = require('./discounts');

const TAX = { NL: 0.21, DE: 0.19, BE: 0.21 };

function taxRate(customer) {
  const rate = TAX[customer.country];
  if (rate === undefined) throw new Error('No tax rate for ' + customer.country);
  return rate;
}

function shippingCost(cart, afterDiscounts) {
  return afterDiscounts >= 50 ? 0 : 4.95;
}

/** Work out what the customer pays. */
function checkout(cart, coupon = '') {
  if (!cart.items.length) throw new Error('The cart is empty');
  const subtotal = cart.subtotal();
  const discounts = allDiscounts(cart, coupon);
  const afterDiscounts = subtotal - Object.values(discounts).reduce((a, b) => a + b, 0);
  const tax = round(afterDiscounts * taxRate(cart.customer));
  const shipping = shippingCost(cart, afterDiscounts);
  return { subtotal, discounts, tax, shipping, total: round(afterDiscounts + tax + shipping) };
}

module.exports = { checkout, taxRate, shippingCost };
