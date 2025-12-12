import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET(request) {
    const { searchParams } = new URL(request.url);
    const supplier_id = searchParams.get('supplier_id');
    const year = searchParams.get('year') || new Date().getFullYear();
    const month = searchParams.get('month'); // Optional

    if (!supplier_id) {
        return NextResponse.json({ error: 'Supplier ID is required' }, { status: 400 });
    }

    const client = await pool.connect();
    try {
        console.log(`[Dashboard Detail] Fetching Stats for Supplier: ${supplier_id}, Year: ${year}, Month: ${month || 'ALL'}`);

        // 1. Get Supplier Info
        const supplierRes = await client.query('SELECT name, id FROM suppliers WHERE id = $1', [supplier_id]);
        if (supplierRes.rows.length === 0) {
            return NextResponse.json({ error: 'Supplier not found' }, { status: 404 });
        }
        const supplier = supplierRes.rows[0];

        // 2. Trend & Stats Analysis (Group by Month)
        // We fetch ALL months for the year to support the Trend Chart context
        const trendQuery = `
            WITH BookingItemStats AS (
                SELECT 
                    booking_id,
                    bool_and(CASE WHEN actual_qty >= quantity THEN true ELSE false END) as is_in_full
                FROM booking_items
                GROUP BY booking_id
            )
            SELECT 
                EXTRACT(MONTH FROM b.scheduled_date) as month,
                COUNT(b.id) as total_bookings,
                COUNT(CASE 
                    WHEN be.arrival_status IS NULL OR be.arrival_status NOT ILIKE '%Late%' 
                    THEN 1 
                END) as on_time_count,
                 COUNT(CASE 
                    WHEN bis.is_in_full = true 
                    THEN 1 
                END) as in_full_count,
                COUNT(CASE 
                    WHEN (be.arrival_status IS NULL OR be.arrival_status NOT ILIKE '%Late%') 
                         AND bis.is_in_full = true 
                    THEN 1 
                END) as otif_count
            FROM bookings b
            LEFT JOIN booking_events be ON b.id = be.booking_id
            LEFT JOIN BookingItemStats bis ON b.id = bis.booking_id
            WHERE 
                b.supplier_id = $1
                AND EXTRACT(YEAR FROM b.scheduled_date) = $2
                AND b.status IN ('completed', 'arrived')
            GROUP BY month
            ORDER BY month ASC
        `;

        const trendRes = await client.query(trendQuery, [supplier_id, year]);

        // Fill in missing months for the Trend Chart
        const trend = Array.from({ length: 12 }, (_, i) => {
            const m = i + 1;
            const row = trendRes.rows.find(r => parseInt(r.month) === m);
            if (row) {
                const total = parseInt(row.total_bookings);
                return {
                    month: m,
                    total,
                    otif: total > 0 ? parseFloat(((parseInt(row.otif_count) / total) * 100).toFixed(1)) : 100,
                    on_time: total > 0 ? parseFloat(((parseInt(row.on_time_count) / total) * 100).toFixed(1)) : 0,
                    in_full: total > 0 ? parseFloat(((parseInt(row.in_full_count) / total) * 100).toFixed(1)) : 0,
                    otif_count: parseInt(row.otif_count),
                    on_time_count: parseInt(row.on_time_count),
                    in_full_count: parseInt(row.in_full_count)
                };
            }
            return { month: m, total: 0, otif: 100, on_time: 100, in_full: 100, otif_count: 0, on_time_count: 0, in_full_count: 0 };
        });

        // 3. Aggregate Stats (Depends on Month Filter)
        let total = 0, on_time_c = 0, in_full_c = 0, otif_c = 0;

        const rowsToAggregate = month
            ? trendRes.rows.filter(r => parseInt(r.month) === parseInt(month)) // Filter specifics
            : trendRes.rows; // All

        rowsToAggregate.forEach(r => {
            total += parseInt(r.total_bookings);
            on_time_c += parseInt(r.on_time_count);
            in_full_c += parseInt(r.in_full_count);
            otif_c += parseInt(r.otif_count);
        });

        const stats = {
            total_bookings: total,
            otif_pct: total > 0 ? ((otif_c / total) * 100).toFixed(1) : 100.0,
            on_time_pct: total > 0 ? ((on_time_c / total) * 100).toFixed(1) : 100.0,
            in_full_pct: total > 0 ? ((in_full_c / total) * 100).toFixed(1) : 100.0,
        };


        // 4. Failures List (Query specific to Month Filter)
        let failQuery = `
            WITH BookingItemStats AS (
                SELECT 
                    booking_id,
                    bool_and(CASE WHEN actual_qty >= quantity THEN true ELSE false END) as is_in_full,
                    string_agg(CASE WHEN actual_qty < quantity THEN product_name || ' (' || actual_qty || '/' || quantity || ')' ELSE null END, ', ') as short_items
                FROM booking_items
                GROUP BY booking_id
            )
            SELECT 
                b.id,
                b.booking_ref,
                b.scheduled_date,
                be.arrival_status,
                bis.is_in_full,
                bis.short_items
            FROM bookings b
            LEFT JOIN booking_events be ON b.id = be.booking_id
            LEFT JOIN BookingItemStats bis ON b.id = bis.booking_id
            WHERE 
                b.supplier_id = $1
                AND EXTRACT(YEAR FROM b.scheduled_date) = $2
                AND b.status IN ('completed', 'arrived')
                AND (
                    (be.arrival_status ILIKE '%Late%' OR be.arrival_status ILIKE '%Wrong%')
                    OR 
                    bis.is_in_full = false
                )
        `;

        const failParams = [supplier_id, year];
        if (month) {
            failQuery += ` AND EXTRACT(MONTH FROM b.scheduled_date) = $3`;
            failParams.push(month);
        }

        failQuery += ` ORDER BY b.scheduled_date DESC`;

        const failRes = await client.query(failQuery, failParams);

        const failures = failRes.rows.map(row => {
            const types = [];
            if (row.arrival_status && (row.arrival_status.includes('Late') || row.arrival_status.includes('Wrong'))) {
                types.push(row.arrival_status);
            }
            if (row.is_in_full === false) {
                types.push('Incomplete Qty');
            }
            return {
                ...row,
                failure_type: types.join(', ')
            };
        });

        return NextResponse.json({
            supplier,
            stats,
            trend, // Always returns 12 months for chart context
            failures
        });

    } catch (error) {
        console.error('Dashboard Detail Error:', error);
        return NextResponse.json({ error: 'Failed' }, { status: 500 });
    } finally {
        client.release();
    }
}
