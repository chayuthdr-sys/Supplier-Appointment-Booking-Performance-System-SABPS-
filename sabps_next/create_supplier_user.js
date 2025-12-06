const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

const pool = new Pool({
    user: 'postgres',
    password: 'p@ssw0rd00',
    host: '172.26.10.199',
    port: 5432,
    database: 'sabps_test',
});

async function createSupplierUser() {
    const client = await pool.connect();
    try {
        const username = 'supplier1';
        const password = 'supplier123';
        const supplierId = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'; // Thai Pack Co., Ltd.

        const salt = await bcrypt.genSalt(10);
        const hash = await bcrypt.hash(password, salt);

        // Check if user exists
        const check = await client.query('SELECT id FROM users WHERE username = $1', [username]);
        if (check.rows.length > 0) {
            console.log('User supplier1 already exists. Updating...');
            await client.query('UPDATE users SET password_hash = $1, supplier_id = $2 WHERE username = $3', [hash, supplierId, username]);
        } else {
            console.log('Creating user supplier1...');
            await client.query('INSERT INTO users (username, password_hash, role, supplier_id) VALUES ($1, $2, $3, $4)', [username, hash, 'supplier', supplierId]);
        }

        console.log('User supplier1 created/updated successfully.');
    } catch (err) {
        console.error('Error:', err);
    } finally {
        client.release();
        pool.end();
    }
}

createSupplierUser();
