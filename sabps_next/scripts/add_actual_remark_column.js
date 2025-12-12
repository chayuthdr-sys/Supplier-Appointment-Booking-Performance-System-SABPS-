const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    password: 'p@ssw0rd00',
    host: '172.26.10.199',
    port: 5432,
    database: 'sabps_test',
});

async function migrate() {
    try {
        const client = await pool.connect();
        console.log('Checking for actual_remark column...');

        // Check if column exists
        const checkRes = await client.query(`
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_name='booking_items' AND column_name='actual_remark'
        `);

        if (checkRes.rows.length === 0) {
            console.log('Column actual_remark missing. Adding it...');
            await client.query(`ALTER TABLE booking_items ADD COLUMN actual_remark TEXT;`);
            console.log('Column added successfully.');
        } else {
            console.log('Column actual_remark already exists.');
        }

        client.release();
    } catch (err) {
        console.error('Migration Error:', err);
    } finally {
        await pool.end();
    }
}

migrate();
