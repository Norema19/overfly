package pay;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

public class Desk {
    private final Orders orders;
    private final Gateway gateway;

    public Desk(Orders orders, Gateway gateway) {
        this.orders = orders;
        this.gateway = gateway;
    }

    public String pay(String name, String card) {
        Order order = orders
            .findByName(name)
            .orElseThrow();
        return gateway.charge(card, order.total()) + " in " + LocalDate.now().getYear();
    }

    static List<String> names(Connection db, int age) throws SQLException {
        List<String> names = new ArrayList<>();
        try (PreparedStatement ask = db.prepareStatement("select name from people where age > ?")) {
            ask.setInt(1, age);
            ResultSet rows = ask.executeQuery();
            while (rows.next()) names.add(rows.getString("name"));
        }
        return names;
    }

    static long clock() {
        return System.nanoTime();
    }
}
