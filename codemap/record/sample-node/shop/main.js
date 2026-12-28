'use strict';
/* node shop/main.js mug=12.50x2 pen=1.20x6 --member --coupon WELCOME5 */
const { Cart, Customer } = require('./models');
const { checkout } = require('./checkout');

function readItem(text) {
  const [name, rest] = text.split('=');
  const [price, quantity = '1'] = rest.split('x');
  return [name, Number(price), Number(quantity)];
}

function main(argv) {
  const words = argv.filter(a => !a.startsWith('--')), flag = name => argv.includes('--' + name), value = name => argv[argv.indexOf('--' + name) + 1];
  const coupon = flag('coupon') ? value('coupon') : '', country = flag('country') ? value('country') : 'NL';
  const items = words.filter(w => w.includes('='));
  const cart = new Cart(new Customer('you', flag('member'), country));
  for (const text of items) cart.add(...readItem(text));
  const order = checkout(cart, coupon);
  for (const [name, amount] of Object.entries(order.discounts)) console.log(`${name} discount  -${amount.toFixed(2)}`);
  console.log(`tax ${order.tax.toFixed(2)}, shipping ${order.shipping.toFixed(2)}`);
  console.log(`total ${order.total.toFixed(2)}`);
  return 0;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));
module.exports = { main, readItem };
