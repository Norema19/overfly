package shop;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;

class CheckoutTest {
    static Cart cartFor(Customer customer) {
        Cart cart = new Cart(customer);
        cart.add("mug", 12.5, 2);
        return cart;
    }

    @Test
    void memberWithBulkOrder() {
        Cart cart = cartFor(new Customer("Ada", true, "NL"));
        cart.add("pen", 1.2, 6);
        Checkout.Order order = Checkout.checkout(cart, "");
        assertEquals(3.22, order.discounts().get("member"));
        assertEquals(0.36, order.discounts().get("bulk"));
    }

    @Test
    void couponCannotExceedTheCart() {
        Cart cart = new Cart(new Customer("Bo"));
        cart.add("pen", 1.2, 2);
        assertEquals(2.4, Checkout.checkout(cart, "WELCOME5").discounts().get("coupon"));
    }

    @Test
    void emptyCartIsRefused() {
        assertThrows(IllegalStateException.class, () -> Checkout.checkout(new Cart(new Customer("Cy")), ""));
    }

    /* This one fails on purpose: there is no tax rate for France, so the map has an error to show. */
    @Test
    void unknownCountry() {
        Cart cart = cartFor(new Customer("Di", false, "FR"));
        assertEquals(7.85, Checkout.checkout(cart, "").total());
    }
}
