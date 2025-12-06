import { Pool } from 'pg';

const pool = new Pool({
  user: 'postgres',
  password: 'p@ssw0rd00',
  host: '172.26.10.199',
  port: 5432,
  database: 'sabps_test',
});

export default pool;
