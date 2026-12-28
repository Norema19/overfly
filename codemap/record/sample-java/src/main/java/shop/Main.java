package shop;

import java.util.ArrayList;
import java.util.List;

/** java -cp target/classes shop.Main mug=12.50x2 pen=1.20x6 --member --coupon WELCOME5 */
public class Main {
    static String flag(List<String> args, String name, String otherwise) {
        int at = args.indexOf(name);
        return at < 0 || at + 1 >= args.size() ? otherwise : args.get(at + 1);
    }

    static Item readItem(String text) {
        String[] halves = text.split("=");
        String[] numbers = halves[1].split("x");
        return new Item(halves[0], Double.parseDouble(numbers[0]), numbers.length > 1 ? Integer.parseInt(numbers[1]) : 1);
    }

    public static void main(String[] argv) {
        List<String> args = new ArrayList<>(List.of(argv));
        boolean member = args.remove("--member");
        Cart cart = new Cart(new Customer("you", member, flag(args, "--country", "NL")));
        for (String text : args) {
            if (text.startsWith("--")) {
                break;
            }
            Item item = readItem(text);
            cart.add(item.name, item.price, item.quantity);
        }
        Checkout.Order order = Checkout.checkout(cart, flag(args, "--coupon", ""));
        order.discounts().forEach((name, amount) -> System.out.printf("%s discount  -%.2f%n", name, amount));
        System.out.printf("tax %.2f, shipping %.2f%n", order.tax(), order.shipping());
        System.out.printf("total %.2f%n", order.total());
    }
}
