import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET() {
    const client = await pool.connect();
    try {
        const query = 'SELECT truck_type, min_duration as min_duration_minutes, max_duration as max_duration_minutes FROM truck_standards ORDER BY truck_type ASC';
        const result = await client.query(query);
        return NextResponse.json(result.rows);
    } catch (error) {
        console.error('Error fetching truck standards:', error);
        return NextResponse.json({ error: 'Failed to fetch truck standards' }, { status: 500 });
    } finally {
        client.release();
    }
}
