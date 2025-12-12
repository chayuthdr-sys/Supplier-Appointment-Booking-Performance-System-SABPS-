const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    password: 'p@ssw0rd00',
    host: '172.26.10.199',
    port: 5432,
    database: 'sabps_test',
});

async function fix() {
    const client = await pool.connect();
    try {
        const bookingRef = 'BK-12879503-833';
        console.log(`Fixing exception for ${bookingRef}...`);

        const res = await client.query("SELECT id FROM bookings WHERE booking_ref = $1", [bookingRef]);
        if (res.rows.length === 0) { console.log('Booking not found'); return; }

        const bookingId = res.rows[0].id;

        await client.query(`
        INSERT INTO exceptions (id, booking_id, incident_type, incident_reason, status)
        VALUES (uuid_generate_v4(), $1, 'EARLY_ARRIVAL', 'Manually fixed via support request (Fixed Scan Logic)', 'PENDING')
        ON CONFLICT DO NOTHING 
    `, [bookingId]);

        console.log('Success! Exception inserted.');

    } catch (err) {
        console.error(err);
    } finally {
        client.release();
        pool.end();
    }
}

fix();
