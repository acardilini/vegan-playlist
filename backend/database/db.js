const { Pool } = require('pg');
require('dotenv').config();
const { poolConfig } = require('./poolConfig');

const pool = new Pool(poolConfig(process.env));

// Test connection
pool.on('connect', () => {
  console.log('Connected to PostgreSQL database');
});

pool.on('error', (err) => {
  console.error('Database connection error:', err);
});

module.exports = pool;
