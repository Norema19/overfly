//! Turns a cart into an order: discounts, tax, shipping and the total.

use crate::discounts::{all_discounts, round};
use crate::models::Cart;
use std::collections::BTreeMap;
use std::fmt;

pub const FREE_SHIPPING_FROM: f64 = 50.0;

/// Why an order could not be made.
#[derive(Debug, Clone, PartialEq)]
pub enum ShopError {
    EmptyCart,
    UnknownCoupon(String),
    NoTaxRate { country: String },
}

impl fmt::Display for ShopError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            ShopError::EmptyCart => write!(f, "The cart is empty"),
            ShopError::UnknownCoupon(code) => write!(f, "Unknown coupon: {code}"),
            ShopError::NoTaxRate { country } => write!(f, "No tax rate for {country}"),
        }
    }
}

impl std::error::Error for ShopError {}

/// What the customer pays, and why.
#[derive(Debug, Clone, PartialEq)]
pub struct Order {
    pub subtotal: f64,
    pub discounts: BTreeMap<String, f64>,
    pub tax: f64,
    pub shipping: f64,
    pub total: f64,
}

fn tax_rate(country: &str) -> Result<f64, ShopError> {
    match country {
        "NL" => Ok(0.21),
        "DE" => Ok(0.19),
        "US" => Ok(0.0),
        _ => Err(ShopError::NoTaxRate { country: country.to_string() }),
    }
}

/// Shipping is free for larger orders, and cheaper at home.
fn shipping_cost(cart: &Cart, after_discounts: f64) -> f64 {
    if after_discounts >= FREE_SHIPPING_FROM {
        return 0.0;
    }
    if cart.customer.country == "NL" { 4.95 } else { 9.95 }
}

/// Work out what the customer pays.
pub fn checkout(cart: &Cart, coupon: Option<&str>) -> Result<Order, ShopError> {
    if cart.items.is_empty() {
        return Err(ShopError::EmptyCart);
    }
    let subtotal = cart.subtotal();
    let discounts = all_discounts(cart, coupon)?;
    let after_discounts = subtotal - discounts.values().sum::<f64>();
    let tax = round(after_discounts * tax_rate(&cart.customer.country)?);
    let shipping = shipping_cost(cart, after_discounts);
    let total = round(after_discounts + tax + shipping);
    Ok(Order { subtotal, discounts, tax, shipping, total })
}
