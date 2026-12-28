package shop;

/** One line of a cart. */
public class Item {
    final String name;
    final double price;
    final int quantity;

    public Item(String name, double price, int quantity) {
        this.name = name;
        this.price = price;
        this.quantity = quantity;
    }

    public double total() {
        return price * quantity;
    }
}
