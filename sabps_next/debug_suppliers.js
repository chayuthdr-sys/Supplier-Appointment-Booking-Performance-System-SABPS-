const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    password: 'p@ssw0rd00',
    host: '172.26.10.199',
    port: 5432,
    database: 'sabps_test',
});

async function checkIds() {
    try {
        const client = await pool.connect();

        console.log("--- Supplier IDs in Bookings ---");
        const resBook = await client.query('SELECT DISTINCT supplier_id, LENGTH(supplier_id::text) as len FROM bookings');
        console.table(resBook.rows);

        console.log("--- IDs in Users (Role=Supplier) ---");
        const resUser = await client.query("SELECT id, username, LENGTH(id::text) as len FROM users WHERE role='supplier'");
        console.table(resUser.rows);

        console.log("--- Exact Match Test ---");
        if (resBook.rows.length > 0 && resUser.rows.length > 0) {
            const bId = resBook.rows[0].supplier_id;
            // Trim just in case
            const resMatch = await client.query("SELECT * FROM users WHERE id::text = $1", [bId.trim()]);
            console.log(`Matching '${bId}' in users: ${resMatch.rowCount} found.`);
        }

        client.release();
    } catch (err) {
        console.error(err);
    } finally {
        pool.end();
    }
}

checkIds();
