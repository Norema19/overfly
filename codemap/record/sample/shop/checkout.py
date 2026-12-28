"""Turns a cart into an order: discounts, tax, shipping and the total."""
from .discounts import all_discounts
from .models import Cart

TAX = {'NL': 0.21, 'DE': 0.19, 'US': 0.0}
FREE_SHIPPING_FROM = 50.0


def tax_rate(country: str) -> float:
    return TAX[country]


def shipping_cost(cart: Cart, after_discounts: float) -> float:
    """Shipping is free for larger orders, and cheaper at home."""
    if after_discounts >= FREE_SHIPPING_FROM:
        return 0.0
    return 4.95 if cart.customer.country == 'NL' else 9.95


def checkout(cart: Cart, coupon: str = '') -> dict:
    """Work out what the customer pays."""
    if not cart.items:
        raise ValueError('The cart is empty')
    subtotal = cart.subtotal()
    discounts = all_discounts(cart, coupon)
    after_discounts = subtotal - sum(discounts.values())
    tax = round(after_discounts * tax_rate(cart.customer.country), 2)
    shipping = shipping_cost(cart, after_discounts)
    return {
        'subtotal': subtotal,
        'discounts': discounts,
        'tax': tax,
        'shipping': shipping,
        'total': round(after_discounts + tax + shipping, 2),
    }
