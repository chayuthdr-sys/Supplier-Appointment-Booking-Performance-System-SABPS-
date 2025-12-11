const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    password: 'p@ssw0rd00',
    host: '172.26.10.199',
    port: 5432,
    database: 'sabps_test',
});

async function checkBookingItems() {
    const client = await pool.connect();
    try {
        const ref = 'BK-44767463-172';
        console.log('Searching for booking:', ref);

        const bookingRes = await client.query('SELECT * FROM bookings WHERE booking_ref = $1', [ref]);
        if (bookingRes.rows.length === 0) {
            console.log('Booking not found');
            return;
        }

        const booking = bookingRes.rows[0];
        console.log('Booking found:', booking.id, booking.booking_ref);

        const itemsResUUID = await client.query('SELECT * FROM booking_items WHERE booking_id = $1', [booking.id]);
        console.log('Items items found:', itemsResUUID.rows.length);

        if (itemsResUUID.rows.length === 0) {
            console.log('Inserting dummy items...');
            const dummyItem = {
                booking_id: booking.id,
                po_number: 'PO-TEST-123',
                product_name: 'Test Product A',
                quantity: 100,
                unit: 'PCS',
                supplier_id: booking.supplier_id,
                status: 'ATTACHED_TO_BOOKING'
            };

            await client.query(`
                INSERT INTO booking_items (booking_id, po_number, product_name, quantity, unit, supplier_id, status)
                VALUES ($1, $2, $3, $4, $5, $6, $7)
            `, [dummyItem.booking_id, dummyItem.po_number, dummyItem.product_name, dummyItem.quantity, dummyItem.unit, dummyItem.supplier_id, dummyItem.status]);

            console.log('Dummy item inserted.');
        } else {
            console.log(itemsResUUID.rows);
        }

    } catch (err) {
        console.error(err);
    } finally {
        client.release();
    }
}

checkBookingItems();
