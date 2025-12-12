const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

// Config from lib/db.js
const pool = new Pool({
    user: 'postgres',
    password: 'p@ssw0rd00',
    host: '172.26.10.199',
    port: 5432,
    database: 'sabps_test',
});

async function resetPassword() {
    console.log("Connecting to DB...");
    const client = await pool.connect();
    try {
        console.log("Connected.");
        const username = 'admin';
        const newPassword = 'admin123';

        console.log("Hashing password...");
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(newPassword, salt);

        console.log(`Resetting password for user: ${username} to '${newPassword}'`);

        const res = await client.query(
            'UPDATE users SET password_hash = $1 WHERE username = $2 RETURNING id, username, role',
            [hashedPassword, username]
        );

        if (res.rowCount === 0) {
            console.log("User 'admin' not found. Checking for any admin role user...");
            const res2 = await client.query(
                'UPDATE users SET password_hash = $1 WHERE role = $2 RETURNING id, username, role',
                [hashedPassword, 'admin']
            );
            if (res2.rowCount > 0) {
                console.log("Updated password for admin users:", res2.rows);
            } else {
                console.log("No admin users found!");
            }
        } else {
            console.log("Password updated successfully for:", res.rows[0]);
        }

    } catch (error) {
        console.error('Error:', error);
    } finally {
        client.release();
        pool.end();
    }
}

resetPassword();
