const path = require('path');

try {
  if (typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(path.join(__dirname, '..', '.env'));
  }
} catch (error) {
  void error;
}

const express = require('express');
const cors = require('cors');
const { auth } = require('./middleware/auth');

const app = express();

app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'erp-system-backend', time: new Date().toISOString() });
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/dashboard', auth, require('./routes/dashboard'));
app.use('/api/products', auth, require('./routes/products'));
app.use('/api/categories', auth, require('./routes/categories'));
app.use('/api/warehouses', auth, require('./routes/warehouses'));
app.use('/api/customers', auth, require('./routes/customers'));
app.use('/api/suppliers', auth, require('./routes/suppliers'));
app.use('/api/sales', auth, require('./routes/sales'));
app.use('/api/purchases', auth, require('./routes/purchases'));
app.use('/api/employees', auth, require('./routes/employees'));
app.use('/api/departments', auth, require('./routes/departments'));
app.use('/api/attendance', auth, require('./routes/attendance'));
app.use('/api/payroll', auth, require('./routes/payroll'));
app.use('/api/tasks', auth, require('./routes/tasks'));
app.use('/api/projects', auth, require('./routes/projects'));
app.use('/api/students', auth, require('./routes/students'));
app.use('/api/teachers', auth, require('./routes/teachers'));
app.use('/api/classes', auth, require('./routes/classes'));
app.use('/api/grades', auth, require('./routes/grades'));
app.use('/api/fees', auth, require('./routes/fees'));
app.use('/api/expenses', auth, require('./routes/expenses'));
app.use('/api/revenues', auth, require('./routes/revenues'));
app.use('/api/settings', auth, require('./routes/settings'));
app.use('/api/reports', auth, require('./routes/reports'));

app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
});

app.use((error, req, res, next) => {
  void next;
  if (error && error.statusCode) {
    return res.status(error.statusCode).json({ error: error.message });
  }
  if (error && error.code === 'P2002') {
    const target = error.meta && error.meta.target ? ` (${error.meta.target})` : '';
    return res.status(409).json({ error: `A record with the same unique value already exists${target}` });
  }
  if (error && error.code === 'P2025') {
    return res.status(404).json({ error: 'Record not found' });
  }
  if (error && error.code === 'P2003') {
    return res.status(400).json({ error: 'Related record does not exist or is still in use' });
  }
  if (error && error.name === 'PrismaClientValidationError') {
    return res.status(400).json({ error: 'Invalid data sent to the database' });
  }
  console.error(error);
  return res.status(500).json({ error: 'Internal server error' });
});

const port = Number(process.env.PORT) || 4000;

if (require.main === module) {
  app.listen(port, () => {
    console.log(`ERP backend running on http://localhost:${port}`);
    console.log(`Health check: http://localhost:${port}/api/health`);
  });
}

module.exports = app;
