const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    password: process.env.DB_PASSWORD,
    port: process.env.DB_PORT,
});

async function checkBooking() {
    const client = await pool.connect();
    try {
        console.log('Checking for booking with driver_phone = 0812345678...');
        const res = await client.query(`
      SELECT id, booking_ref, truck_license_plate, driver_phone, status 
      FROM bookings 
      WHERE driver_phone = '0812345678'
    `);

        if (res.rows.length > 0) {
            console.log('✅ Booking Found:', res.rows[0]);
        } else {
            console.log('❌ Booking NOT Found');
        }
    } catch (err) {
        console.error('Query failed:', err);
    } finally {
        client.release();
        await pool.end();
    }
}

checkBooking();
