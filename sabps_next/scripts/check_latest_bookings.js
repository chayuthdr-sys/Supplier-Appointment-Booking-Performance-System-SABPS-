const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    password: 'p@ssw0rd00',
    host: '172.26.10.199',
    port: 5432,
    database: 'sabps_test',
});

async function checkLatestBookings() {
    const client = await pool.connect();
    try {
        console.log('--- Checking "bookings" Table Schema (Partial) ---');
        const schemaRes = await client.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'bookings' 
      AND column_name IN('driver_phone', 'is_locked', 'status');
`);
        console.table(schemaRes.rows);

        console.log('\n--- Latest 5 Updated Bookings ---');
        const res = await client.query(`
SELECT
id,
    booking_ref,
    driver_phone,
    is_locked,
    status,
    to_char(updated_at, 'YYYY-MM-DD HH24:MI:SS') as updated_at,
    to_char(created_at, 'YYYY-MM-DD HH24:MI:SS') as created_at
      FROM bookings 
      ORDER BY updated_at DESC NULLS LAST, created_at DESC 
      LIMIT 5;
`);
        console.table(res.rows);

    } catch (err) {
        console.error('Error querying database:', err);
    } finally {
        client.release();
        pool.end();
    }
}

checkLatestBookings();
