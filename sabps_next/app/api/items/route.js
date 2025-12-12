import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET(request) {
    const { searchParams } = new URL(request.url);
    const supplier_id = searchParams.get('supplier_id');
    const status = searchParams.get('status');
    const booking_id = searchParams.get('booking_id');

    const client = await pool.connect();
    try {
        let query = 'SELECT booking_items.*, suppliers.name as supplier_name FROM booking_items LEFT JOIN suppliers ON booking_items.supplier_id = suppliers.id WHERE 1=1';
        const values = [];

        if (supplier_id) {
            values.push(supplier_id);
            query += ` AND booking_items.supplier_id = $${values.length}`;
        }

        if (status && status !== 'ALL') {
            values.push(status);
            query += ` AND booking_items.status = $${values.length}`;
        }

        if (booking_id) {
            values.push(booking_id);
            // If fetching for a booking, we might want items that are ATTACHED_TO_BOOKING or DRAFT (if we want to combine logic, but typically ATTACHED)
            // But if booking_id is passed, we probably just want items for that booking.
            query += ` AND booking_items.booking_id = $${values.length}`;
        }

        // If filtering by booking_id, we should usually ignore the 'status' param unless explicitly checking for status IN that booking.
        // But the previous code allows both.
        // Let's ensure that if booking_id is provided, we fetch items regardless of status (or perhaps specifically ATTACHED_TO_BOOKING).
        // Actually, existing code adds `AND status = ...` if status is passed.
        // If the frontend passes `status=DRAFT` AND `booking_id=123`, it might find nothing because attached items are not DRAFT.
        // We should handle this carefully.


        query += ' ORDER BY booking_items.created_at DESC';

        const result = await client.query(query, values);
        return NextResponse.json(result.rows);

    } catch (error) {
        console.error('Get Items Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    } finally {
        client.release();
    }
}

export async function POST(request) {
    const client = await pool.connect();
    try {
        const body = await request.json();
        const {
            po_number,
            product_name,
            quantity,
            unit,
            pallet_qty,
            remark,
            supplier_id
        } = body;

        console.log('Create Item Request Body:', body);

        // Validation
        if (!po_number || !product_name || !quantity || !supplier_id) {
            return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
        }

        await client.query('BEGIN');

        const query = `
            INSERT INTO booking_items (
                po_number, product_name, quantity, unit, pallet_qty, remark, supplier_id, status
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'DRAFT')
            RETURNING *
        `;
        const values = [po_number, product_name, quantity, unit, pallet_qty, remark, supplier_id];

        const result = await client.query(query, values);
        await client.query('COMMIT');

        return NextResponse.json(result.rows[0], { status: 201 });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Create Item Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    } finally {
        client.release();
    }
}
