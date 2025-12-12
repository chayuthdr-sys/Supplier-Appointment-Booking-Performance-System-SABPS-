const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    password: 'p@ssw0rd00',
    host: '172.26.10.199',
    port: 5432,
    database: 'sabps_test',
});

async function checkDocks() {
    try {
        const client = await pool.connect();
        const res = await client.query('SELECT * FROM docks LIMIT 1');
        console.log('Dock Sample:', res.rows[0]);
        client.release();
    } catch (err) {
        console.error(err);
    } finally {
        pool.end();
    }
}

checkDocks();
