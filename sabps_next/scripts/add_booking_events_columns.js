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
        console.log('Adding arrival_status and arrival_remark to booking_events...');

        await client.query(`
      ALTER TABLE booking_events 
      ADD COLUMN IF NOT EXISTS arrival_status VARCHAR(50),
      ADD COLUMN IF NOT EXISTS arrival_remark TEXT;
    `);

        console.log('Schema updated successfully.');
    } catch (err) {
        console.error(err);
    } finally {
        client.release();
        pool.end();
    }
}

run();
