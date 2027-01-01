const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../prisma');
const { auth, requireRole } = require('../middleware/auth');

const router = express.Router();

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: String(user.role).toLowerCase(),
    isActive: user.isActive,
    createdAt: user.createdAt
  };
}

function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: String(user.role).toLowerCase() },
    process.env.JWT_SECRET || 'dev-secret-change-me',
    { expiresIn: '7d' }
  );
}

router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password } = req.body || {};
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Missing required fields: name, email, password' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }
    const existing = await prisma.user.findUnique({ where: { email: String(email).toLowerCase() } });
    if (existing) return res.status(409).json({ error: 'Email is already registered' });
    const hashed = await bcrypt.hash(String(password), 10);
    const user = await prisma.user.create({
      data: { name, email: String(email).toLowerCase(), password: hashed, role: 'EMPLOYEE' }
    });
    return res.status(201).json({ token: signToken(user), user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Missing required fields: email, password' });
    }
    const user = await prisma.user.findUnique({ where: { email: String(email).toLowerCase() } });
    if (!user) return res.status(401).json({ error: 'Invalid email or password' });
    if (!user.isActive) return res.status(403).json({ error: 'This account is disabled' });
    const valid = await bcrypt.compare(String(password), user.password);
    if (!valid) return res.status(401).json({ error: 'Invalid email or password' });
    await prisma.activityLog.create({
      data: { userId: user.id, action: 'login', entity: 'User', entityId: user.id }
    }).catch(() => null);
    return res.json({ token: signToken(user), user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
});

router.get('/me', auth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) return res.status(404).json({ error: 'User not found' });
    return res.json({ user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
});

router.get('/users', auth, requireRole('admin', 'manager'), async (req, res, next) => {
  try {
    const users = await prisma.user.findMany({ orderBy: { id: 'asc' } });
    return res.json({ data: users.map(publicUser), total: users.length });
  } catch (error) {
    return next(error);
  }
});

router.put('/users/:id/role', auth, requireRole('admin'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const role = String((req.body || {}).role || '').toUpperCase();
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid id' });
    if (!['ADMIN', 'MANAGER', 'EMPLOYEE'].includes(role)) {
      return res.status(400).json({ error: 'Role must be admin, manager or employee' });
    }
    const user = await prisma.user.update({ where: { id }, data: { role } });
    return res.json({ user: publicUser(user) });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
