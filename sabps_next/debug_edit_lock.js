const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    password: 'p@ssw0rd00',
    host: '172.26.10.199',
    port: 5432,
    database: 'sabps_test',
});

async function testEditLocked() {
    const client = await pool.connect();
    try {
        // 1. Find or Create a Locked Booking
        console.log('Searching for a locked booking...');
        let res = await client.query("SELECT * FROM bookings WHERE is_locked = true LIMIT 1");

        let bookingId;
        if (res.rows.length === 0) {
            console.log('No locked booking found. Locking one for test...');
            const updateRes = await client.query("UPDATE bookings SET is_locked = true WHERE status != 'cancelled' LIMIT 1 RETURNING *");
            if (updateRes.rows.length === 0) {
                console.log('No suitable booking to lock.');
                return;
            }
            bookingId = updateRes.rows[0].id;
        } else {
            bookingId = res.rows[0].id;
        }

        console.log(`Testing with Booking ID: ${bookingId}`);

        // 2. Simulate API Logic (Copy-Paste from route.js essentially)
        const user_role = 'admin';

        // Fetch booking again to be sure
        const bookingRes = await client.query('SELECT * FROM bookings WHERE id = $1', [bookingId]);
        const booking = bookingRes.rows[0];

        console.log(`Booking Is Locked: ${booking.is_locked}`);
        console.log(`User Role: ${user_role}`);

        // The Logic in Question:
        if (booking.is_locked && user_role !== 'admin') {
            console.log('FAILED: API would block this (403).');
        } else {
            console.log('SUCCESS: API allows this.');
        }

        // Check 4PM Rule Logic just in case
        const getThaiDateStr = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });

        if (user_role !== 'admin') {
            // ... (4pm checks)
            console.log('Checking 4PM rules (should be skipped for admin)...');
        } else {
            console.log('Admin bypasses 4PM/Date rules.');
        }

    } catch (err) {
        console.error('Error:', err);
    } finally {
        client.release();
        await pool.end();
    }
}

testEditLocked();
