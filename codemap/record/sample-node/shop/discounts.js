'use strict';
const COUPONS = { WELCOME5: 5, SPRING10: 10 };

/** Members get ten percent off. */
function memberDiscount(cart) {
  return cart.customer.member ? round(cart.subtotal() * 0.1) : 0;
}

/** Five percent off from ten pieces of anything. */
function bulkDiscount(cart) {
  const pieces = cart.items.reduce((n, item) => n + item.quantity, 0);
  return pieces >= 10 ? round(cart.subtotal() * 0.05) : 0;
}

/** A coupon takes a fixed amount off, never more than the cart is worth. */
function couponDiscount(cart, code) {
  if (!code) return 0;
  const amount = COUPONS[code.toUpperCase()] || 0;
  return Math.min(amount, cart.subtotal());
}

function allDiscounts(cart, coupon) {
  const found = { member: memberDiscount(cart), bulk: bulkDiscount(cart), coupon: couponDiscount(cart, coupon) };
  return Object.fromEntries(Object.entries(found).filter(([, amount]) => amount > 0));
}

const round = n => Math.round(n * 100) / 100;

module.exports = { allDiscounts, memberDiscount, bulkDiscount, couponDiscount, round };
