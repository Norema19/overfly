package shop;

import java.util.LinkedHashMap;
import java.util.Map;

/** The rules that lower a price. */
public final class Discounts {
    static final double MEMBER_RATE = 0.10;
    static final int BULK_FROM = 5;
    static final double BULK_RATE = 0.05;
    static final Map<String, Double> COUPONS = Map.of("WELCOME5", 5.0, "SPRING10", 10.0);

    static double round(double amount) {
        return Math.round(amount * 100) / 100.0;
    }

    /** Members get ten percent off everything. */
    static double memberDiscount(Cart cart) {
        if (!cart.customer.member()) {
            return 0;
        }
        return round(cart.subtotal() * MEMBER_RATE);
    }

    /** Five or more of one item: five percent off that line. */
    static double bulkDiscount(Cart cart) {
        double saved = 0;
        for (Item item : cart.items) {
            if (item.quantity >= BULK_FROM) {
                saved += item.total() * BULK_RATE;
            }
        }
        return round(saved);
    }

    /** A coupon is worth a fixed amount, but never more than the cart. */
    static double couponDiscount(Cart cart, String code) {
        if (code == null || code.isEmpty()) {
            return 0;
        }
        if (!COUPONS.containsKey(code)) {
            throw new IllegalArgumentException("Unknown coupon: " + code);
        }
        return Math.min(COUPONS.get(code), cart.subtotal());
    }

    /** Every discount that applies, by name. */
    public static Map<String, Double> allDiscounts(Cart cart, String code) {
        Map<String, Double> found = new LinkedHashMap<>();
        found.put("member", memberDiscount(cart));
        found.put("bulk", bulkDiscount(cart));
        found.put("coupon", couponDiscount(cart, code));
        found.values().removeIf(amount -> amount == 0);
        return found;
    }
}
