package shop;

import java.util.ArrayList;
import java.util.List;

/** What a customer wants to buy. */
public class Cart {
    final Customer customer;
    final List<Item> items = new ArrayList<>();

    public Cart(Customer customer) {
        this.customer = customer;
    }

    /** Put something in the cart. */
    public Item add(String name, double price, int quantity) {
        Item item = new Item(name, price, quantity);
        items.add(item);
        return item;
    }

    public double subtotal() {
        double sum = 0;
        for (Item item : items) {
            sum += item.total();
        }
        return sum;
    }
}
