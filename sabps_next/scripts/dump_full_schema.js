const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    password: 'p@ssw0rd00',
    host: '172.26.10.199',
    port: 5432,
    database: 'sabps_test',
});

const tables = [
    'suppliers',
    'users',
    'docks',
    'bookings',
    'booking_items',
    'booking_events',
    'exceptions'
];

async function dumpSchema() {
    const client = await pool.connect();
    try {
        for (const table of tables) {
            console.log(`\n### ${table}`);
            const res = await client.query(`
        SELECT 
            column_name, 
            data_type, 
            is_nullable, 
            column_default 
        FROM information_schema.columns 
        WHERE table_name = $1 
        ORDER BY ordinal_position
      `, [table]);

            res.rows.forEach(col => {
                let def = col.column_default ? ` DEFAULT ${col.column_default}` : '';
                console.log(`${col.column_name} ${col.data_type}${def}`);
            });
        }
    } catch (err) {
        console.error(err);
    } finally {
        client.release();
        pool.end();
    }
}

dumpSchema();
