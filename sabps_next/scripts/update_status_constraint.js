const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    password: 'p@ssw0rd00',
    host: '172.26.10.199',
    port: 5432,
    database: 'sabps_test',
});

async function updateStatusConstraint() {
    const client = await pool.connect();
    try {
        console.log("Dropping old constraint...");
        await client.query("ALTER TABLE bookings DROP CONSTRAINT bookings_status_check");

        console.log("Adding new constraint with 'arrived'...");
        await client.query(`
            ALTER TABLE bookings 
            ADD CONSTRAINT bookings_status_check 
            CHECK (status IN ('booked', 'arrived', 'checked_in', 'loading', 'completed', 'cancelled'))
        `);

        console.log("Constraint updated successfully.");

    } catch (err) {
        console.error('Error:', err);
    } finally {
        client.release();
        await pool.end();
    }
}

updateStatusConstraint();
