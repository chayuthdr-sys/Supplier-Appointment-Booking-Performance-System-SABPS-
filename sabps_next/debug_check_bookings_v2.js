const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    password: 'p@ssw0rd00',
    host: '172.26.10.199',
    port: 5432,
    database: 'sabps_test',
});

async function checkBookings() {
    console.log('--- Checking Bookings and Suppliers ---');
    try {
        const client = await pool.connect();

        const targetDate = '2025-12-13';
        console.log(`Checking bookings for date: ${targetDate}`);

        const query = `
            SELECT 
                b.id, 
                b.booking_ref, 
                b.scheduled_date, 
                b.supplier_id,
                s.name as supplier_name,
                b.status
            FROM bookings b
            LEFT JOIN suppliers s ON b.supplier_id = s.id
            WHERE b.scheduled_date::text LIKE $1
        `;

        // Using LIKE to match date string if partial match needed, but standard date compare is better usually.
        // Let's use exact match first, falling back to LIKE
        const res = await client.query(query, [targetDate]);
        console.log(`Found ${res.rowCount} bookings.`);
        if (res.rowCount > 0) {
            console.table(res.rows);
        } else {
            console.log('No bookings found for this date. Checking distribution...');
            const anyBooking = await client.query("SELECT scheduled_date, COUNT(*) FROM bookings GROUP BY scheduled_date ORDER BY scheduled_date");
            console.table(anyBooking.rows);
        }

        client.release();
    } catch (err) {
        console.error('Error:', err);
    } finally {
        await pool.end();
    }
}

checkBookings();
