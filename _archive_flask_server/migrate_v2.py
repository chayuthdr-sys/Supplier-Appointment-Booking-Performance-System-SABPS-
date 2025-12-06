import psycopg2

# DB Config (Copied from app.py)
DB_CONFIG = {
    "dbname": "sabps_test",
    "user": "postgres",
    "password": "p@ssw0rd00",
    "host": "172.26.10.199",
    "port": "5432"
}

def migrate():
    print("🚀 Starting Database Migration v2...")
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cur = conn.cursor()

        # Create booking_items table
        print("🛠 Creating table: booking_items...")
        cur.execute("""
            CREATE TABLE IF NOT EXISTS booking_items (
                id SERIAL PRIMARY KEY,
                supplier_id INTEGER NOT NULL,
                po_number VARCHAR(100),
                sku VARCHAR(100),
                quantity INTEGER,
                status VARCHAR(50) DEFAULT 'DRAFT', -- DRAFT, ATTACHED, RECEIVED
                booking_id INTEGER REFERENCES Booking(booking_id),
                created_at TIMESTAMP DEFAULT NOW()
            );
        """)
        
        # Add index for faster queries
        cur.execute("CREATE INDEX IF NOT EXISTS idx_booking_items_supplier ON booking_items(supplier_id);")
        cur.execute("CREATE INDEX IF NOT EXISTS idx_booking_items_booking ON booking_items(booking_id);")

        conn.commit()
        print("✅ Migration v2 Complete: booking_items table created.")

    except Exception as e:
        print(f"❌ Migration Failed: {e}")
        if conn: conn.rollback()
    finally:
        if conn: conn.close()

if __name__ == "__main__":
    migrate()
