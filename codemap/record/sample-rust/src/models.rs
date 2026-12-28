//! What the shop is about: customers, items and carts.

/// Who is buying.
#[derive(Debug, Clone, PartialEq)]
pub struct Customer {
    pub name: String,
    pub member: bool,
    pub country: String,
}

impl Customer {
    pub fn new(name: &str, member: bool, country: &str) -> Self {
        Customer { name: name.to_string(), member, country: country.to_string() }
    }
}

/// One line of a cart.
#[derive(Debug, Clone, PartialEq)]
pub struct Item {
    pub name: String,
    pub price: f64,
    pub quantity: u32,
}

impl Item {
    pub fn total(&self) -> f64 {
        self.price * self.quantity as f64
    }
}

/// What a customer wants to buy.
#[derive(Debug, Clone, PartialEq)]
pub struct Cart {
    pub customer: Customer,
    pub items: Vec<Item>,
}

impl Cart {
    pub fn new(customer: Customer) -> Self {
        Cart { customer, items: Vec::new() }
    }

    /// Put something in the cart.
    pub fn add(&mut self, name: &str, price: f64, quantity: u32) -> &Item {
        let item = Item { name: name.to_string(), price, quantity };
        self.items.push(item);
        &self.items[self.items.len() - 1]
    }

    pub fn subtotal(&self) -> f64 {
        let mut sum = 0.0;
        for item in &self.items {
            sum += item.total();
        }
        sum
    }
}
