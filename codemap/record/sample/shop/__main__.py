"""python -m shop mug=12.50x2 pen=1.20x6 --member --coupon WELCOME5"""
import argparse

from .checkout import checkout
from .models import Cart, Customer


def read_item(text: str):
    name, rest = text.split('=')
    price, _, quantity = rest.partition('x')
    return name, float(price), int(quantity or 1)


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(prog='shop')
    parser.add_argument('items', nargs='+', help='name=price or name=pricexquantity')
    parser.add_argument('--member', action='store_true')
    parser.add_argument('--country', default='NL')
    parser.add_argument('--coupon', default='')
    args = parser.parse_args(argv)
    cart = Cart(Customer('you', args.member, args.country))
    for text in args.items:
        cart.add(*read_item(text))
    order = checkout(cart, args.coupon)
    for name, amount in order['discounts'].items():
        print(f'{name} discount  -{amount:.2f}')
    print(f"tax {order['tax']:.2f}, shipping {order['shipping']:.2f}")
    print(f"total {order['total']:.2f}")
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
