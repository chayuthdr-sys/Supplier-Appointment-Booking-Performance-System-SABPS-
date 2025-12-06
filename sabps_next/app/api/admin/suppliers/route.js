import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET() {
    const client = await pool.connect();
    try {
        const result = await client.query('SELECT * FROM suppliers ORDER BY name ASC');
        return NextResponse.json(result.rows);
    } catch (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    } finally {
        client.release();
    }
}

export async function POST(request) {
    const client = await pool.connect();
    try {
        const { name, contact_email } = await request.json();

        if (!name || !contact_email) {
            return NextResponse.json({ error: 'Name and Email are required' }, { status: 400 });
        }

        const result = await client.query(
            'INSERT INTO suppliers (name, contact_email) VALUES ($1, $2) RETURNING *',
            [name, contact_email]
        );

        return NextResponse.json(result.rows[0]);
    } catch (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    } finally {
        client.release();
    }
}
