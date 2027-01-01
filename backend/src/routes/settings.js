const express = require('express');
const prisma = require('../prisma');
const { requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const where = {};
    if (req.query.group) where.group = String(req.query.group);
    const settings = await prisma.setting.findMany({ where, orderBy: { key: 'asc' } });
    const map = {};
    for (const setting of settings) map[setting.key] = setting.value;
    res.json({ data: settings, settings: map, total: settings.length });
  } catch (error) {
    next(error);
  }
});

router.get('/:key', async (req, res, next) => {
  try {
    const setting = await prisma.setting.findUnique({ where: { key: req.params.key } });
    if (!setting) return res.status(404).json({ error: 'Setting not found' });
    return res.json({ data: setting });
  } catch (error) {
    return next(error);
  }
});

router.post('/', requireRole('admin', 'manager'), async (req, res, next) => {
  try {
    const { key, value, group } = req.body || {};
    if (!key || value === undefined) {
      return res.status(400).json({ error: 'Missing required fields: key, value' });
    }
    const setting = await prisma.setting.upsert({
      where: { key: String(key) },
      update: { value: String(value), group: group || 'general' },
      create: { key: String(key), value: String(value), group: group || 'general' }
    });
    return res.status(201).json({ data: setting });
  } catch (error) {
    return next(error);
  }
});

router.put('/:key', requireRole('admin', 'manager'), async (req, res, next) => {
  try {
    const { value, group } = req.body || {};
    if (value === undefined) return res.status(400).json({ error: 'Missing required field: value' });
    const setting = await prisma.setting.upsert({
      where: { key: req.params.key },
      update: { value: String(value), group: group || 'general' },
      create: { key: req.params.key, value: String(value), group: group || 'general' }
    });
    return res.json({ data: setting });
  } catch (error) {
    return next(error);
  }
});

router.delete('/:key', requireRole('admin'), async (req, res, next) => {
  try {
    const existing = await prisma.setting.findUnique({ where: { key: req.params.key } });
    if (!existing) return res.status(404).json({ error: 'Setting not found' });
    await prisma.setting.delete({ where: { key: req.params.key } });
    return res.json({ message: 'Deleted successfully' });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
