import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET(request) {
    const { searchParams } = new URL(request.url);
    const year = searchParams.get('year') || new Date().getFullYear();
    const month = searchParams.get('month'); // Optional: 1-12

    const client = await pool.connect();
    try {
        console.log(`[Dashboard] Fetching OTIF stats for Year: ${year}, Month: ${month || 'All'}`);

        // SQL Strategy:
        // 1. Calculate 'In Full' status per booking (True if NO items are short).
        // 2. Main query joins Bookings with Events and the In-Full CTE.
        // 3. Aggregate by Supplier.

        let dateFilter = `EXTRACT(YEAR FROM b.scheduled_date) = $1`;
        const params = [year];

        if (month) {
            dateFilter += ` AND EXTRACT(MONTH FROM b.scheduled_date) = $2`;
            params.push(month);
        }

        const query = `
            WITH BookingItemStats AS (
                -- Determine if a booking was delivered "In Full"
                SELECT 
                    booking_id,
                    bool_and(
                        CASE 
                            WHEN actual_qty >= quantity THEN true 
                            ELSE false 
                        END
                    ) as is_in_full
                FROM booking_items
                GROUP BY booking_id
            )
            SELECT 
                s.id as supplier_id,
                COALESCE(u.username, s.name, 'Unknown Supplier') as supplier_name,
                COUNT(b.id) as total_bookings,
                
                -- On Time Calculation (arrival_status is NOT Late and NOT Wrong Date? Or just NOT Late?)
                -- Let's assume 'Late' is the penalty. 'Wrong Date' depends on policy, but usually counts as miss.
                -- For now, purely based on "Late" arrival_status.
                COUNT(CASE 
                    WHEN be.arrival_status IS NULL OR be.arrival_status NOT ILIKE '%Late%' 
                    THEN 1 
                END) as on_time_count,

                -- In Full Calculation
                COUNT(CASE 
                    WHEN bis.is_in_full = true 
                    THEN 1 
                END) as in_full_count,

                -- OTIF Calculation (Both On Time AND In Full)
                COUNT(CASE 
                    WHEN (be.arrival_status IS NULL OR be.arrival_status NOT ILIKE '%Late%') 
                         AND bis.is_in_full = true 
                    THEN 1 
                END) as otif_count

            FROM bookings b
            JOIN suppliers s ON b.supplier_id = s.id
            LEFT JOIN users u ON s.id::uuid = u.id -- Try to get username if linked
            LEFT JOIN booking_events be ON b.id = be.booking_id
            LEFT JOIN BookingItemStats bis ON b.id = bis.booking_id
            WHERE 
                b.status IN ('completed', 'arrived') -- Only count finished/arrived bookings
                AND ${dateFilter}
            GROUP BY s.id, u.username, s.name
            ORDER BY otif_count DESC, total_bookings DESC
        `;

        const result = await client.query(query, params);

        // Post-process to add percentages
        const stats = result.rows.map(row => {
            const total = parseInt(row.total_bookings);
            return {
                ...row,
                on_time_pct: total > 0 ? ((parseInt(row.on_time_count) / total) * 100).toFixed(1) : 0,
                in_full_pct: total > 0 ? ((parseInt(row.in_full_count) / total) * 100).toFixed(1) : 0,
                otif_pct: total > 0 ? ((parseInt(row.otif_count) / total) * 100).toFixed(1) : 0,
            };
        });

        // Sort by OTIF % (The API SQL sorted by count, but % is better for small volume vs large volume fairness?
        // Actually, for businesses, Volume + Reliability matters. 
        // Let's sort by OTIF % first, then Volume.
        stats.sort((a, b) => parseFloat(b.otif_pct) - parseFloat(a.otif_pct) || b.total_bookings - a.total_bookings);

        return NextResponse.json(stats);

    } catch (error) {
        console.error('Dashboard Error:', error);
        return NextResponse.json({ error: 'Failed to fetch dashboard data' }, { status: 500 });
    } finally {
        client.release();
    }
}
