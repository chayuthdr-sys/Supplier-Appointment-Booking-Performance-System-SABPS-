const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    password: 'p@ssw0rd00',
    host: '172.26.10.199',
    port: 5432,
    database: 'sabps_test',
});

async function debug() {
    const client = await pool.connect();
    try {
        console.log("Columns in booking_items:");
        const res = await client.query(`
            SELECT column_name, data_type 
            FROM information_schema.columns 
            WHERE table_name = 'booking_items'
        `);
        res.rows.forEach(r => console.log(`${r.column_name} (${r.data_type})`));
    } catch (e) {
        console.error(e);
    } finally {
        client.release();
        pool.end();
    }
}
debug();
