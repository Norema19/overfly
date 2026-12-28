package shop;

/** Who is buying. */
public record Customer(String name, boolean member, String country) {
    public Customer(String name) {
        this(name, false, "NL");
    }
}
