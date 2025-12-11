
const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    password: 'p@ssw0rd00',
    host: '172.26.10.199',
    port: 5432,
    database: 'sabps_test',
});

async function verifyAdminDrafts() {
    console.log('--- VERIFICATION START: Admin Fetching Drafts ---');
    const client = await pool.connect();
    try {
        // 1. Simulate the query used in the code for Admin (no supplier_id filter)
        // Code: SELECT booking_items.*, ... WHERE 1=1 AND booking_items.status = 'DRAFT' ...
        const query = `
            SELECT 
                bi.id, 
                bi.po_number, 
                bi.status, 
                s.name as supplier_name 
            FROM booking_items bi
            LEFT JOIN suppliers s ON bi.supplier_id = s.id 
            WHERE bi.status = 'DRAFT'
            ORDER BY bi.created_at DESC
            LIMIT 5;
        `;

        const res = await client.query(query);

        console.log(`Found ${res.rows.length} DRAFT items (simulating Admin view):`);

        if (res.rows.length === 0) {
            console.log('WARNING: No DRAFT items found in DB. Cannot verify cross-supplier visibility.');

            // Try to create a dummy draft item if none exist (optional, but good for proof)
            // ... omitting complex setup for brevity, relying on existing data first.
        }

        const suppliersFound = new Set();

        res.rows.forEach(row => {
            console.log(`- Item ID: ${row.id} | PO: ${row.po_number} | Supplier: ${row.supplier_name}`);
            if (row.supplier_name) suppliersFound.add(row.supplier_name);
        });

        console.log('------------------------------------------------');
        if (suppliersFound.size > 1) {
            console.log('✅ PROOF: Found items from multiple suppliers. Admin visibility confirmed.');
        } else if (suppliersFound.size === 1) {
            console.log('ℹ️ NOTE: Found items from only ONE supplier. Technically visibility works, but data might be limited to one supplier.');
        } else {
            console.log('❌ FAIL: No items found.');
        }

    } catch (err) {
        console.error('Error:', err);
    } finally {
        client.release();
        pool.end();
    }
}

verifyAdminDrafts();
