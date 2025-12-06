import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET(request) {
    const { searchParams } = new URL(request.url);
    const date = searchParams.get('date');

    if (!date) {
        return NextResponse.json({ error: 'Date parameter is required' }, { status: 400 });
    }

    const client = await pool.connect();
    try {
        const query = `
            SELECT 
                id, 
                booking_ref, 
                dock_id, 
                expected_arrival_time, 
                expected_unload_duration, 
                supplier_id, 
                truck_type,
                status,
                scheduled_date,
                truck_license_plate,
                is_urgent
            FROM bookings 
            WHERE scheduled_date = $1 
            AND status != 'cancelled'
            ORDER BY expected_arrival_time ASC
        `;
        const result = await client.query(query, [date]);
        return NextResponse.json(result.rows);
    } catch (error) {
        console.error('Error fetching bookings:', error);
        return NextResponse.json({ error: 'Failed to fetch bookings' }, { status: 500 });
    } finally {
        client.release();
    }
}
