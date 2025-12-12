import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET(request) {
    const { searchParams } = new URL(request.url);
    const supplier_id = searchParams.get('supplier_id');
    const year = searchParams.get('year');
    const month = searchParams.get('month');

    if (!supplier_id) {
        return NextResponse.json({ error: 'Supplier ID is required' }, { status: 400 });
    }

    const client = await pool.connect();
    try {
        console.log(`[Dashboard] Fetching Failures for Supplier: ${supplier_id}`);

        let dateFilter = `EXTRACT(YEAR FROM b.scheduled_date) = $2`;
        const params = [supplier_id, year];

        if (month) {
            dateFilter += ` AND EXTRACT(MONTH FROM b.scheduled_date) = $3`;
            params.push(month);
        }

        const query = `
            WITH BookingItemStats AS (
                SELECT 
                    booking_id,
                    bool_and(CASE WHEN actual_qty >= quantity THEN true ELSE false END) as is_in_full,
                    string_agg(CASE WHEN actual_qty < quantity THEN product_name || ' (' || actual_qty || '/' || quantity || ')' ELSE null END, ', ') as short_items
                FROM booking_items
                GROUP BY booking_id
            )
            SELECT 
                b.id,
                b.booking_ref,
                b.scheduled_date,
                b.expected_arrival_time,
                be.actual_in_time,
                be.arrival_status, -- Late, Wrong Date
                bis.is_in_full,
                bis.short_items
            FROM bookings b
            LEFT JOIN booking_events be ON b.id = be.booking_id
            LEFT JOIN BookingItemStats bis ON b.id = bis.booking_id
            WHERE 
                b.supplier_id = $1
                AND b.status IN ('completed', 'arrived')
                AND ${dateFilter}
                AND (
                    (be.arrival_status ILIKE '%Late%' OR be.arrival_status ILIKE '%Wrong%') -- Time Failure
                    OR 
                    bis.is_in_full = false -- Qty Failure
                )
            ORDER BY b.scheduled_date DESC
        `;

        const result = await client.query(query, params);

        // Format for frontend
        const failures = result.rows.map(row => {
            const types = [];
            if (row.arrival_status && (row.arrival_status.includes('Late') || row.arrival_status.includes('Wrong'))) {
                types.push(row.arrival_status);
            }
            if (row.is_in_full === false) {
                types.push('Incomplete Qty');
            }
            return {
                ...row,
                failure_type: types.join(', ')
            };
        });

        return NextResponse.json(failures);

    } catch (error) {
        console.error('Dashboard Failure Fetch Error:', error);
        return NextResponse.json({ error: 'Failed' }, { status: 500 });
    } finally {
        client.release();
    }
}
