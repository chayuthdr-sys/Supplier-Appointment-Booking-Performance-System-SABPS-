import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function DELETE(request, { params }) {
    const client = await pool.connect();
    try {
        const { id } = await params;
        await client.query('DELETE FROM suppliers WHERE id = $1', [id]);
        return NextResponse.json({ success: true });
    } catch (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    } finally {
        client.release();
    }
}

export async function PUT(request, { params }) {
    const client = await pool.connect();
    try {
        const { id } = await params;
        const { name, contact_email } = await request.json();

        await client.query(
            'UPDATE suppliers SET name = $1, contact_email = $2 WHERE id = $3',
            [name, contact_email, id]
        );
        return NextResponse.json({ success: true });
    } catch (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    } finally {
        client.release();
    }
}
