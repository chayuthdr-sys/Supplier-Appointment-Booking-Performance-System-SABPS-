# migrate_data.py
import json
import psycopg2

# Config DB เดียวกันกับ app.py
DB_CONFIG = {
    "dbname": "sabps_test", "user": "postgres", "password": "p@ssw0rd00", "host": "172.26.10.199", "port": "5432"
}

def migrate():
    conn = psycopg2.connect(**DB_CONFIG)
    cur = conn.cursor()
    
    # 1. ย้าย Suppliers (จาก suppliers.csv หรือ Hardcode เอาก่อน)
    # สมมติเราสร้าง Supplier หลักก่อน
    cur.execute("INSERT INTO Supplier (name) VALUES ('Test Company') ON CONFLICT DO NOTHING;")
    cur.execute("SELECT supplier_id FROM Supplier WHERE name = 'Test Company'")
    sup_id = cur.fetchone()[0]
    
    # 2. ย้าย Booking (จาก bookings.json)
    try:
        with open('bookings.json', 'r', encoding='utf-8') as f:
            data = json.load(f)
            
        print(f"Found {len(data)} bookings. Migrating...")
        
        for b in data:
            # แปลงวันที่
            arrival = f"{b['booking_date']} {b['time_slot']}"
            
            cur.execute("""
                INSERT INTO Booking (
                    supplier_id, expected_arrival_time, promised_quantity, 
                    item_description, booking_reference
                ) VALUES (%s, %s, %s, %s, %s)
                ON CONFLICT (booking_reference) DO NOTHING;
            """, (
                sup_id, arrival, 
                int(b.get('quantity_rolls') or 0), 
                b.get('product_list'), 
                b.get('po_number') or f"PO-{b['id']}" # ถ้าไม่มี PO ให้ Gen ใหม่
            ))
            
        conn.commit()
        print("✅ Migration Success!")
        
    except Exception as e:
        print(f"Error: {e}")
        conn.rollback()
    finally:
        conn.close()

if __name__ == "__main__":
    migrate()