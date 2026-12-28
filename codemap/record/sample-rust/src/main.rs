//! cargo run -- mug=12.50x2 pen=1.20x6 --member --coupon WELCOME5

use shop::checkout::checkout;
use shop::models::{Cart, Customer};

fn flag(args: &[String], name: &str) -> Option<String> {
    let at = args.iter().position(|a| a == name)?;
    args.get(at + 1).cloned()
}

fn read_item(text: &str) -> Option<(&str, f64, u32)> {
    let (name, rest) = text.split_once('=')?;
    let (price, quantity) = rest.split_once('x').unwrap_or((rest, "1"));
    Some((name, price.parse().ok()?, quantity.parse().ok()?))
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let member = args.iter().any(|a| a == "--member");
    let country = flag(&args, "--country").unwrap_or("NL".to_string());
    let mut cart = Cart::new(Customer::new("you", member, &country));
    for (name, price, quantity) in args.iter().filter_map(|a| read_item(a)) {
        cart.add(name, price, quantity);
    }
    let coupon = flag(&args, "--coupon");
    match checkout(&cart, coupon.as_deref()) {
        Ok(order) => {
            for (name, amount) in &order.discounts {
                println!("{name} discount  -{amount:.2}");
            }
            println!("tax {:.2}, shipping {:.2}", order.tax, order.shipping);
            println!("total {:.2}", order.total);
        }
        Err(e) => {
            eprintln!("{e}");
            std::process::exit(1);
        }
    }
}
