const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

const pool = new Pool({
    user: 'postgres',
    password: 'p@ssw0rd00',
    host: '172.26.10.199',
    port: 5432,
    database: 'sabps_test',
});

async function ensureAdmin() {
    const client = await pool.connect();
    try {
        const username = 'admin_test';
        const password = 'password123';
        const hashedPassword = await bcrypt.hash(password, 10);

        const res = await client.query("SELECT * FROM users WHERE username = $1", [username]);

        if (res.rows.length === 0) {
            console.log('Creating test admin user...');
            await client.query(`
                INSERT INTO users (username, password_hash, role)
                VALUES ($1, $2, 'admin')
            `, [username, hashedPassword]);
            console.log(`User '${username}' created.`);
        } else {
            console.log(`User '${username}' already exists. Updating password/role...`);
            await client.query(`
                UPDATE users 
                SET password_hash = $1, role = 'admin' 
                WHERE username = $2
            `, [hashedPassword, username]);
            console.log(`User '${username}' updated.`);
        }
    } catch (err) {
        console.error('Error:', err);
    } finally {
        client.release();
        await pool.end();
    }
}

ensureAdmin();
