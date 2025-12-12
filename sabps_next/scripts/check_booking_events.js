const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    password: 'p@ssw0rd00',
    host: '172.26.10.199',
    port: 5432,
    database: 'sabps_test',
});

async function checkSchema() {
    try {
        const client = await pool.connect();
        console.log('Checking booking_events table...');

        const res = await client.query(`
            SELECT column_name, data_type 
            FROM information_schema.columns 
            WHERE table_name = 'booking_events'
        `);

        if (res.rows.length === 0) {
            console.log('Table booking_events does NOT exist.');
        } else {
            console.log('Table booking_events exists. Columns:');
            res.rows.forEach(r => console.log(` - ${r.column_name} (${r.data_type})`));
        }

        client.release();
    } catch (err) {
        console.error('Error:', err);
    } finally {
        await pool.end();
    }
}

checkSchema();
