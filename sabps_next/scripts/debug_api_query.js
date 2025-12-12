const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    password: 'p@ssw0rd00',
    host: '172.26.10.199',
    port: 5432,
    database: 'sabps_test',
});

async function debug() {
    let client;
    try {
        console.log("Connecting...");
        client = await pool.connect();
        console.log("Connected.");


        console.log("Searching for booking 'BK-05530201-172'...");
        const res = await client.query("SELECT id, supplier_id FROM bookings WHERE booking_ref = 'BK-05530201-172'");
        if (res.rows.length === 0) { console.log("Booking not found"); return; }

        const booking = res.rows[0];
        console.log("Found ID:", booking.id);
        console.log("Supplier ID:", booking.supplier_id);

        // Run the EXACT query from route.js
        const query = `
            SELECT 
                b.*,
                d.dock_name,
                u.username as supplier_name,
                s.name as supplier_company_name,
                be.actual_in_time,
                be.actual_out_time,
                ex.incident_type,
                ex.incident_reason,
                (
                    SELECT json_agg(
                        json_build_object(
                            'id', bi.id,
                            'po_number', bi.po_number,
                            'part_number', bi.part_number,
                            'part_name', bi.part_name,
                            'planned_qty', bi.planned_qty,
                            'unit', bi.unit,
                            'actual_qty', bi.actual_qty,
                            'actual_remark', bi.actual_remark,
                            'status', bi.status
                        )
                    )
                    FROM booking_items bi
                    WHERE bi.booking_id = b.id
                ) as items
            FROM bookings b
            LEFT JOIN docks d ON b.dock_id = d.id
            LEFT JOIN users u ON b.supplier_id::uuid = u.id
            LEFT JOIN suppliers s ON b.supplier_id::uuid = s.id
            LEFT JOIN booking_events be ON b.id = be.booking_id
            LEFT JOIN exceptions ex ON b.id = ex.booking_id
            WHERE b.id = $1
        `;
        console.log("Running Route SQL...");
        const apiRes = await client.query(query, [booking.id]);
        console.log("SQL Success!");
        console.log("ROW:", JSON.stringify(apiRes.rows[0], null, 2));

    } catch (e) {
        console.log("CAUGHT ERROR:", e.message);
    } finally {
        if (client) client.release();
        pool.end();
    }
}
debug();
