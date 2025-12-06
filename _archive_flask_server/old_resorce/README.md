# Car Booking System

ระบบจองคิวรถขนส่งสินค้า (Car Booking System)

## วิธีการรันแอปพลิเคชัน (How to Run)

สามารถรันได้ 2 วิธี คือผ่าน Docker (แนะนำ) หรือ Python โดยตรง

### วิธีที่ 1: รันด้วย Docker (แนะนำ)
วิธีนี้ง่ายที่สุด ไม่ต้องลง Python หรือ Library เอง

1.  ตรวจสอบว่ามีไฟล์ `docker-compose.yml` และ `Dockerfile` อยู่ในโฟลเดอร์
2.  รันคำสั่ง:
    ```bash
    sudo docker-compose up --build -d
    ```
3.  เปิด Browser ไปที่: `http://localhost:8081`

### วิธีที่ 2: รันด้วย Python (Manual)
หากต้องการรันเพื่อทดสอบแก้ไขโค้ด

1.  ติดตั้ง Python 3.9+
2.  ติดตั้ง Library ที่จำเป็น:
    ```bash
    pip install flask pandas openpyxl waitress
    ```
3.  รันแอปพลิเคชัน:
    ```bash
    python app.py
    ```
4.  เปิด Browser ไปที่: `http://localhost:8080` (ถ้า Run Manual จะยังเป็น 8080)

## ข้อมูลเบื้องต้น
*   **Port**: 8081 (Docker) / 8080 (Manual)
*   **Database**: เก็บข้อมูลในไฟล์ `bookings.json` (ห้ามลบหากต้องการเก็บประวัติ)
*   **Users**:
    *   **Supplier**: ดูรหัสจากไฟล์ `suppliers.csv`
    *   **Admin**: ดูรหัสจากไฟล์ `admins.csv` (Default login: admin / ดูในไฟล์)

## คู่มือการใช้งาน
ดูรายละเอียดเพิ่มเติมได้ที่ [usage_guide.md](usage_guide.md)
