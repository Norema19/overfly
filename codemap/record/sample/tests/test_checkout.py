import pytest

from shop.checkout import checkout
from shop.models import Cart, Customer


def cart_for(member=False, country='NL'):
    return Cart(Customer('Ada', member, country))


def test_member_with_bulk_order():
    cart = cart_for(member=True)
    cart.add('mug', 12.50, 2)
    cart.add('pen', 1.20, 6)
    order = checkout(cart)
    assert order['discounts'] == {'member': 3.22, 'bulk': 0.36}
    assert order['shipping'] == 4.95


def test_coupon_cannot_exceed_the_cart():
    cart = cart_for()
    cart.add('pen', 1.20, 2)
    order = checkout(cart, 'WELCOME5')
    assert order['total'] == 4.95


def test_unknown_country():
    cart = cart_for(country='FR')
    cart.add('mug', 12.50)
    order = checkout(cart)
    assert order['tax'] > 0


def test_empty_cart_is_refused():
    with pytest.raises(ValueError):
        checkout(cart_for())
