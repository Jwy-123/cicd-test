const express = require('express');
const mysql = require('mysql2/promise');

const app = express();
const port = Number(process.env.BACKEND_PORT || 3000);
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  connectionLimit: 5,
});

app.get('/health', async (_request, response) => {
  try {
    await pool.query('SELECT 1');
    response.json({ status: 'ok', database: 'connected' });
  } catch (error) {
    response.status(503).json({ status: 'error', database: 'disconnected' });
  }
});

app.get('/api/message', (_request, response) => {
  response.json({ message: 'CI/CD test deployment is running.' });
});

app.listen(port, '0.0.0.0', () => console.log(`Backend listening on ${port}`));
