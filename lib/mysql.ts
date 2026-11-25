
import mysql, { type Pool } from 'mysql2/promise';

// Declare the global MySQL connection pool.
declare global {
  var mysqlPool: Pool | undefined;
}

// Reuse an existing pool or create a new one.
const pool =
  globalThis.mysqlPool ??
  mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'learnvault_db',
    port: Number(process.env.DB_PORT || 3306),
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
  });

// Store the pool for reuse.
globalThis.mysqlPool = pool;

// Export the connection pool.
export default pool;
