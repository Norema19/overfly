from dataclasses import dataclass, field


@dataclass
class Item:
    name: str
    price: float
    quantity: int = 1

    def total(self) -> float:
        return self.price * self.quantity


@dataclass
class Customer:
    name: str
    member: bool = False
    country: str = 'NL'


@dataclass
class Cart:
    customer: Customer
    items: list = field(default_factory=list)

    def add(self, name: str, price: float, quantity: int = 1) -> Item:
        """Put an item in the cart. The same item twice becomes one line with a higher quantity."""
        for item in self.items:
            if item.name == name:
                item.quantity += quantity
                return item
        item = Item(name, price, quantity)
        self.items.append(item)
        return item

    def subtotal(self) -> float:
        return sum(item.total() for item in self.items)
