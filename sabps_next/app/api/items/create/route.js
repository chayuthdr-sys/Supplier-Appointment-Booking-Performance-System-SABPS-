import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function POST(request) {
    const client = await pool.connect();
    try {
        const body = await request.json();
        const { supplier_id, po_number, product_name, quantity, unit, pallet_qty, remark } = body;

        if (!supplier_id || !po_number || !product_name || !quantity) {
            return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
        }

        const query = `
      INSERT INTO booking_items (supplier_id, po_number, product_name, quantity, unit, pallet_qty, remark, status, booking_id)
      VALUES ($1, $2, $3, $4, $5, $6, $7, 'DRAFT', NULL)
      RETURNING id, created_at;
    `;

        const values = [supplier_id, po_number, product_name, quantity, unit, pallet_qty, remark];
        const result = await client.query(query, values);

        return NextResponse.json({ success: true, item: result.rows[0] });

    } catch (error) {
        console.error('Create Item Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    } finally {
        client.release();
    }
}
