import psycopg2

# DB Config (Matching previous scripts)
DB_CONFIG = {
    "dbname": "sabps_test",
    "user": "postgres",
    "password": "p@ssw0rd00",
    "host": "172.26.10.199",
    "port": "5432"
}

def migrate():
    print("🚀 Starting Schema Alignment Migration...")
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cur = conn.cursor()

        # 1. Create truck_standards table
        print("🛠 Creating table: truck_standards...")
        cur.execute("DROP TABLE IF EXISTS truck_standards;")
        cur.execute("""
            CREATE TABLE truck_standards (
                id SERIAL PRIMARY KEY,
                truck_type VARCHAR(50) UNIQUE NOT NULL,
                standard_duration INTEGER NOT NULL, -- minutes
                min_duration INTEGER NOT NULL,
                max_duration INTEGER NOT NULL,
                created_at TIMESTAMP DEFAULT NOW()
            );
        """)
        
        # Insert default standards
        print("📥 Inserting default truck standards...")
        standards = [
            ('4W', 30, 30, 30),
            ('6W', 60, 30, 60),
            ('10W', 60, 30, 60),
            ('12W', 60, 30, 60),
            ('18W', 120, 30, 120),
            ('22W', 120, 30, 120)
        ]
        for s in standards:
            cur.execute("""
                INSERT INTO truck_standards (truck_type, standard_duration, min_duration, max_duration)
                VALUES (%s, %s, %s, %s)
                ON CONFLICT (truck_type) DO UPDATE 
                SET standard_duration = EXCLUDED.standard_duration,
                    min_duration = EXCLUDED.min_duration,
                    max_duration = EXCLUDED.max_duration;
            """, s)

        # 2. Update booking_items table
        print("🛠 Updating table: booking_items...")
        
        # Rename sku -> product_name
        # Check if column exists first to avoid error if re-running
        cur.execute("SELECT column_name FROM information_schema.columns WHERE table_name='booking_items' AND column_name='sku';")
        if cur.fetchone():
            print("   -> Renaming sku to product_name")
            cur.execute("ALTER TABLE booking_items RENAME COLUMN sku TO product_name;")
        
        # Add new columns
        new_cols = [
            ("unit", "VARCHAR(50)"),
            ("pallet_qty", "INTEGER"),
            ("remark", "TEXT")
        ]
        
        for col, dtype in new_cols:
            cur.execute(f"SELECT column_name FROM information_schema.columns WHERE table_name='booking_items' AND column_name='{col}';")
            if not cur.fetchone():
                print(f"   -> Adding column {col}")
                cur.execute(f"ALTER TABLE booking_items ADD COLUMN {col} {dtype};")

        conn.commit()
        print("✅ Schema Alignment Complete.")

    except Exception as e:
        print(f"❌ Migration Failed: {e}")
        if conn: conn.rollback()
    finally:
        if conn: conn.close()

if __name__ == "__main__":
    migrate()
