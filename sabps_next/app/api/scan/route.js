import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function POST(request) {
    const client = await pool.connect();
    try {
        const { code } = await request.json(); // code = booking_id

        console.log('[Scan] Received Code:', code);

        if (!code) {
            return NextResponse.json({ error: 'Code is required' }, { status: 400 });
        }

        // Fetch Booking with Supplier Name
        // Fetch Booking with Supplier Name by ID or Ref
        const query = `
            SELECT 
                b.*, 
                s.name as supplier_name, 
                d.dock_name,
                be.actual_in_time, 
                be.actual_out_time,
                be.arrival_status,
                be.arrival_remark
            FROM bookings b
            JOIN suppliers s ON b.supplier_id = s.id
            LEFT JOIN docks d ON b.dock_id = d.id
            LEFT JOIN booking_events be ON b.id = be.booking_id
            WHERE b.booking_ref = $1 OR b.id::text = $1
        `;

        const res = await client.query(query, [code]);

        if (res.rows.length === 0) {
            return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
        }

        const booking = res.rows[0];

        // Ensure date is formatted properly
        const scheduledDate = new Date(booking.scheduled_date).toISOString().split('T')[0];

        // Fetch Booking Items
        const itemsRes = await client.query(`
            SELECT * FROM booking_items WHERE booking_id = $1 ORDER BY product_name
        `, [booking.id]);


        // Calculate Status (Time Check)
        // Convert generic date to Thai time comparison
        const now = new Date();
        const nowThai = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Bangkok' }));

        // Construct Scheduled Time Object for today (assuming scanning happens on the day)
        // Note: Logic assumes scan matches scheduled date. If scan is next day, it's definitely late/wrong.

        // Check Date
        const todayStr = nowThai.toISOString().split('T')[0];
        // booking.scheduled_date is timestamp, ensure we compare dates correctly
        const bookingDateStr = new Date(booking.scheduled_date).toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });

        let status = 'On Time';
        let statusColor = 'green';
        let message = 'Queue is correct and on time.';

        if (todayStr !== bookingDateStr) {
            status = 'Wrong Date';
            statusColor = 'red';
            message = `Booking is for ${bookingDateStr}, but today is ${todayStr}.`;
        } else {
            // Check Time
            const [h, m] = booking.expected_arrival_time.split(':').map(Number);
            const scheduledTime = new Date(nowThai);
            scheduledTime.setHours(h, m, 0, 0);

            // Allowed Windows:
            // Early: Arrive up to 30 mins before? (Prompt says "Correct or Not")
            // Late: Arrive > 15 mins after?
            // Let's rely on standard logic: -30 mins to +30 mins is "OK"

            const diffMs = nowThai - scheduledTime;
            const diffMins = Math.floor(diffMs / 60000);

            if (diffMins < -30) {
                status = 'Too Early';
                statusColor = 'yellow';
                message = `Came early by ${Math.abs(diffMins)} minutes.`;
            } else if (diffMins > 30) {
                status = 'Late';
                statusColor = 'red'; // Changed to Red for late
                message = `Late by ${diffMins} minutes.`;
            }
        }

        return NextResponse.json({
            booking,
            items: itemsRes.rows,
            analysis: {
                status,
                color: statusColor,
                message,
                currentTime: nowThai.toLocaleTimeString('en-GB'),
            }
        });

    } catch (error) {
        console.error('Scan Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    } finally {
        client.release();
    }
}
