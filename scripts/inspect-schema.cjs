const { Client } = require('pg');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../.env.local') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const connectionString = process.env.DATABASE_URL;
console.log('Connecting to:', connectionString ? connectionString.replace(/:[^:@]+@/, ':***@') : 'NONE');

const client = new Client({ connectionString, ssl: { rejectUnauthorized: false } });

async function run() {
  try {
    await client.connect();
    console.log('Connected to PostgreSQL successfully!');

    // Also list all tables in public schema
    const allTablesRes = await client.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
      ORDER BY table_name;
    `);
    console.log('ALL TABLES IN public:', allTablesRes.rows.map(r => r.table_name));

    const tables = ['history_scout', 'staff_workloads', 'system_feedback', 'teachers'];
    for (const table of tables) {
      console.log('\n========================================');
      console.log('TABLE:', table);
      console.log('========================================');
      
      const colRes = await client.query(`
        SELECT column_name, data_type, is_nullable, column_default
        FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = $1
        ORDER BY ordinal_position;
      `, [table]);

      if (colRes.rows.length === 0) {
        console.log('--> TABLE DOES NOT EXIST IN public schema!');
      } else {
        console.table(colRes.rows);
      }

      const pkRes = await client.query(`
        SELECT kcu.column_name
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
          ON tc.constraint_name = kcu.constraint_name
          AND tc.table_schema = kcu.table_schema
        WHERE tc.constraint_type = 'PRIMARY KEY'
          AND tc.table_schema = 'public'
          AND tc.table_name = $1;
      `, [table]);

      console.log('PRIMARY KEY:', pkRes.rows.map(r => r.column_name).join(', ') || 'NONE');

      // Sample 1 row if exists
      try {
        const sampleRes = await client.query(`SELECT * FROM "${table}" LIMIT 1;`);
        console.log('SAMPLE ROW:', sampleRes.rows[0] || 'EMPTY TABLE');
      } catch (e) {
        console.log('Error sampling:', e.message);
      }
    }
  } catch (err) {
    console.error('Error connecting to DB:', err);
  } finally {
    await client.end();
  }
}
run();
