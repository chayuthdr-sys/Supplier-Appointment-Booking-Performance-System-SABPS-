import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function POST(request, { params }) {
    const { id } = await params;
    const client = await pool.connect();

    try {
        console.log(`[Lock Booking] Locking ID: ${id}`);

        await client.query('BEGIN');

        // Check if booking exists and update
        const query = `
            UPDATE bookings
            SET is_locked = TRUE
            WHERE id = $1
            RETURNING id, booking_ref, is_locked
        `;

        const res = await client.query(query, [id]);

        if (res.rows.length === 0) {
            await client.query('ROLLBACK');
            return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
        }

        await client.query('COMMIT');
        console.log('[Lock Booking] Success');

        return NextResponse.json(res.rows[0]);

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Lock Booking Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    } finally {
        client.release();
    }
}
