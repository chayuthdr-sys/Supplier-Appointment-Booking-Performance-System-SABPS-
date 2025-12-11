import { NextResponse } from 'next/server';
import pool from '@/lib/db';
import bcrypt from 'bcryptjs';

export async function DELETE(request, context) {
    const client = await pool.connect();
    try {
        const params = await context.params;
        const { id } = params;
        await client.query('DELETE FROM users WHERE id = $1', [id]);
        return NextResponse.json({ success: true });
    } catch (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    } finally {
        client.release();
    }
}

export async function PUT(request, context) {
    let client;
    try {
        client = await pool.connect();
        const params = await context.params;
        const { id } = params;
        const { password, role, supplier_id, username } = await request.json();

        // Build dynamic query
        let query = 'UPDATE users SET role = $1, supplier_id = $2';
        let values = [role, supplier_id || null];
        let idx = 3;

        if (password) {
            const password_hash = await bcrypt.hash(password, 10);
            query += `, password_hash = $${idx}`;
            values.push(password_hash);
            idx++;
        }

        if (username) {
            query += `, username = $${idx}`;
            values.push(username);
            idx++;
        }

        query += ` WHERE id = $${idx}`;
        values.push(id);

        await client.query(query, values);
        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Update Error:', error);
        return NextResponse.json({ error: error.message, stack: error.stack }, { status: 500 });
    } finally {
        if (client) client.release();
    }
}
