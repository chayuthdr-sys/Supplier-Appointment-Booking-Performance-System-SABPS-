# โปรเจกต์: SABPS (Supplier Appointment & Booking System)

![Project Status](https://img.shields.io/badge/Status-Completed-success)
![Data Integrity](https://img.shields.io/badge/Data%20Integrity-High-blue)
![Tech Stack](https://img.shields.io/badge/Stack-Next.js%20%7C%20Tailwind%20%7C%20PostgresSQL-blue)

## Executive Summary (สรุปภาพรวม)
**SABPS (Supplier Appointment & Booking System)** หรือ **FSPT Car Booking** ถูกออกแบบมาเพื่อ **แก้ปัญหาความแออัดของการจราจรภายในโรงงาน** และการจัดการคิวรับสินค้าที่ไม่มีประสิทธิภาพ
ระบบนี้ช่วยให้ Supplier สามารถจองคิวส่งของล่วงหน้าผ่าน Web Application ทำให้ Warehouse สามารถบริหารจัดการทรัพยากร (ช่องจอด, พนักงาน, รถโฟล์คลิฟท์) ได้อย่างแม่นยำ และลดข้อผิดพลาดจากการสื่อสารแบบ Manual

---

## The Business Challenge & Data Gap
ก่อนที่จะมีระบบนี้ องค์กรประสบปัญหา:
* **Truck Congestion:** รถขนส่งสินค้ามาถึงพร้อมกันโดยไม่ได้นัดหมาย ทำให้เกิดการรอคิวที่ยาวนานและรถติดหน้าโรงงาน
* **Communication Issues:** การนัดหมายผ่านไลน์หรือโทรศัพท์ (Manual Process) ทำให้ตรวจสอบข้อมูลย้อนหลังยาก ข้อมูลสูญหาย
* **Lack of Visibility:** หน้างานไม่ทราบล่วงหน้าว่าจะมีสินค้าอะไร หรือรถประเภทไหนเข้ามาในช่วงเวลาใด ทำให้เตรียมการรับของไม่ทัน

---

## Data Architecture & Modeling
> *Note: แผนภาพแสดงโครงสร้างข้อมูลหลักของระบบ SABPS*

ระบบนี้ใช้โครงสร้างแบบ Relational Database เพื่อเชื่อมโยงการจอง, ข้อมูล Supplier, และรายการสินค้า (PO List):

```mermaid
erDiagram
    %% ==========================================================
    %% 1. ตารางหลัก (Fact Table) - BOOKING
    %% ==========================================================
    BOOKING {
        int id PK "รหัสการจอง"
        string booking_ref "Ref No (เช่น BK-202501-001)"
        datetime entry_date "วันที่เข้าส่งของ"
        string time_slot "ช่วงเวลา (เช่น 08:00-09:00)"
        string status "สถานะ (Draft/Booked/Arrived/Completed)"
        string truck_license "ทะเบียนรถ"
        string driver_name "ชื่อคนขับ"
        string driver_phone "เบอร์โทรศัพท์"
        datetime actual_in_time "เวลาเข้าจริง"
        datetime actual_out_time "เวลาออกจริง"
        string dock_id FK "ช่องจอดที่ระบุ"
        string supplier_id FK "คู่ค้า"
        string failure_reason "เหตุผลที่เข้าส่งไม่ได้ (ถ้ามี)"
    }

    %% ==========================================================
    %% 2. ตาราง Transaction Detail
    %% ==========================================================
    BOOKING_ITEM {
        int id PK
        int booking_id FK
        string po_number "เลขที่ PO"
        string part_number "รหัสสินค้า"
        string part_name "ชื่อสินค้า"
        int quantity "จำนวนตามแผน"
        int actual_qty "จำนวนรับจริง"
        string remark "หมายเหตุ/ความเสียหาย"
    }

    %% ==========================================================
    %% 3. ตาราง Master Data
    %% ==========================================================
    SUPPLIER {
        string id PK
        string name "ชื่อบริษัท"
        string category "หมวดหมู่สินค้า"
        string contact_email
        int duration_mins "ระยะเวลามาตรฐานในการลงของ"
    }

    DOCK {
        string id PK
        string name "ชื่อช่องจอด (Gate)"
        string type "ประเภทช่องจอด"
        boolean is_active
    }

    USER {
        int id PK
        string username
        string role "Admin/Supplier/Gate"
        string department
    }

    %% ==========================================================
    %% 4. ความสัมพันธ์ (Relationships)
    %% ==========================================================
    SUPPLIER ||--o{ BOOKING : creates
    DOCK ||--o{ BOOKING : assigned_to
    BOOKING ||--o{ BOOKING_ITEM : contains
    USER ||--o{ BOOKING : manages
```

# Example UI
> *ภาพรวมหน้าจอ Admin Dashboard และตารางการจอง*
*(แสดง Dashboard ที่มี Gantt Chart และ Booking List)*
![Admin Dashboard](https://img.shields.io/badge/View-Dashboard-success)
<img width="944" height="469" alt="image" src="https://github.com/user-attachments/assets/876b2ac3-ca92-4775-b66f-006fc6efebfd" />

## Booking Statistics Dashboard

```mermaid
pie
    title Booking Status Overview (Monthly)
    "Pending/Draft" : 10
    "Booked (Confirmed)" : 45
    "Arrived (Processing)" : 15
    "Completed (Finished)" : 80
    "Cancelled" : 5
```

### A. Summary by Dock Usage (Utilization)

| Dock/Gate | Total Bookings | Utilization % | Status |
| :--- | :---: | :---: | :--- |
| **Dock 01 (General)** | 150 | 92% | <span style="color:green">Active</span> |
| **Dock 02 (Spare)** | 40 | 35% | <span style="color:green">Active</span> |
| **Dock 03 (Heavy)** | 85 | 70% | <span style="color:orange">Maintenance</span> |

---

### B. Daily Incoming Tracking (ตัวอย่างข้อมูลวันนี้)

| Time Slot | Supplier | PO Number | License Plate | Status |
| :--- | :--- | :--- | :---: | :---: |
| 08:00 - 09:00 | ABC Packaging | PO-99001 | 1กก-1234 | <span style="color:green">Completed</span> |
| 09:00 - 10:00 | Thai Films Ltd. | PO-99002 | 2ขข-5678 | <span style="color:blue">Arrived</span> |
| 10:30 - 11:30 | Global Ink Co. | PO-99005 | 3คค-9999 | <span style="color:gray">Booked</span> |
| **Total** | **3 Bookings** | | | |

---

## Conclusion (บทสรุป)

**SABPS App** ช่วยยกระดับกระบวนการ Inbound Logistics ของบริษัท:
* **Centralized Data:** รวบรวมข้อมูลการนัดหมายทั้งหมดไว้บน Cloud เข้าถึงได้ทุกที่
* **Efficiency:** ลดเวลารอคอยของรถขนส่ง (Wait Time) และเพิ่มรอบหมุนเวียนของช่องจอด (Dock Turnover)
* **Real-time Monitoring:** ผู้บริหารและหน้างานสามารถติดตามสถานะการรับของได้ทันทีผ่าน Dashboard

ระบบนี้เตรียมความพร้อมสำหรับการเชื่อมต่อกับระบบ ERP ในอนาคต เพื่อการจัดการ Supply Chain ที่ไร้รอยต่อ (Seamless Integration).



## Frontend (Next.js)
**Location:** `./sabps_next`
**Port:** `3000`

This service handles:
- Supplier Login & Management
- Booking Creation
- Item Management
- Admin Dashboard

### How to Run:
```bash
cd sabps_next
npm run dev
```
Access Portal: `http://localhost:3000`

---
## Project Structure
- `/sabps_next`: Next.js Frontend & Backend API code.
- `/_archive_flask_server`: Legacy Python/Flask code (Decommissioned).
- `workflow_specification.md`: System logic documentation.
