"""The rules that lower a price."""
from .models import Cart

MEMBER_RATE = 0.10
BULK_FROM = 5
BULK_RATE = 0.05


def member_discount(cart: Cart) -> float:
    """Members get ten percent off everything."""
    if not cart.customer.member:
        return 0.0
    return round(cart.subtotal() * MEMBER_RATE, 2)


def bulk_discount(cart: Cart) -> float:
    """Five or more of one item: five percent off that line."""
    saved = 0.0
    for item in cart.items:
        if item.quantity >= BULK_FROM:
            saved += item.total() * BULK_RATE
    return round(saved, 2)


def coupon_discount(cart: Cart, code: str) -> float:
    """A coupon is worth a fixed amount, but never more than the cart."""
    coupons = {'WELCOME5': 5.0, 'SPRING10': 10.0}
    if not code:
        return 0.0
    if code not in coupons:
        raise ValueError('Unknown coupon: ' + code)
    return min(coupons[code], cart.subtotal())


def all_discounts(cart: Cart, code: str = '') -> dict:
    """Every discount that applies, by name."""
    found = {
        'member': member_discount(cart),
        'bulk': bulk_discount(cart),
        'coupon': coupon_discount(cart, code),
    }
    return {name: amount for name, amount in found.items() if amount}
