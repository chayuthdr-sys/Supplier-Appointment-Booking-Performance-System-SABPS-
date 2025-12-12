import { NextResponse } from 'next/server';
import pool from '@/lib/db';

// Helper: Get Current Date in Thailand (GMT+7) as YYYY-MM-DD string
const getThaiDateStr = () => {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
};

// Helper: Check 4 PM Rule (Thailand Time)
const isPastCutOff = (scheduledDateStr) => {
    // Scheduled Date is already YYYY-MM-DD (from DB or payload)
    // We need to found the cut-off time: 16:00 of the PREVIOUS day in Thai Time.

    // 1. Create a Date object for the scheduled date (at 00:00 UTC, which is fine for date math)
    const scheduledDate = new Date(scheduledDateStr);

    // 2. Calculate Previous Day
    const prevDay = new Date(scheduledDate);
    prevDay.setDate(prevDay.getDate() - 1);

    // 3. Get Current Time in Thailand
    const nowThaiStr = new Date().toLocaleString('en-US', { timeZone: 'Asia/Bangkok' });

    const todayThaiStr = getThaiDateStr();

    // Re-aligning to simple comparison:
    // We need to compare "Now in Thai Time" vs "16:00 of Day Before Scheduled Date in Thai Time"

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

export async function GET(request, { params }) {
    const { id } = await params;
    const client = await pool.connect();
    try {
        const query = `
            SELECT 
                b.*,
                d.dock_name,
                u.username as supplier_name,
                s.name as supplier_company_name,
                be.actual_in_time,
                be.actual_out_time,
                ex.incident_type,
                ex.incident_reason,
                (
                    SELECT json_agg(
                        json_build_object(
                            'id', bi.id,
                            'po_number', bi.po_number,
                            'part_number', bi.po_number,
                            'part_name', bi.product_name,
                            'planned_qty', bi.quantity,
                            'unit', bi.unit,
                            'actual_qty', bi.actual_qty,
                            'actual_remark', bi.actual_remark || bi.remark,
                            'status', bi.status
                        )
                    )
                    FROM booking_items bi
                    WHERE bi.booking_id = b.id
                ) as items
            FROM bookings b
            LEFT JOIN docks d ON b.dock_id = d.id
            LEFT JOIN users u ON b.supplier_id::uuid = u.id
            LEFT JOIN suppliers s ON b.supplier_id::uuid = s.id
            LEFT JOIN booking_events be ON b.id = be.booking_id
            LEFT JOIN exceptions ex ON b.id = ex.booking_id
            WHERE b.id = $1
        `;
        const res = await client.query(query, [id]);
        if (res.rows.length === 0) {
            return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
        }
        return NextResponse.json(res.rows[0]);
    } catch (error) {
        console.error('Error fetching booking details:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    } finally {
        client.release();
    }
}


export async function PUT(request, { params }) {
    const { id } = await params;
    const client = await pool.connect();

    try {
        const body = await request.json();
        let {
            truck_license_plate,
            truck_type,
            driver_phone,
            is_urgent,
            user_role,
            dock_id,
            expected_arrival_time,
            expected_unload_duration
        } = body;

        // Fallback: Check Headers for user_role if not in body
        if (!user_role) {
            user_role = request.headers.get('X-User-Role');
        }

        const normalizedRole = user_role ? String(user_role).toLowerCase() : '';
        const isAdmin = normalizedRole === 'admin';

        // Get existing booking for lock check
        const bookingRes = await client.query('SELECT * FROM bookings WHERE id = $1', [id]);
        if (bookingRes.rows.length === 0) {
            await client.query('ROLLBACK');
            return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
        }
        const booking = bookingRes.rows[0];

        // Check Locked Status (Bypass if Admin)
        if (booking.is_locked && !isAdmin) {
            await client.query('ROLLBACK');
            return NextResponse.json({ error: 'Available print document: Editing is disabled.' }, { status: 403 });
        }

        // Check 4 PM Rule (Bypass if Admin)
        if (!isAdmin) {
            const todayStr = getThaiDateStr();
            let scheduledDateStr = booking.scheduled_date;
            if (booking.scheduled_date instanceof Date) {
                scheduledDateStr = booking.scheduled_date.toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
            }

            if (todayStr >= scheduledDateStr) {
                await client.query('ROLLBACK');
                return NextResponse.json({ error: 'Cannot edit booking on or before the scheduled date.' }, { status: 403 });
            }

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
        if (driver_phone !== undefined) {
            updateFields.push(`driver_phone = $${valueCounter++}`);
            updateValues.push(driver_phone);
        }
        if (is_urgent !== undefined) {
            updateFields.push(`is_urgent = $${valueCounter++}`);
            updateValues.push(is_urgent);
        }

        // Admin only fields
        if (isAdmin) {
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

        // Handle Item Updates (if item_ids provided)
        if (body.item_ids !== undefined) {
            const itemIds = body.item_ids;
            await client.query(`UPDATE booking_items SET booking_id = NULL, status = 'DRAFT' WHERE booking_id = $1`, [id]);
            if (itemIds && itemIds.length > 0) {
                await client.query(`
                    UPDATE booking_items 
                    SET booking_id = $1, status = 'BOOKED' 
                    WHERE id = ANY($2::int[])
                `, [id, itemIds]);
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
        const { searchParams } = new URL(request.url);
        const queryRole = searchParams.get('user_role');
        const headerRole = request.headers.get('X-User-Role');

        let user_role = queryRole || headerRole;
        let body = {};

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

        await client.query('BEGIN');
        const bookingRes = await client.query('SELECT * FROM bookings WHERE id = $1', [id]);
        if (bookingRes.rows.length === 0) {
            await client.query('ROLLBACK');
            return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
        }
        const booking = bookingRes.rows[0];

        if (booking.is_locked && user_role !== 'admin') {
            await client.query('ROLLBACK');
            return NextResponse.json({ error: 'Available print document: Deletion is disabled.' }, { status: 403 });
        }

        if (user_role !== 'admin') {
            const todayStr = getThaiDateStr();
            let scheduledDateStr = booking.scheduled_date;
            if (booking.scheduled_date instanceof Date) {
                scheduledDateStr = booking.scheduled_date.toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
            }
            if (todayStr >= scheduledDateStr) {
                await client.query('ROLLBACK');
                return NextResponse.json({ error: 'Cannot cancel booking on or before the scheduled date.' }, { status: 403 });
            }
            if (isPastCutOff(scheduledDateStr)) {
                await client.query('ROLLBACK');
                return NextResponse.json({ error: 'Cannot cancel after 16:00 of the previous day.' }, { status: 403 });
            }
        }

        await client.query('UPDATE booking_items SET booking_id = NULL, status = \'DRAFT\' WHERE booking_id = $1', [id]);
        await client.query('DELETE FROM bookings WHERE id = $1', [id]);
        await client.query('COMMIT');
        return NextResponse.json({ success: true });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('[DELETE CRITICAL ERROR]:', error);
        return NextResponse.json({ error: error.message, stack: error.stack }, { status: 500 });
    } finally {
        client.release();
    }
}
// Cache Bust
