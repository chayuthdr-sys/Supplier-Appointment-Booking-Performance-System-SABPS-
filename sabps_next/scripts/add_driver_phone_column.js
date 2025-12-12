const { Pool } = require('pg');
require('dotenv').config();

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
        console.log('Adding driver_phone column to bookings table...');
        await client.query(`
      ALTER TABLE bookings 
      ADD COLUMN IF NOT EXISTS driver_phone VARCHAR(50);
    `);
        console.log('Successfully added driver_phone column.');
    } catch (err) {
        console.error('Migration failed:', err);
    } finally {
        client.release();
        await pool.end();
    }
}

migrate();
