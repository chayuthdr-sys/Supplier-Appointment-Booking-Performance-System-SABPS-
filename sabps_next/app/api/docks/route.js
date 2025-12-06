import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET() {
    const client = await pool.connect();
    try {
        const query = 'SELECT id, dock_name, max_capacity FROM docks WHERE is_active = TRUE ORDER BY id ASC';
        const result = await client.query(query);
        return NextResponse.json(result.rows);
    } catch (error) {
        console.error('Error fetching docks:', error);
        return NextResponse.json({ error: 'Failed to fetch docks' }, { status: 500 });
    } finally {
        client.release();
    }
}
