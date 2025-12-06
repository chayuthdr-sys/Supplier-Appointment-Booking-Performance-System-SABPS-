import csv
import os

# ข้อมูล Supplier ที่ถูกต้อง (User, Name, Pass)
suppliers = [
    ["Code", "Name", "Password"],
    ["S0001", "TestCompany", "1234"],
    ["S0002", "ThaiPoly", "5678"]
]

# ข้อมูล Admin ที่ถูกต้อง
admins = [
    ["Username", "Name", "Password"],
    ["admin", "IT Manager", "1234"]
]

def write_file(filename, data):
    try:
        if os.path.exists(filename):
            os.remove(filename)
        with open(filename, mode='w', newline='', encoding='utf-8') as f:
            writer = csv.writer(f)
            writer.writerows(data)
        print(f"✅ สร้างไฟล์ {filename} สำเร็จ!")
    except Exception as e:
        print(f"❌ Error: {e}")

# เริ่มสร้าง
write_file("suppliers.csv", suppliers)
write_file("admins.csv", admins)
