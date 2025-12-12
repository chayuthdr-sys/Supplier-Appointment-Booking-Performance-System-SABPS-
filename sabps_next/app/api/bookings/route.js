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
                b.id, 
                b.booking_ref, 
                b.dock_id, 
                b.expected_arrival_time, 
                b.expected_unload_duration, 
                b.supplier_id, 
                s.name as supplier_name,
                b.truck_type,
                b.status,
                b.scheduled_date,
                b.truck_license_plate,
                b.driver_phone,
                b.is_urgent,
                b.is_locked,
                COALESCE(
                    json_agg(
                        json_build_object(
                            'id', bi.id,
                            'product_name', bi.product_name
                        )
                    ) FILTER (WHERE bi.id IS NOT NULL), 
                    '[]'
                ) as items
            FROM bookings b
            LEFT JOIN booking_items bi ON b.id = bi.booking_id
            LEFT JOIN suppliers s ON b.supplier_id = s.id
            WHERE b.scheduled_date = $1 
            AND b.status != 'cancelled'
            GROUP BY b.id, s.name
            ORDER BY b.expected_arrival_time ASC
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
