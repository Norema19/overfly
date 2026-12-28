//! The rules that lower a price.

use crate::checkout::ShopError;
use crate::models::Cart;
use std::collections::BTreeMap;

pub const MEMBER_RATE: f64 = 0.10;
pub const BULK_FROM: u32 = 5;
pub const BULK_RATE: f64 = 0.05;

/// A rule that takes something off the price of a cart.
pub trait Discount {
    fn name(&self) -> &'static str;
    fn amount(&self, cart: &Cart) -> Result<f64, ShopError>;
}

/// Members get ten percent off everything.
pub struct Member;

/// Five or more of one item: five percent off that line.
pub struct Bulk {
    pub from: u32,
}

/// A coupon is worth a fixed amount, but never more than the cart.
pub struct Coupon {
    pub code: Option<String>,
}

pub fn round(amount: f64) -> f64 {
    (amount * 100.0).round() / 100.0
}

/// What a coupon is worth, if there is such a coupon.
fn coupon_value(code: &str) -> Option<f64> {
    match code {
        "WELCOME5" => Some(5.0),
        "SPRING10" => Some(10.0),
        _ => None,
    }
}

impl Discount for Member {
    fn name(&self) -> &'static str {
        "member"
    }

    fn amount(&self, cart: &Cart) -> Result<f64, ShopError> {
        if !cart.customer.member {
            return Ok(0.0);
        }
        Ok(round(cart.subtotal() * MEMBER_RATE))
    }
}

impl Discount for Bulk {
    fn name(&self) -> &'static str {
        "bulk"
    }

    fn amount(&self, cart: &Cart) -> Result<f64, ShopError> {
        let mut saved = 0.0;
        for item in &cart.items {
            if item.quantity >= self.from {
                saved += item.total() * BULK_RATE;
            }
        }
        Ok(round(saved))
    }
}

impl Discount for Coupon {
    fn name(&self) -> &'static str {
        "coupon"
    }

    fn amount(&self, cart: &Cart) -> Result<f64, ShopError> {
        let Some(code) = &self.code else {
            return Ok(0.0);
        };
        let worth = coupon_value(code).ok_or_else(|| ShopError::UnknownCoupon(code.clone()))?;
        Ok(worth.min(cart.subtotal()))
    }
}

/// Every discount that applies, by name.
pub fn all_discounts(cart: &Cart, code: Option<&str>) -> Result<BTreeMap<String, f64>, ShopError> {
    let rules: Vec<Box<dyn Discount>> = vec![
        Box::new(Member),
        Box::new(Bulk { from: BULK_FROM }),
        Box::new(Coupon { code: code.map(str::to_string) }),
    ];
    let mut found = BTreeMap::new();
    for rule in &rules {
        let amount = rule.amount(cart)?;
        if amount > 0.0 {
            found.insert(rule.name().to_string(), amount);
        }
    }
    Ok(found)
}
