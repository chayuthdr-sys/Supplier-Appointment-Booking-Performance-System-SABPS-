import { NextResponse } from 'next/server';
import pool from '@/lib/db';

// Helper: Get Current Date in Thailand (GMT+7) as YYYY-MM-DD string
const getThaiDateStr = () => {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
};

// Helper: Check 4 PM Rule (Thailand Time)
const isPastCutOff = (scheduledDateStr) => {
    // Scheduled Date is already YYYY-MM-DD (from DB or payload)
    // We need to find the cut-off time: 16:00 of the PREVIOUS day in Thai Time.

    // 1. Create a Date object for the scheduled date (at 00:00 UTC, which is fine for date math)
    const scheduledDate = new Date(scheduledDateStr);

    // 2. Calculate Previous Day
    const prevDay = new Date(scheduledDate);
    prevDay.setDate(prevDay.getDate() - 1);

    // 3. Get Current Time in Thailand
    const nowThaiStr = new Date().toLocaleString('en-US', { timeZone: 'Asia/Bangkok' });
    const nowThai = new Date(nowThaiStr);

    // 4. Create Cut-Off Time: Previous Day at 16:00
    // We construct it relative to the scheduled date to be safe
    const cutOffDate = new Date(prevDay);
    cutOffDate.setHours(16, 0, 0, 0);

    // However, comparing Date objects created from different sources can be tricky due to timezones.
    // Let's use a simpler approach:
    // If Today (Thai) == Scheduled Date (Thai) -> BLOCK (Same Day)
    // If Today (Thai) == Previous Day (Thai) AND Hour (Thai) >= 16 -> BLOCK

    const todayThaiStr = getThaiDateStr();

    // Check if we are past the cut-off
    // This is a bit complex because "now" is dynamic.
    // Let's stick to the logic: 
    // If (Now > CutOff) return true.

    // Re-aligning to simple comparison:
    // We need to compare "Now in Thai Time" vs "16:00 of Day Before Scheduled Date in Thai Time"

    // Construct CutOff in Thai Time components
    // This is hard to do purely with Date objects without libraries like date-fns-tz.
    // But we can compare ISO strings if we are careful.

    // Alternative:
    // Get "Now" in Thailand
    // Get "Scheduled Date"
    // If Scheduled - Now < X hours... 

    // Let's go with the approved plan's logic but robust:
    // 1. Get Today's Date in Thai (YYYY-MM-DD)
    // 2. Get Current Hour in Thai

    const now = new Date();
    const thaiTime = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Bangkok' }));
    const currentHour = thaiTime.getHours();
    const currentDateStr = getThaiDateStr();

    // Calculate "Day Before Scheduled"
    const sDate = new Date(scheduledDateStr);
    const pDate = new Date(sDate);
    pDate.setDate(pDate.getDate() - 1);
    const prevDateStr = pDate.toISOString().split('T')[0]; // YYYY-MM-DD

    console.log(`[4PM Check] Scheduled: ${scheduledDateStr}, PrevDay: ${prevDateStr}, Today(Thai): ${currentDateStr}, Hour(Thai): ${currentHour}`);

    // If Today is AFTER Previous Day (i.e. Today is Scheduled Day or later) -> BLOCK
    if (currentDateStr > prevDateStr) return true;

    // If Today IS Previous Day AND Hour >= 16 -> BLOCK
    if (currentDateStr === prevDateStr && currentHour >= 16) return true;

    return false;
};

export async function PUT(request, { params }) {
    const { id } = await params;
    const client = await pool.connect();

    try {
        const body = await request.json();
        const {
            truck_license_plate,
            truck_type,
            is_urgent,
            user_role,
            dock_id,
            expected_arrival_time,
            expected_unload_duration
        } = body;

        console.log(`[PUT Booking] ID: ${id}, Role: ${user_role}, Body:`, body);

        await client.query('BEGIN');

        // Fetch booking
        const bookingRes = await client.query('SELECT * FROM bookings WHERE id = $1', [id]);
        if (bookingRes.rows.length === 0) {
            await client.query('ROLLBACK');
            return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
        }

        const booking = bookingRes.rows[0];

        // Check Locked Status
        if (booking.is_locked) {
            await client.query('ROLLBACK');
            return NextResponse.json({ error: 'Available print document: Editing is disabled.' }, { status: 403 });
        }

        // Check 4 PM Rule (Bypass if Admin)
        if (user_role !== 'admin') {
            const todayStr = getThaiDateStr();

            let scheduledDateStr = booking.scheduled_date;
            if (booking.scheduled_date instanceof Date) {
                // Convert DB Timestamp (UTC) to Thai Date String (YYYY-MM-DD)
                // This prevents the date from shifting back by 1 day due to timezone
                scheduledDateStr = booking.scheduled_date.toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
            }

            console.log(`[Validation] Role: ${user_role}, Scheduled: ${scheduledDateStr}, Today(Thai): ${todayStr}`);

            // Strict Same Day Block for Edit
            // If Today (Thai) >= Scheduled Date -> BLOCK
            if (todayStr >= scheduledDateStr) {
                await client.query('ROLLBACK');
                return NextResponse.json({ error: 'Cannot edit booking on or before the scheduled date.' }, { status: 403 });
            }

            // 4 PM Rule
            if (isPastCutOff(scheduledDateStr)) {
                await client.query('ROLLBACK');
                return NextResponse.json({ error: 'Cannot edit after 16:00 of the previous day.' }, { status: 403 });
            }
        }

        // Build dynamic update query
        let updateFields = [];
        let updateValues = [];
        let valueCounter = 1;

        if (truck_license_plate !== undefined) {
            updateFields.push(`truck_license_plate = $${valueCounter++}`);
            updateValues.push(truck_license_plate);
        }
        if (truck_type !== undefined) {
            updateFields.push(`truck_type = $${valueCounter++}`);
            updateValues.push(truck_type);
        }
        if (is_urgent !== undefined) {
            updateFields.push(`is_urgent = $${valueCounter++}`);
            updateValues.push(is_urgent);
        }

        // Admin only fields
        if (user_role === 'admin') {
            if (dock_id !== undefined) {
                updateFields.push(`dock_id = $${valueCounter++}`);
                updateValues.push(dock_id);
            }
            if (expected_arrival_time !== undefined) {
                updateFields.push(`expected_arrival_time = $${valueCounter++}`);
                updateValues.push(expected_arrival_time);
            }
            if (expected_unload_duration !== undefined) {
                updateFields.push(`expected_unload_duration = $${valueCounter++}::interval`);
                updateValues.push(`${expected_unload_duration} minutes`);
            }
        }

        if (updateFields.length > 0) {
            updateFields.push(`updated_at = NOW()`);
            updateValues.push(id);
            const result = await client.query(
                `UPDATE bookings SET ${updateFields.join(', ')} WHERE id = $${valueCounter} RETURNING *`,
                updateValues
            );
            await client.query('COMMIT');
            return NextResponse.json({ success: true, booking: result.rows[0] });
        } else {
            await client.query('COMMIT');
            return NextResponse.json({ success: true, booking: booking });
        }

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Update Booking Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    } finally {
        client.release();
    }
}

export async function DELETE(request, { params }) {
    const { id } = await params;
    const client = await pool.connect();

    try {
        console.log(`[DELETE START] ID: ${id}`);

        // Priority: Query Param > Header > Body
        const { searchParams } = new URL(request.url);
        const queryRole = searchParams.get('user_role');
        const headerRole = request.headers.get('X-User-Role');

        let user_role = queryRole || headerRole;
        let body = {};

        // Only try to parse body if we still don't have a role
        if (!user_role) {
            try {
                const text = await request.text();
                if (text) {
                    body = JSON.parse(text);
                    if (!user_role) user_role = body.user_role;
                }
            } catch (e) {
                console.log('[DELETE] Body parse failed (non-fatal):', e.message);
            }
        }

        console.log(`[DELETE DEBUG] ID: ${id}`);
        console.log(`[DELETE DEBUG] QueryRole: ${queryRole}, HeaderRole: ${headerRole}, FinalRole: ${user_role}`);

        await client.query('BEGIN');

        // Get Booking
        const bookingRes = await client.query('SELECT * FROM bookings WHERE id = $1', [id]);
        if (bookingRes.rows.length === 0) {
            await client.query('ROLLBACK');
            console.log('[DELETE ERROR] Booking not found');
            return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
        }
        const booking = bookingRes.rows[0];
        console.log(`[DELETE DEBUG] Found Booking: ${booking.booking_ref}`);

        // Check Locked Status
        if (booking.is_locked) {
            await client.query('ROLLBACK');
            return NextResponse.json({ error: 'Available print document: Deletion is disabled.' }, { status: 403 });
        }

        // Check 4 PM Rule (Bypass if Admin)
        if (user_role !== 'admin') {
            console.log('[DELETE CHECK] Not Admin, checking constraints...');
            const todayStr = getThaiDateStr();

            let scheduledDateStr = booking.scheduled_date;
            if (booking.scheduled_date instanceof Date) {
                scheduledDateStr = booking.scheduled_date.toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
            }

            // Strict Same Day Block for Cancel
            if (todayStr >= scheduledDateStr) {
                await client.query('ROLLBACK');
                console.log('[DELETE BLOCK] Same day cancellation attempted');
                return NextResponse.json({ error: 'Cannot cancel booking on or before the scheduled date.' }, { status: 403 });
            }

            if (isPastCutOff(scheduledDateStr)) {
                await client.query('ROLLBACK');
                console.log('[DELETE BLOCK] Past cut-off time');
                return NextResponse.json({ error: 'Cannot cancel after 16:00 of the previous day.' }, { status: 403 });
            }
        } else {
            console.log('[DELETE CHECK] Admin role detected. Bypassing constraints.');
        }

        // Delete Booking Items association (set back to DRAFT)
        console.log('[DELETE ACTION] Unlinking items...');
        await client.query('UPDATE booking_items SET booking_id = NULL, status = \'DRAFT\' WHERE booking_id = $1', [id]);

        // Delete Booking
        console.log('[DELETE ACTION] Deleting booking record...');
        await client.query('DELETE FROM bookings WHERE id = $1', [id]);

        await client.query('COMMIT');
        console.log('[DELETE SUCCESS] Booking deleted.');
        return NextResponse.json({ success: true });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('[DELETE CRITICAL ERROR]:', error);
        return NextResponse.json({ error: error.message, stack: error.stack }, { status: 500 });
    } finally {
        client.release();
    }
}
