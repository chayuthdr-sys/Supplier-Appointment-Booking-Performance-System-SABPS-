// @ts-nocheck
import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function PUT(request, context) {
    const params = await context.params;
    const { item_id } = params;
    const id = item_id;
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
            user_role
        } = body;

        await client.query('BEGIN');

        // Check if item exists
        const itemRes = await client.query('SELECT * FROM booking_items WHERE id = $1', [id]);
        if (itemRes.rows.length === 0) {
            await client.query('ROLLBACK');
            return NextResponse.json({ error: 'Item not found' }, { status: 404 });
        }
        const item = itemRes.rows[0];

        // Permission Check
        // Supplier can only edit DRAFT items
        if (user_role !== 'admin' && item.status !== 'DRAFT') {
            await client.query('ROLLBACK');
            return NextResponse.json({ error: 'Suppliers can only edit DRAFT items.' }, { status: 403 });
        }

        // Update Item
        const query = `
            UPDATE booking_items 
            SET po_number = $1, 
                product_name = $2, 
                quantity = $3, 
                unit = $4, 
                pallet_qty = $5, 
                remark = $6,
                updated_at = NOW()
            WHERE id = $7
            RETURNING *
        `;
        const values = [po_number, product_name, quantity, unit, pallet_qty, remark, id];

        const result = await client.query(query, values);
        await client.query('COMMIT');

        return NextResponse.json({ success: true, item: result.rows[0] });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Update Item Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    } finally {
        client.release();
    }
}

export async function DELETE(request, context) {
    const params = await context.params;
    const { item_id } = params;
    const id = item_id;
    const client = await pool.connect();

    try {
        const { searchParams } = new URL(request.url);
        const user_role = searchParams.get('user_role');

        console.log(`[DELETE ITEM START] ID: ${id}`);
        console.log(`[DELETE ITEM DEBUG] Role: ${user_role}, URL: ${request.url}`);

        await client.query('BEGIN');

        // Check if item exists
        const itemRes = await client.query('SELECT * FROM booking_items WHERE id = $1', [id]);
        if (itemRes.rows.length === 0) {
            await client.query('ROLLBACK');
            return NextResponse.json({ error: 'Item not found' }, { status: 404 });
        }
        const item = itemRes.rows[0];

        // Permission Check
        if (user_role !== 'admin' && item.status !== 'DRAFT') {
            await client.query('ROLLBACK');
            return NextResponse.json({ error: 'Suppliers can only delete DRAFT items.' }, { status: 403 });
        }

        await client.query('DELETE FROM booking_items WHERE id = $1', [id]);
        await client.query('COMMIT');

        return NextResponse.json({ success: true });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Delete Item Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    } finally {
        client.release();
    }
}
