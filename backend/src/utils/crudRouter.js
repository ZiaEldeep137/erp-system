const express = require('express');
const prisma = require('../prisma');
const { requireRole } = require('../middleware/auth');

function pick(body, fields, numericFields, booleanFields, enumFields = []) {
  const data = {};
  for (const field of fields) {
    if (body[field] === undefined) continue;
    let value = body[field];
    if (value === '') value = null;
    if (value !== null && numericFields.includes(field)) value = Number(value);
    if (value !== null && booleanFields.includes(field)) value = value === true || value === 'true';
    if (value !== null && enumFields.includes(field)) value = String(value).toUpperCase().replace(/[\s-]+/g, '_');
    data[field] = value;
  }
  return data;
}

function validateRequired(body, requiredFields) {
  const missing = requiredFields.filter((field) => body[field] === undefined || body[field] === null || body[field] === '');
  return missing;
}

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function buildWhere(query, searchFields, filterFields, numericFields, optionsEnumFields = []) {
  const where = {};
  for (const field of filterFields) {
    if (query[field] === undefined) continue;
    where[field] = numericFields.includes(field) ? Number(query[field]) : (optionsEnumFields.includes(field) ? String(query[field]).toUpperCase().replace(/[\s-]+/g, '_') : query[field]);
  }
  if (query.q && searchFields.length) {
    where.OR = searchFields.map((field) => ({ [field]: { contains: String(query.q), mode: 'insensitive' } }));
  }
  return where;
}

function createCrudRouter(options) {
  const {
    model,
    requiredFields = [],
    fields = [],
    numericFields = [],
    booleanFields = [],
    enumFields = [],
    searchFields = [],
    filterFields = [],
    include = undefined,
    orderBy = { id: 'desc' },
    beforeCreate = null,
    beforeUpdate = null
  } = options;

  const router = express.Router();
  const delegate = () => prisma[model];

  router.get('/', async (req, res, next) => {
    try {
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 100));
      const where = buildWhere(req.query, searchFields, filterFields, numericFields, enumFields);
      const [data, total] = await Promise.all([
        delegate().findMany({ where, include, orderBy, skip: (page - 1) * limit, take: limit }),
        delegate().count({ where })
      ]);
      res.json({ data, total, page, limit, pages: Math.ceil(total / limit) });
    } catch (error) {
      next(error);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const id = parseId(req.params.id);
      if (!id) return res.status(400).json({ error: 'Invalid id' });
      const item = await delegate().findUnique({ where: { id }, include });
      if (!item) return res.status(404).json({ error: 'Record not found' });
      return res.json({ data: item });
    } catch (error) {
      return next(error);
    }
  });

  router.post('/', async (req, res, next) => {
    try {
      const missing = validateRequired(req.body || {}, requiredFields);
      if (missing.length) {
        return res.status(400).json({ error: `Missing required fields: ${missing.join(', ')}` });
      }
      let data = pick(req.body || {}, fields, numericFields, booleanFields, enumFields);
      if (beforeCreate) data = beforeCreate(data, req.body || {}) || data;
      const item = await delegate().create({ data, include });
      return res.status(201).json({ data: item });
    } catch (error) {
      return next(error);
    }
  });

  router.put('/:id', async (req, res, next) => {
    try {
      const id = parseId(req.params.id);
      if (!id) return res.status(400).json({ error: 'Invalid id' });
      const existing = await delegate().findUnique({ where: { id } });
      if (!existing) return res.status(404).json({ error: 'Record not found' });
      let data = pick(req.body || {}, fields, numericFields, booleanFields, enumFields);
      if (beforeUpdate) data = beforeUpdate(data, req.body || {}, existing) || data;
      if (!Object.keys(data).length) return res.status(400).json({ error: 'No valid fields to update' });
      const item = await delegate().update({ where: { id }, data, include });
      return res.json({ data: item });
    } catch (error) {
      return next(error);
    }
  });

  router.delete('/:id', requireRole('admin', 'manager'), async (req, res, next) => {
    try {
      const id = parseId(req.params.id);
      if (!id) return res.status(400).json({ error: 'Invalid id' });
      const existing = await delegate().findUnique({ where: { id } });
      if (!existing) return res.status(404).json({ error: 'Record not found' });
      await delegate().delete({ where: { id } });
      return res.json({ message: 'Deleted successfully' });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

module.exports = { createCrudRouter, pick, validateRequired, parseId };
