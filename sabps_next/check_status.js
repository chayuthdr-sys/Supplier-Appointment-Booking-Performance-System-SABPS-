const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    password: 'p@ssw0rd00',
    host: '172.26.10.199',
    port: 5432,
    database: 'sabps_test',
});

async function checkStatuses() {
    try {
        const client = await pool.connect();

        console.log("--- Distinct Statuses in DB ---");
        const res = await client.query('SELECT DISTINCT status FROM bookings');
        console.table(res.rows);

        client.release();
    } catch (err) {
        console.error(err);
    } finally {
        pool.end();
    }
}

checkStatuses();
