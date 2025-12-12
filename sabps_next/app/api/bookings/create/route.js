import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function POST(request) {
    const client = await pool.connect();

    try {
        const body = await request.json();
        console.log('[Create Booking] Body:', JSON.stringify(body));

        const {
            supplier_id,
            scheduled_date,
            expected_arrival_time,
            item_ids, // Array of booking_item UUIDs
            truck_license_plate,
            truck_type,
            driver_phone, // New Field
            is_urgent,
            expected_unload_duration,
            dock_id,
            user_role // Passed from frontend
        } = body;

        // Basic Validation
        // Admins can create empty bookings (no items)
        const isItemRequired = user_role !== 'admin';
        if (!supplier_id || !scheduled_date || !expected_arrival_time || !dock_id || !driver_phone || (isItemRequired && (!item_ids || item_ids.length === 0))) {
            console.error('[Create Booking] Missing fields');
            return NextResponse.json({ error: 'Missing required fields (including driver phone)' }, { status: 400 });
        }

        // 4 PM Rule Validation
        // If NOT urgent AND NOT admin, check cut-off
        if (!is_urgent && user_role !== 'admin') {
            // Helper: Get Current Date in Thailand (GMT+7) as YYYY-MM-DD string
            const getThaiDateStr = () => {
                return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
            };

            const todayStr = getThaiDateStr();

            // 1. Same Day Booking Check
            // scheduled_date is YYYY-MM-DD string from payload
            if (scheduled_date <= todayStr) {
                console.error('[Create Booking] Same day blocked');
                return NextResponse.json({ error: 'Booking must be made at least 1 day in advance. Same-day booking is not allowed.' }, { status: 403 });
            }

            // 2. 4 PM Cut-off Check (Previous Day 16:00)
            const now = new Date();
            const thaiTime = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Bangkok' }));
            const currentHour = thaiTime.getHours();

            // Calculate "Day Before Scheduled"
            // scheduled_date is YYYY-MM-DD string. 
            // We need to be careful not to convert to UTC and shift back.
            // Create a Date object at Noon to avoid timezone shifts when manipulating
            const sDate = new Date(scheduled_date + 'T12:00:00');
            const pDate = new Date(sDate);
            pDate.setDate(pDate.getDate() - 1);
            const prevDateStr = pDate.toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });

            // If Today IS Previous Day AND Hour >= 16 -> BLOCK
            if (todayStr === prevDateStr && currentHour >= 16) {
                console.error('[Create Booking] 4PM blocked');
                return NextResponse.json({ error: 'Booking blocked by 4 PM Rule. Use Urgent Booking if needed.' }, { status: 403 });
            }
        }

        await client.query('BEGIN');

        // Validate Duration against Truck Standards
        const standardRes = await client.query('SELECT min_duration, max_duration FROM truck_standards WHERE truck_type = $1', [truck_type]);

        if (standardRes.rows.length > 0) {
            const { min_duration, max_duration } = standardRes.rows[0];
            const min_duration_minutes = min_duration;
            const max_duration_minutes = max_duration;

            // Simple parsing: assumes format "X minutes" or "X hour" or just number
            let minutes = 0;
            const durationStr = (expected_unload_duration || '60 minutes').toString().toLowerCase();

            if (durationStr.includes('hour')) {
                minutes = parseFloat(durationStr) * 60;
            } else {
                minutes = parseFloat(durationStr);
            }

            if (isNaN(minutes) || minutes < min_duration_minutes || minutes > max_duration_minutes) {
                await client.query('ROLLBACK');
                return NextResponse.json({ error: `Duration ${minutes} mins is invalid for ${truck_type}. Allowed: ${min_duration_minutes}-${max_duration_minutes} mins.` }, { status: 400 });
            }
        }

        // 1. Generate Booking Ref (Simple logic: BK-Timestamp-Random)
        // In production, use a sequence or more robust logic
        const bookingRef = `BK-${Date.now().toString().slice(-8)}-${Math.floor(Math.random() * 1000)}`;

        console.log('[Create Booking] Inserting Booking:', bookingRef);

        // 2. Insert Booking
        // expected_unload_duration is hardcoded to '1 hour' for now, or calculate based on items
        const insertBookingQuery = `
      INSERT INTO bookings (
        booking_ref, 
        supplier_id, 
        scheduled_date, 
        expected_arrival_time, 
        expected_unload_duration,
        truck_license_plate,
        truck_type,
        driver_phone,
        is_urgent,
        status,
        dock_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'booked', $10)
      RETURNING id;
    `;

        const bookingValues = [
            bookingRef,
            supplier_id,
            scheduled_date,
            expected_arrival_time,
            expected_unload_duration || '1 hour', // Default duration if not provided
            truck_license_plate,
            truck_type,
            driver_phone,
            is_urgent || false,
            dock_id
        ];

        const bookingResult = await client.query(insertBookingQuery, bookingValues);
        const bookingId = bookingResult.rows[0].id;

        console.log('[Create Booking] Created Booking ID:', bookingId);

        // 3. Update Booking Items (Attach to Booking)
        // STRICTLY update from pool, do not create new
        const updateItemsQuery = `
      UPDATE booking_items 
      SET booking_id = $1, status = 'ATTACHED_TO_BOOKING'
      WHERE id = ANY($2::int[]) 
      AND status = 'DRAFT'
      AND supplier_id = $3
      RETURNING id;
    `;

        console.log('[Create Booking] Updating Items:', item_ids);

        const updateResult = await client.query(updateItemsQuery, [bookingId, item_ids, supplier_id]);

        if (updateResult.rowCount !== item_ids.length) {
            throw new Error(`Failed to attach all items. Requested: ${item_ids.length}, Updated: ${updateResult.rowCount}. Some items might not be in DRAFT status or belong to another supplier.`);
        }

        await client.query('COMMIT');

        console.log('[Create Booking] Success');

        return NextResponse.json({
            success: true,
            booking_id: bookingId,
            booking_ref: bookingRef,
            attached_items: updateResult.rowCount
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Booking Transaction Failed:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    } finally {
        client.release();
    }
}
