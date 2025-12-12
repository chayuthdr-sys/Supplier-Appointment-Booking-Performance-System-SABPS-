const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    password: 'p@ssw0rd00',
    host: '172.26.10.199',
    port: 5432,
    database: 'sabps_test',
});

async function debugSave() {
    try {
        const client = await pool.connect();

        const bookingRef = 'BK-05530201-172';
        console.log(`Looking up booking: ${bookingRef}`);

        const res = await client.query("SELECT * FROM bookings WHERE booking_ref = $1", [bookingRef]);
        if (res.rows.length === 0) {
            console.log('Booking not found!');
            return;
        }

        const booking = res.rows[0];
        console.log(`Found Booking ID: ${booking.id}`);
        console.log(`Current Status: ${booking.status}`);

        // Fetch Items
        const itemsRes = await client.query("SELECT * FROM booking_items WHERE booking_id = $1", [booking.id]);
        const items = itemsRes.rows;
        console.log(`Found ${items.length} items`);

        // Simulate Payload
        const payload = {
            actual_in_time: '2025-12-12T09:18:00.000Z',
            actual_out_time: '2025-12-12T09:19:00.000Z',
            items: items.map(i => ({
                id: i.id,
                actual_qty: 100, // Simulated actual
                actual_remark: 'Debug Test'
            })),
            exception_data: {
                incident_type: 'LATE_ARRIVAL', // Changed from 'Late Arrival'
                incident_reason: 'Testing debug'
            },
            recorded_by: null
        };

        console.log('Simulating Save Logic (Direct DB Operations equivalent to API)...');

        await client.query('BEGIN');

        try {
            // 1. Events
            const eventQuery = `
                INSERT INTO booking_events (booking_id, actual_in_time, actual_out_time, recorded_by)
                VALUES ($1, $2, $3, $4)
                ON CONFLICT (booking_id) 
                DO UPDATE SET 
                    actual_in_time = EXCLUDED.actual_in_time,
                    actual_out_time = EXCLUDED.actual_out_time,
                    recorded_by = EXCLUDED.recorded_by;
            `;
            await client.query(eventQuery, [booking.id, payload.actual_in_time, payload.actual_out_time, payload.recorded_by]);
            console.log('Step 1: Events Upserted');

            // 2. Items
            for (const item of payload.items) {
                await client.query(`
                    UPDATE booking_items 
                    SET 
                        actual_qty = $1, 
                        actual_remark = $2,
                        status = 'RECEIVED'
                    WHERE id = $3
                `, [item.actual_qty, item.actual_remark, item.id]);
            }
            console.log('Step 2: Items Updated');

            // 3. Status
            // THIS IS WHERE WE EXPECT FAIL IF CONSTRAINT WRONG
            await client.query(`UPDATE bookings SET status = 'completed' WHERE id = $1`, [booking.id]);
            console.log('Step 3: Booking Status Updated to completed');

            // 4. Exceptions
            if (payload.exception_data) {
                const exceptionQuery = `
                    INSERT INTO exceptions (booking_id, incident_type, incident_reason, status, created_at)
                    VALUES ($1, $2, $3, 'PENDING', NOW())
                 `;
                await client.query(exceptionQuery, [booking.id, payload.exception_data.incident_type, payload.exception_data.incident_reason]);
                console.log('Step 4: Exception Created');
            }

            await client.query('COMMIT'); // Commit if successful in simulation (or ROLLBACK to keep clean?)
            // Let's ROLLBACK to not mess up user data
            // await client.query('ROLLBACK');
            console.log('SUCCESS: Simulation completed without error.');

            // Clean up simulation
            await client.query('ROLLBACK'); // Always rollback simulation

        } catch (dbErr) {
            await client.query('ROLLBACK');
            console.error('FAILURE: DB Error during simulation:');
            console.error(dbErr);
        }

        client.release();
    } catch (err) {
        console.error('Script Error:', err);
    } finally {
        await pool.end();
    }
}

debugSave();
