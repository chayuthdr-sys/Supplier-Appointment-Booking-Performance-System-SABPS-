const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    password: 'p@ssw0rd00',
    host: '172.26.10.199',
    port: 5432,
    database: 'sabps_test',
});

async function checkSuppliers() {
    const client = await pool.connect();
    try {
        const res = await client.query('SELECT * FROM suppliers');
        console.log('Suppliers count:', res.rows.length);
        console.log('Suppliers:', res.rows);
    } catch (err) {
        console.error('Error:', err);
    } finally {
        client.release();
        pool.end();
    }
}

checkSuppliers();
