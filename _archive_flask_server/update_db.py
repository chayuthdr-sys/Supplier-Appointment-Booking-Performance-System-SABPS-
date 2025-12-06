import psycopg2

# ⚠️ แก้รหัสผ่านตรงนี้
DB_CONFIG = {
    "dbname": "sabps_test", "user": "postgres", "password": "p@ssw0rd00", "host": "172.26.10.199", "port": "5432"
}

try:
    conn = psycopg2.connect(**DB_CONFIG)
    cur = conn.cursor()

    # เพิ่มคอลัมน์ code และ password ถ้ายังไม่มี
    print("🛠 กำลังอัปเกรดตาราง Supplier...")
    cur.execute("ALTER TABLE Supplier ADD COLUMN IF NOT EXISTS code VARCHAR(50) UNIQUE;")
    cur.execute("ALTER TABLE Supplier ADD COLUMN IF NOT EXISTS password VARCHAR(100);")

    conn.commit()
    print("✅ อัปเกรดฐานข้อมูลสำเร็จ!")
except Exception as e:
    print(f"❌ Error: {e}")
finally:
    if conn: conn.close()