const express = require('express');
const prisma = require('../prisma');
const { requireRole } = require('../middleware/auth');

const router = express.Router();
const include = { supplier: true, warehouse: true, items: { include: { product: true } } };

function round(value) {
  return Math.round(Number(value) * 100) / 100;
}

function deriveStatus(total, paid, supplied) {
  if (supplied) return String(supplied).toUpperCase();
  if (paid >= total && total > 0) return 'PAID';
  if (paid > 0) return 'PARTIAL';
  return 'UNPAID';
}

router.get('/', async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 100));
    const where = {};
    if (req.query.status) where.status = String(req.query.status).toUpperCase();
    if (req.query.supplierId) where.supplierId = Number(req.query.supplierId);
    if (req.query.q) where.invoiceNumber = { contains: String(req.query.q), mode: 'insensitive' };
    const [data, total] = await Promise.all([
      prisma.purchaseInvoice.findMany({ where, include, orderBy: { id: 'desc' }, skip: (page - 1) * limit, take: limit }),
      prisma.purchaseInvoice.count({ where })
    ]);
    res.json({ data, total, page, limit, pages: Math.ceil(total / limit) });
  } catch (error) {
    next(error);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid id' });
    const invoice = await prisma.purchaseInvoice.findUnique({ where: { id }, include });
    if (!invoice) return res.status(404).json({ error: 'Invoice not found' });
    return res.json({ data: invoice });
  } catch (error) {
    return next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const body = req.body || {};
    const supplierId = Number(body.supplierId);
    const items = Array.isArray(body.items) ? body.items : [];
    if (!supplierId) return res.status(400).json({ error: 'Missing required field: supplierId' });
    if (!items.length) return res.status(400).json({ error: 'Missing required field: items (at least one item)' });
    for (const item of items) {
      if (!Number(item.productId) || !Number(item.quantity) || Number(item.quantity) <= 0) {
        return res.status(400).json({ error: 'Each item needs a valid productId and a quantity greater than 0' });
      }
    }
    const tax = round(body.tax || 0);
    const discount = round(body.discount || 0);
    const paid = round(body.paid || 0);
    if (tax < 0 || discount < 0 || paid < 0) {
      return res.status(400).json({ error: 'tax, discount and paid cannot be negative' });
    }

    const invoice = await prisma.$transaction(async (tx) => {
      const supplier = await tx.supplier.findUnique({ where: { id: supplierId } });
      if (!supplier) {
        const error = new Error('Supplier not found');
        error.statusCode = 404;
        throw error;
      }
      const wanted = new Map();
      for (const item of items) {
        const productId = Number(item.productId);
        wanted.set(productId, (wanted.get(productId) || 0) + Number(item.quantity));
      }
      const products = await tx.product.findMany({ where: { id: { in: Array.from(wanted.keys()) } } });
      const byId = new Map(products.map((product) => [product.id, product]));
      for (const productId of wanted.keys()) {
        if (!byId.get(productId)) {
          const error = new Error(`Product ${productId} not found`);
          error.statusCode = 404;
          throw error;
        }
      }
      const lines = items.map((item) => {
        const product = byId.get(Number(item.productId));
        const quantity = Number(item.quantity);
        const unitCost = round(item.unitCost !== undefined ? item.unitCost : (item.unitPrice !== undefined ? item.unitPrice : product.cost));
        return { productId: product.id, quantity, unitCost, total: round(quantity * unitCost) };
      });
      const subtotal = round(lines.reduce((sum, line) => sum + line.total, 0));
      const total = round(Math.max(0, subtotal + tax - discount));
      const status = deriveStatus(total, paid, body.status);
      if (!['PAID', 'PARTIAL', 'UNPAID', 'CANCELLED'].includes(status)) {
        const error = new Error('Status must be PAID, PARTIAL, UNPAID or CANCELLED');
        error.statusCode = 400;
        throw error;
      }
      const created = await tx.purchaseInvoice.create({
        data: {
          invoiceNumber: body.invoiceNumber || `PUR-${Date.now()}`,
          supplierId,
          userId: req.user ? req.user.id : null,
          warehouseId: body.warehouseId ? Number(body.warehouseId) : null,
          subtotal,
          tax,
          discount,
          total,
          paid,
          status,
          notes: body.notes || null,
          date: body.date ? new Date(body.date) : undefined,
          items: { create: lines }
        },
        include
      });
      for (const line of lines) {
        await tx.product.update({
          where: { id: line.productId },
          data: { stock: { increment: line.quantity }, cost: line.unitCost }
        });
      }
      for (const [productId, quantity] of wanted.entries()) {
        await tx.stockMovement.create({
          data: {
            productId,
            warehouseId: body.warehouseId ? Number(body.warehouseId) : byId.get(productId).warehouseId,
            type: 'IN',
            quantity,
            reason: 'Purchase invoice',
            reference: created.invoiceNumber
          }
        });
      }
      if (total - paid !== 0) {
        await tx.supplier.update({ where: { id: supplierId }, data: { balance: { increment: round(total - paid) } } });
      }
      return created;
    });

    return res.status(201).json({ data: invoice });
  } catch (error) {
    return next(error);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid id' });
    const existing = await prisma.purchaseInvoice.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Invoice not found' });
    const body = req.body || {};
    const data = {};
    if (body.notes !== undefined) data.notes = body.notes;
    if (body.paid !== undefined) {
      data.paid = round(body.paid);
      if (data.paid < 0) return res.status(400).json({ error: 'paid cannot be negative' });
    }
    if (body.status !== undefined) {
      data.status = String(body.status).toUpperCase();
      if (!['PAID', 'PARTIAL', 'UNPAID', 'CANCELLED'].includes(data.status)) {
        return res.status(400).json({ error: 'Status must be PAID, PARTIAL, UNPAID or CANCELLED' });
      }
    } else if (data.paid !== undefined) {
      data.status = deriveStatus(existing.total, data.paid, null);
    }
    if (!Object.keys(data).length) return res.status(400).json({ error: 'No valid fields to update' });
    const invoice = await prisma.$transaction(async (tx) => {
      const updated = await tx.purchaseInvoice.update({ where: { id }, data, include });
      if (data.paid !== undefined && data.paid !== existing.paid) {
        await tx.supplier.update({
          where: { id: existing.supplierId },
          data: { balance: { increment: round(existing.paid - data.paid) } }
        });
      }
      return updated;
    });
    return res.json({ data: invoice });
  } catch (error) {
    return next(error);
  }
});

router.delete('/:id', requireRole('admin', 'manager'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid id' });
    const existing = await prisma.purchaseInvoice.findUnique({ where: { id }, include: { items: true } });
    if (!existing) return res.status(404).json({ error: 'Invoice not found' });
    await prisma.$transaction(async (tx) => {
      for (const item of existing.items) {
        await tx.product.update({ where: { id: item.productId }, data: { stock: { decrement: item.quantity } } });
        await tx.stockMovement.create({
          data: { productId: item.productId, warehouseId: existing.warehouseId, type: 'OUT', quantity: item.quantity, reason: 'Purchase invoice deleted', reference: existing.invoiceNumber }
        });
      }
      if (existing.total - existing.paid !== 0) {
        await tx.supplier.update({ where: { id: existing.supplierId }, data: { balance: { decrement: round(existing.total - existing.paid) } } });
      }
      await tx.purchaseInvoice.delete({ where: { id } });
    });
    return res.json({ message: 'Deleted successfully, stock reversed' });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
