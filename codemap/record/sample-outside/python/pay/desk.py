"""Pays an order: a database, a payment service on the web, and a gateway that is only promised."""
import json
import sqlite3
import urllib.request
from abc import ABC, abstractmethod
from time import sleep as wait


class Gateway(ABC):
    @abstractmethod
    def charge(self, card: str, amount: float) -> str:
        """Takes the money and gives back the number of the payment."""


class WebGateway(Gateway):
    def charge(self, card: str, amount: float) -> str:
        with urllib.request.urlopen('http://127.0.0.1:9/charge') as answer:
            return json.loads(answer.read())['id']


class Orders:
    def __init__(self, path: str):
        self.db = sqlite3.connect(path)

    def total(self, name: str) -> float:
        rows = self.db.execute('select total from orders where name = ?', (name,)).fetchall()
        return sum(row[0] for row in rows)


def pay(orders: Orders, gateway: Gateway, name: str, card: str) -> str:
    amount = orders.total(name)
    for _ in range(3):
        try:
            return gateway.charge(card, amount)
        except ConnectionError:
            wait(60)
    return 'not paid'


async def rate(client, code: str) -> float:
    return (await client.fetch(code))['rate']
