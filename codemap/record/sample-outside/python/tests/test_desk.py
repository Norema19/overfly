import unittest
import sqlite3

from pay.desk import Orders, WebGateway, pay


class DeskTest(unittest.TestCase):
    def test_pay(self):
        self.assertEqual(pay(Orders(':memory:'), WebGateway(), 'ada', '42'), 'ch_1 of 12')

    def test_library_called_from_a_test(self):
        self.assertEqual(sqlite3.connect('/nowhere/none.db'), 7)
