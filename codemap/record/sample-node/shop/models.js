'use strict';
/** One line of a cart. */
class Item {
  constructor(name, price, quantity = 1) { this.name = name; this.price = price; this.quantity = quantity; }
  total() { return this.price * this.quantity; }
}

/** Who is buying. */
class Customer {
  constructor(name, member = false, country = 'NL') { this.name = name; this.member = member; this.country = country; }
}

/** What a customer wants to buy. */
class Cart {
  constructor(customer, items = []) { this.customer = customer; this.items = items; }

  /** Put something in the cart. */
  add(name, price, quantity = 1) {
    const item = new Item(name, price, quantity);
    this.items.push(item);
    return item;
  }

  subtotal() {
    let sum = 0;
    for (const item of this.items) sum += item.total();
    return sum;
  }
}

module.exports = { Item, Customer, Cart };
