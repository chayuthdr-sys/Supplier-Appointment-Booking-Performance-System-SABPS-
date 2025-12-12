const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    password: 'p@ssw0rd00',
    host: '172.26.10.199',
    port: 5432,
    database: 'sabps_test',
});

async function getBooking() {
    try {
        const client = await pool.connect();
        const res = await client.query('SELECT id FROM bookings LIMIT 1');
        console.log('Booking ID:', res.rows[0]?.id);
        client.release();
    } catch (err) {
        console.error(err);
    } finally {
        pool.end();
    }
}

getBooking();
