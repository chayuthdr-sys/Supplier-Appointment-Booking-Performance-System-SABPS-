const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
});

async function findBooking() {
    const client = await pool.connect();
    try {
        const res = await client.query("SELECT id, booking_ref FROM bookings WHERE booking_ref = 'BK-05530201-172'");
        console.log(JSON.stringify(res.rows, null, 2));
    } catch (err) {
        console.error(err);
    } finally {
        client.release();
        pool.end();
    }
}

findBooking();
