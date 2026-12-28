package shop;

import java.util.Map;

/** Turns a cart into an order: discounts, tax, shipping and the total. */
public final class Checkout {
    static final Map<String, Double> TAX = Map.of("NL", 0.21, "DE", 0.19, "US", 0.0);
    static final double FREE_SHIPPING_FROM = 50;

    /** What the customer pays, and why. */
    public record Order(double subtotal, Map<String, Double> discounts, double tax, double shipping, double total) {}

    static double taxRate(String country) {
        Double rate = TAX.get(country);
        if (rate == null) {
            throw new IllegalArgumentException("No tax rate for " + country);
        }
        return rate;
    }

    /** Shipping is free for larger orders, and cheaper at home. */
    static double shippingCost(Cart cart, double afterDiscounts) {
        if (afterDiscounts >= FREE_SHIPPING_FROM) {
            return 0;
        }
        return cart.customer.country().equals("NL") ? 4.95 : 9.95;
    }

    /** Work out what the customer pays. */
    public static Order checkout(Cart cart, String coupon) {
        if (cart.items.isEmpty()) {
            throw new IllegalStateException("The cart is empty");
        }
        double subtotal = cart.subtotal();
        Map<String, Double> discounts = Discounts.allDiscounts(cart, coupon);
        double afterDiscounts = subtotal - discounts.values().stream().mapToDouble(Double::doubleValue).sum();
        double tax = Discounts.round(afterDiscounts * taxRate(cart.customer.country()));
        double shipping = shippingCost(cart, afterDiscounts);
        return new Order(subtotal, discounts, tax, shipping, Discounts.round(afterDiscounts + tax + shipping));
    }
}
