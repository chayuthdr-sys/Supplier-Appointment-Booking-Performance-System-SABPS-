import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function POST(request, { params }) {
    const { id } = await params;
    const client = await pool.connect();

    try {
        const body = await request.json();
        const {
            actual_in_time,
            actual_out_time,
            items, // Array of { id, actual_qty, actual_remark }
            exception_data, // { incident_type, incident_reason }
            arrival_status, // New: 'Late', 'Early', 'Wrong Date'
            arrival_remark, // New: 'Traffic', etc.
            recorded_by // User ID
        } = body;

        console.log(`[Actuals] Saving for Booking ${id}`, body);

        await client.query('BEGIN');

        // 1. Upsert Booking Events (Actual Times & Status)
        // using ON CONFLICT to update if exists
        const eventQuery = `
            INSERT INTO booking_events (booking_id, actual_in_time, actual_out_time, recorded_by, arrival_status, arrival_remark)
            VALUES ($1, $2, $3, $4, $5, $6)
            ON CONFLICT (booking_id) 
            DO UPDATE SET 
                actual_in_time = EXCLUDED.actual_in_time,
                actual_out_time = EXCLUDED.actual_out_time,
                recorded_by = EXCLUDED.recorded_by,
                arrival_status = EXCLUDED.arrival_status,
                arrival_remark = EXCLUDED.arrival_remark;
        `;
        await client.query(eventQuery, [id, actual_in_time, actual_out_time, recorded_by, arrival_status, arrival_remark]);

        // 2. Update Items
        if (items && items.length > 0) {
            for (const item of items) {
                await client.query(`
                    UPDATE booking_items 
                    SET 
                        actual_qty = $1, 
                        actual_remark = $2,
                        status = 'RECEIVED'
                    WHERE id = $3
                `, [item.actual_qty, item.actual_remark, item.id]);
            }
        }

        // 3. Update Booking Status
        // If Out Time is set -> 'completed'
        // If only In Time is set -> 'arrived'
        let newStatus = 'arrived';
        if (actual_out_time) {
            newStatus = 'completed';
        }

        await client.query(`UPDATE bookings SET status = $1 WHERE id = $2`, [newStatus, id]);

        // 4. Create Exception (if provided)
        if (exception_data && exception_data.incident_type) {
            const exceptionQuery = `
                INSERT INTO exceptions (booking_id, incident_type, incident_reason, status, created_at)
                VALUES ($1, $2, $3, 'PENDING', NOW())
             `;
            await client.query(exceptionQuery, [id, exception_data.incident_type, exception_data.incident_reason]);
        }

        await client.query('COMMIT');

        return NextResponse.json({ success: true });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Save Actuals Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    } finally {
        client.release();
    }
}
