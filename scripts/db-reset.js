import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from '../src/db/pool.js';
import { seed } from './seed.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function main() {
  const schema = await fs.readFile(path.join(root, 'db', '01_schema.sql'), 'utf8');
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    await client.query(schema);
    await seed(client);
    await client.query('COMMIT');
    console.log('OK: esquema y datos cargados.');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('ERROR al reiniciar la base:', error.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

await main();
