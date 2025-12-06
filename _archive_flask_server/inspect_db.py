import psycopg2
from migrate_v2 import DB_CONFIG

def inspect():
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cur = conn.cursor()
        cur.execute("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'bookings';")
        rows = cur.fetchall()
        print("bookings Table Columns:")
        for row in rows:
            print(row)
            
        cur.execute("SELECT * FROM bookings LIMIT 1;")
        print("\nSample Data:")
        print(cur.fetchone())
    except Exception as e:
        print(e)
    finally:
        if conn: conn.close()

if __name__ == "__main__":
    inspect()
