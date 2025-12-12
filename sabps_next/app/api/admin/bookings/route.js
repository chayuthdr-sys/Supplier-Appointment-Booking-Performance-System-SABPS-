import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET(request) {
    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const dock = searchParams.get('dock');
    const status = searchParams.get('status');
    const search = searchParams.get('search');

    const client = await pool.connect();
    try {
        let query = `
            SELECT 
                b.id, 
                b.booking_ref, 
                b.dock_id, 
                d.dock_name,
                b.expected_arrival_time, 
                b.supplier_id, 
                COALESCE(u.username, s.name, 'Unknown') as supplier_name,
                b.truck_type,
                b.status,
                b.scheduled_date,
                b.is_locked,
                b.truck_license_plate,
                b.driver_phone,
                COUNT(bi.id) as item_count,
                be.actual_in_time,
                be.actual_out_time,
                be.arrival_status,
                be.arrival_remark,
                ex.incident_type
            FROM bookings b
            LEFT JOIN docks d ON b.dock_id = d.id
            LEFT JOIN users u ON b.supplier_id::uuid = u.id
            LEFT JOIN suppliers s ON b.supplier_id::uuid = s.id
            LEFT JOIN booking_items bi ON b.id = bi.booking_id
            LEFT JOIN booking_events be ON b.id = be.booking_id
            LEFT JOIN exceptions ex ON b.id = ex.booking_id
            WHERE 1=1
        `;

        const params = [];
        let paramIndex = 1;

        if (startDate) {
            query += ` AND b.scheduled_date >= $${paramIndex++}`;
            params.push(startDate);
        }
        if (endDate) {
            query += ` AND b.scheduled_date <= $${paramIndex++}`;
            params.push(endDate);
        }
        if (status && status !== 'all') {
            query += ` AND b.status = $${paramIndex++}`;
            params.push(status);
        }
        if (dock && dock !== 'all') {
            query += ` AND b.dock_id = $${paramIndex++}`;
            params.push(dock);
        }
        if (search) {
            query += ` AND (b.booking_ref ILIKE $${paramIndex} OR u.username ILIKE $${paramIndex} OR s.name ILIKE $${paramIndex})`;
            params.push(`%${search}%`);
            paramIndex++;
        }

        query += ` GROUP BY b.id, d.dock_name, u.username, s.name, be.actual_in_time, be.actual_out_time, be.arrival_status, be.arrival_remark, ex.incident_type`;
        query += ` ORDER BY b.scheduled_date DESC, b.expected_arrival_time ASC`;

        console.log("--- Admin Booking Query ---");
        console.log(query);
        console.log("Params:", params);

        const result = await client.query(query, params);
        console.log("Rows returned:", result.rowCount);

        return NextResponse.json(result.rows);
    } catch (error) {
        console.error('Error fetching admin bookings:', error);
        return NextResponse.json({ error: 'Failed to fetch bookings' }, { status: 500 });
    } finally {
        client.release();
    }
}
