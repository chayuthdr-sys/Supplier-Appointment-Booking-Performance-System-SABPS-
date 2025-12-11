const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    password: 'p@ssw0rd00',
    host: '172.26.10.199',
    port: 5432,
    database: 'sabps_test',
});


async function migrate() {
    const client = await pool.connect();
    try {
        console.log('Migrating database...');

        // Add is_locked to bookings
        await client.query(`
      ALTER TABLE bookings 
      ADD COLUMN IF NOT EXISTS is_locked BOOLEAN DEFAULT FALSE;
    `);
        console.log('Added is_locked to bookings.');

        // Add actual_remark to booking_items
        await client.query(`
      ALTER TABLE booking_items 
      ADD COLUMN IF NOT EXISTS actual_remark TEXT;
    `);
        console.log('Added actual_remark to booking_items.');

        console.log('Migration complete.');
    } catch (err) {
        console.error('Migration failed:', err);
    } finally {
        client.release();
        process.exit();
    }
}

migrate();
