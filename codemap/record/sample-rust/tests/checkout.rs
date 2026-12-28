use shop::checkout::{checkout, ShopError};
use shop::models::{Cart, Customer};

fn cart_for(customer: Customer) -> Cart {
    let mut cart = Cart::new(customer);
    cart.add("mug", 12.5, 2);
    cart
}

#[test]
fn member_with_bulk_order() {
    let mut cart = cart_for(Customer::new("Ada", true, "NL"));
    cart.add("pen", 1.2, 6);
    let order = checkout(&cart, None).unwrap();
    assert_eq!(order.discounts["member"], 3.22);
    assert_eq!(order.discounts["bulk"], 0.36);
}

#[test]
fn coupon_cannot_exceed_the_cart() {
    let mut cart = Cart::new(Customer::new("Bo", false, "NL"));
    cart.add("pen", 1.2, 2);
    assert_eq!(checkout(&cart, Some("WELCOME5")).unwrap().discounts["coupon"], 2.4);
}

#[test]
fn empty_cart_is_refused() {
    let cart = Cart::new(Customer::new("Cy", false, "NL"));
    assert_eq!(checkout(&cart, None), Err(ShopError::EmptyCart));
}

/// This one fails on purpose: there is no tax rate for France, so the map has an error to show.
#[test]
fn unknown_country() {
    let cart = cart_for(Customer::new("Di", false, "FR"));
    assert_eq!(checkout(&cart, None).unwrap().total, 7.85);
}
