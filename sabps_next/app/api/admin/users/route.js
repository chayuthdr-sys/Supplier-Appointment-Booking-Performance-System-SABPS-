import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import bcrypt from 'bcryptjs';

export async function GET() {
    const client = await pool.connect();
    try {
        // Join with suppliers to get supplier name
        const query = `
      SELECT u.id, u.username, u.role, u.supplier_id, s.name as supplier_name, u.created_at
      FROM users u
      LEFT JOIN suppliers s ON u.supplier_id = s.id
      ORDER BY u.created_at DESC
    `;
        const result = await client.query(query);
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
        const { username, password, role, supplier_id } = await request.json();

        if (!username || !password || !role) {
            return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
        }

        const password_hash = await bcrypt.hash(password, 10);

        const result = await client.query(
            'INSERT INTO users (username, password_hash, role, supplier_id) VALUES ($1, $2, $3, $4) RETURNING id, username, role',
            [username, password_hash, role, supplier_id || null]
        );

        return NextResponse.json(result.rows[0]);
    } catch (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    } finally {
        client.release();
    }
}
