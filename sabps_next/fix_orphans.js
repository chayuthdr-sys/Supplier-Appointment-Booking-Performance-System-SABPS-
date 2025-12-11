const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    password: 'p@ssw0rd00',
    host: '172.26.10.199',
    port: 5432,
    database: 'sabps_test',
});

async function fixData() {
    try {
        const client = await pool.connect();

        // 1. Get a valid supplier ID
        const resUser = await client.query("SELECT id FROM users WHERE role='supplier' LIMIT 1");
        if (resUser.rows.length === 0) {
            console.log("No supplier user found!");
            return;
        }
        const validId = resUser.rows[0].id;
        console.log("Valid Supplier ID:", validId);

        // 2. Find orphaned bookings
        // (Bookings where supplier_id not in users)
        const orphanedQuery = `
            UPDATE bookings 
            SET supplier_id = $1
            WHERE supplier_id NOT IN (SELECT id FROM users)
            RETURNING id;
        `;
        const resUpdate = await client.query(orphanedQuery, [validId]);
        console.log(`Updated ${resUpdate.rowCount} orphaned bookings to link to user ${validId}`);

        client.release();
    } catch (err) {
        console.error(err);
    } finally {
        pool.end();
    }
}

fixData();
