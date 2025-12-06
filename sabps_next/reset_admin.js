const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

const pool = new Pool({
    user: 'postgres',
    password: 'p@ssw0rd00',
    host: '172.26.10.199',
    port: 5432,
    database: 'sabps_test',
});

async function resetAdmin() {
    const client = await pool.connect();
    try {
        const password = 'admin123';
        const hash = await bcrypt.hash(password, 10);
        const username = 'admin';
        const role = 'admin';

        // Check if user exists
        const res = await client.query('SELECT * FROM users WHERE username = $1', [username]);

        if (res.rows.length > 0) {
            // Update
            await client.query('UPDATE users SET password_hash = $1, role = $2 WHERE username = $3', [hash, role, username]);
            console.log(`Updated user ${username} with new password and role.`);
        } else {
            // Create
            await client.query('INSERT INTO users (username, password_hash, role) VALUES ($1, $2, $3)', [username, hash, role]);
            console.log(`Created user ${username} with password and role.`);
        }
    } catch (err) {
        console.error('Error:', err);
    } finally {
        client.release();
        pool.end();
    }
}

resetAdmin();
