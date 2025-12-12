const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    password: 'p@ssw0rd00',
    host: '172.26.10.199',
    port: 5432,
    database: 'sabps_test',
});

async function getValues() {
    try {
        const client = await pool.connect();
        // Parse the check constraint definition
        const res = await client.query(`
            SELECT pg_get_constraintdef(oid) AS def
            FROM pg_constraint
            WHERE conname = 'exceptions_incident_type_check'
        `);

        if (res.rows.length > 0) {
            const def = res.rows[0].def;
            console.log('Definition:', def);
            // Regex to extract values
            const matches = def.match(/'([^']+)'::character varying/g);
            if (matches) {
                console.log('Values:', matches.map(m => m.replace(/'|::character varying/g, '')));
            }
        }
        client.release();
    } catch (err) {
        console.error(err);
    } finally {
        await pool.end();
    }
}

getValues();
