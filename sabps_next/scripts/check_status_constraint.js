const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    password: 'p@ssw0rd00',
    host: '172.26.10.199',
    port: 5432,
    database: 'sabps_test',
});

async function checkStatusConstraint() {
    try {
        const client = await pool.connect();
        console.log('Checking constraint definition for bookings_status_check...');

        const res = await client.query(`
            SELECT pg_get_constraintdef(oid) AS constraint_def
            FROM pg_constraint
            WHERE conname = 'bookings_status_check'
        `);

        if (res.rows.length === 0) {
            console.log('Constraint not found.');
        } else {
            console.log('Constraint Definition:');
            console.log(res.rows[0].constraint_def);
        }

        client.release();
    } catch (err) {
        console.error('Error:', err);
    } finally {
        await pool.end();
    }
}

checkStatusConstraint();
