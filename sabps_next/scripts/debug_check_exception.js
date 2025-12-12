const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    password: 'p@ssw0rd00',
    host: '172.26.10.199',
    port: 5432,
    database: 'sabps_test',
});

async function run() {
    const client = await pool.connect();
    try {
        const res = await client.query(`
            SELECT 
                b.id, 
                b.status, 
                b.scheduled_date,
                b.expected_arrival_time,
                ex.incident_type, 
                be.actual_in_time 
            FROM bookings b 
            LEFT JOIN exceptions ex ON b.id = ex.booking_id 
            LEFT JOIN booking_events be ON b.id = be.booking_id
            WHERE b.booking_ref = 'BK-12879503-833'
        `);
        console.log(JSON.stringify(res.rows, null, 2));
    } catch (e) {
        console.error(e);
    } finally {
        client.release();
        pool.end();
    }
}
run();
