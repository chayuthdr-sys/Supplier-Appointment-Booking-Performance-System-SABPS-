const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

const pool = new Pool({
    user: 'postgres',
    password: 'p@ssw0rd00',
    host: '172.26.10.199',
    port: 5432,
    database: 'sabps_test',
});

async function seedUsers() {
    const client = await pool.connect();
    try {
        console.log('Seeding users...');

        // 1. Create Admin User
        const adminPass = await bcrypt.hash('admin123', 10);
        await client.query(`
      INSERT INTO users (username, password_hash, role)
      VALUES ('admin', $1, 'admin')
      ON CONFLICT (username) DO NOTHING;
    `, [adminPass]);
        console.log('Admin user created (admin/admin123)');

        // 2. Create Supplier User (Linked to existing supplier)
        // First, get the supplier ID we used in testing
        const supplierRes = await client.query("SELECT id FROM suppliers WHERE name = 'Supplier A' LIMIT 1");
        let supplierId;

        if (supplierRes.rows.length > 0) {
            supplierId = supplierRes.rows[0].id;
        } else {
            // Create if not exists (or use the hardcoded one from previous steps if it exists)
            // The hardcoded one was 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'
            // Let's check if that ID exists
            const check = await client.query("SELECT id FROM suppliers WHERE id = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'");
            if (check.rows.length > 0) {
                supplierId = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';
            } else {
                // Insert it
                await client.query(`
           INSERT INTO suppliers (id, name, contact_email)
           VALUES ('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11', 'Supplier A', 'supplier@test.com')
         `);
                supplierId = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';
            }
        }

        const supplierPass = await bcrypt.hash('supplier123', 10);
        await client.query(`
      INSERT INTO users (username, password_hash, role, supplier_id)
      VALUES ('supplier', $1, 'supplier', $2)
      ON CONFLICT (username) DO NOTHING;
    `, [supplierPass, supplierId]);
        console.log(`Supplier user created (supplier/supplier123) linked to ${supplierId}`);

    } catch (error) {
        console.error('Seeding failed:', error);
    } finally {
        client.release();
        pool.end();
    }
}

seedUsers();
