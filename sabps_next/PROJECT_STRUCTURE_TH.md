# โครงสร้างโปรเจกต์และการทำงานร่วมกัน (System Architecture & Collaboration)

ไฟล์เอกสารนี้อธิบายโครงสร้างของโปรเจกต์ `sabps_next` และหน้าที่ของแต่ละส่วน เพื่อให้เข้าใจภาพรวมการทำงานของระบบ

## โครงสร้างหลัก (Root Directory)

*   `app/`: โฟลเดอร์หลักสำหรับ Next.js App Router เก็บหน้าเว็บ (Pages) และ API Routes
*   `lib/`: เก็บไลบรารีที่ใช้ร่วมกัน เช่น การเชื่อมต่อฐานข้อมูล (`db.js`)
*   `context/`: เก็บ React Context สำหรับจัดการ Global State เช่น ข้อมูลการ Login (`AuthContext.js`)
*   `scripts/`: เก็บ Script ต่างๆ สำหรับการ Maintenance, Migration หรือแก้ไขข้อมูลแบบ Manual
*   `public/`: เก็บไฟล์ Static เช่น รูปภาพ
*   `requirements.txt`: รายชื่อ Library และ Version ที่ต้องติดตั้ง
*   `package.json`: ไฟล์ตั้งค่าโปรเจกต์ Node.js และ Dependencies

---

## 1. ส่วนหน้าเว็บ (Frontend - `app/`)

ระบบแบ่งออกเป็น 2 ส่วนหลักตามผู้ใช้งาน: **Admin** และ **Supplier**

### 1.1 สำหรับผู้ดูแลระบบ (`app/admin/`)
*   `layout.js`: โครงสร้างหลักของหน้า Admin (Sidebar เมนู, ปุ่ม Logout)
*   `dashboard/`: หน้า Dashboard หลัก แสดงกราฟสถิติและรายการนำส่งสินค้าที่ผิดปกติ
*   `dashboard/[supplierId]/`: หน้าเจาะจงรายละเอียดของ Supplier แต่ละราย
*   `scan/`: หน้าสแกน QR Code สำหรับรับสินค้า
*   `bookings/`: หน้าจัดการ Booking (รายการจอง) ทั้งหมด
*   `schedule/`: หน้าตารางงาน (Gantt Chart) สำหรับดูภาพรวมการจอง
*   `users/`: หน้าจัดการผู้ใช้งาน (รวมถึงการ Reset Password)
*   `suppliers/`: หน้าจัดการข้อมูล Supplier
*   `items/`: หน้าจัดการสินค้า (Items)

### 1.2 สำหรับซัพพลายเออร์ (`app/supplier/`)
*   `layout.js`: โครงสร้างหลักของหน้า Supplier (Sidebar เมนู)
*   `dashboard/`: หน้า Dashboard สำหรับดูผลการประเมินของตัวเอง (OTIF Score)
*   `items/`: หน้าดูรายการสินค้าของตนเอง
*   `book/`: หน้าทำการจองคิวส่งสินค้า (Booking)
    *   `print/[id]/`: หน้าสำหรับพิมพ์เอกสารใบนำส่ง (Delivery Note)

### 1.3 การยืนยันตัวตน (`app/login/`)
*   `page.js`: หน้า Login หลัก เชื่อมต่อกับ API เพื่อตรวจสอบ Username/Password

---

## 2. ส่วนหลังบ้าน (Backend API - `app/api/`)

API ทำหน้าที่รับ-ส่งข้อมูลระหว่างหน้าเว็บกับฐานข้อมูล PostgreSQL

*   `auth/`: จัดการเรื่อง Login (`login/route.js`) และการตรวจสอบ Session
*   `admin/`: API สำหรับฝั่ง Admin
    *   `dashboard/`: ดึงข้อมูลสถิติ (Stats, Trends, Failures)
    *   `bookings/`: ดึง/แก้ไข/ลบ ข้อมูลการจอง
    *   `users/`: จัดการข้อมูล User
*   `scan/`: API สำหรับการสแกน QR Code (`route.js`)
*   `supplier/`: API สำหรับฝั่ง Supplier (ดึงรายการสินค้า, สร้าง Booking)

---

## 3. การทำงานร่วมกัน (Component Interaction)

1.  **Database Connection (`lib/db.js`)**: ทุก API Route จะเรียกใช้ `pool` จากไฟล์นี้เพื่อเชื่อมต่อ Database ปัจจุบันใช้ IP `172.26.10.199`
2.  **Authentication Flow**:
    *   User กรอกข้อมูลที่หน้า `app/login/page.js`
    *   ระบบเรียก API `api/auth/login`
    *   หากสำเร็จ API จะส่ง Cookie (Token) กลับมา
    *   `AuthContext.js` จะตรวจสอบ Role (Admin/Supplier) และ Redirect ไปยังหน้า Dashboard ที่เหมาะสม
3.  **Data Fetching**: หน้าเว็บ (Frontend) จะใช้ `fetch()` เรียกไปที่ `api/...` เพื่อดึงข้อมูล JSON มาแสดงผล โดยมีการกรองข้อมูลตามสิทธิ์ของผู้ใช้ (เช่น Supplier จะเห็นเฉพาะข้อมูลของตัวเอง)

## 4. สคริปต์ช่วยเหลือ (`scripts/`)
ใช้สำหรับงานแก้ไขปัญหาเฉพาะหน้า หรือการย้ายข้อมูล ตัวอย่างสำคัญ:
*   `reset_admin.js`: ใช้รีเซ็ตรหัสผ่านของ Admin เป็นค่าเริ่มต้น (`admin123`)
*   `debug_*.js`: สคริปต์สำหรับตรวจสอบข้อมูลใน Database (Debug)

---
*เอกสารนี้จัดทำขึ้นเพื่อเป็นแนวทางในการพัฒนาและดูแลรักษาระบบ SABPS Next*
