const { Pool } = require('pg');

const pool = new Pool({
    user: 'postgres',
    password: 'p@ssw0rd00',
    host: '172.26.10.199',
    port: 5432,
    database: 'sabps_test',
});

async function updateConstraint() {
    try {
        const client = await pool.connect();
        console.log('Updating constraint...');

        await client.query('BEGIN');

        // Drop old constraint
        await client.query(`ALTER TABLE exceptions DROP CONSTRAINT IF EXISTS exceptions_incident_type_check`);

        // Add new constraint with more values
        await client.query(`
            ALTER TABLE exceptions 
            ADD CONSTRAINT exceptions_incident_type_check 
            CHECK (incident_type IN (
                'LATE_ARRIVAL', 
                'EARLY_ARRIVAL',
                'SHORTAGE', 
                'LONG_UNLOADING', 
                'NO_BOOKING', 
                'WRONG_DOC',
                'DAMAGED',
                'SAFETY_VIOLATION',
                'OTHER'
            ))
        `);

        await client.query('COMMIT');
        console.log('Constraint updated successfully.');
        client.release();
    } catch (err) {
        await client.query('ROLLBACK');
        console.error(err);
    } finally {
        await pool.end();
    }
}

updateConstraint();
