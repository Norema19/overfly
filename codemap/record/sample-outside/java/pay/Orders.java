package pay;

import java.util.Optional;

/** Nothing in this project does this work, as with a repository that a framework fills in. */
public interface Orders {
    Optional<Order> findByName(String name);
}
