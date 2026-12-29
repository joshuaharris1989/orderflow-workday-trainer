"""Real local verification suite for real-lab/ (real Python, SQLite3 & EXPLAIN QUERY PLAN)."""
import unittest
from app import (
    add_item,
    create_orders_index,
    init_db,
    list_orders_page,
    search_user_by_email,
    verify_jwt_claims,
)


class TestOrderFlowRealLab(unittest.TestCase):
    def test_cart_isolation(self):
        self.assertEqual(add_item("sku-1"), ["sku-1"])
        self.assertEqual(add_item("sku-2"), ["sku-2"])
        self.assertEqual(add_item("sku-3", ["existing"]), ["existing", "sku-3"])

    def test_jwt_expiry_enforced(self):
        self.assertEqual(verify_jwt_claims({"sub": 42, "exp": 900}, 1000)[0], 401)
        self.assertEqual(verify_jwt_claims({"sub": 42}, 1000)[0], 401)
        self.assertEqual(verify_jwt_claims({"sub": 42, "exp": 2000}, 1000)[0], 200)

    def test_cursor_pagination(self):
        rows = [{"id": 101}, {"id": 102}, {"id": 103}, {"id": 104}]
        self.assertEqual([r["id"] for r in list_orders_page(rows, 0, 2)], [101, 102])
        self.assertEqual([r["id"] for r in list_orders_page(rows, 102, 2)], [103, 104])

    def test_sqlite_sqli_protection_and_index_plan(self):
        conn = init_db()
        # Parameterized query blocks SQL injection
        self.assertEqual(search_user_by_email(conn, "' OR '1'='1"), [])
        self.assertEqual(search_user_by_email(conn, "maya@example.com"), [(42, "maya@example.com")])

        # Before index: SQLite performs SCAN orders
        before = " ".join(str(r) for r in conn.execute("EXPLAIN QUERY PLAN SELECT * FROM orders WHERE user_id = 42").fetchall())
        self.assertIn("SCAN orders", before)

        # After CREATE INDEX: SQLite switches to SEARCH orders USING INDEX idx_orders_user_id
        create_orders_index(conn)
        after = " ".join(str(r) for r in conn.execute("EXPLAIN QUERY PLAN SELECT * FROM orders WHERE user_id = 42").fetchall())
        self.assertIn("USING INDEX idx_orders_user_id", after)


if __name__ == "__main__":
    unittest.main(verbosity=2)
