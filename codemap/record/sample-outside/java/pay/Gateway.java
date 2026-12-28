package pay;

/** Takes money. Only a promise: other classes do it. */
public interface Gateway {
    String charge(String card, double amount);
}
