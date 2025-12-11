const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    password: 'p@ssw0rd00',
    host: '172.26.10.199',
    port: 5432,
    database: 'sabps_test',
});

async function migrateStatus() {
    try {
        const client = await pool.connect();

        console.log("Migrating 'completed' to 'arrived'...");
        const res = await client.query("UPDATE bookings SET status = 'arrived' WHERE status = 'completed'");
        console.log(`Updated ${res.rowCount} rows.`);

        client.release();
    } catch (err) {
        console.error(err);
    } finally {
        pool.end();
    }
}

migrateStatus();
