const express = require('express');
const prisma = require('../prisma');

const router = express.Router();

function parseRange(query) {
  const range = {};
  if (query.from) {
    const from = new Date(query.from);
    if (Number.isNaN(from.getTime())) return null;
    range.gte = from;
  }
  if (query.to) {
    const to = new Date(query.to);
    if (Number.isNaN(to.getTime())) return null;
    to.setHours(23, 59, 59, 999);
    range.lte = to;
  }
  return Object.keys(range).length ? range : undefined;
}

function money(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

router.get('/summary', async (req, res, next) => {
  try {
    const range = parseRange(req.query);
    if (range === null) {
      return res.status(400).json({ error: 'Invalid from/to date. Use YYYY-MM-DD.' });
    }
    const dateWhere = range ? { date: range } : {};
    const paidWhere = range ? { paidAt: range } : {};

    const [
      sales,
      purchases,
      expenses,
      revenues,
      payroll,
      feesPaid,
      feesPending,
      lowStock,
      productsCount,
      employeesCount,
      studentsCount,
      attendancePresent,
      attendanceTotal,
      topProducts
    ] = await Promise.all([
      prisma.saleInvoice.aggregate({ where: { ...dateWhere, status: { not: 'CANCELLED' } }, _sum: { total: true, paid: true }, _count: true }),
      prisma.purchaseInvoice.aggregate({ where: { ...dateWhere, status: { not: 'CANCELLED' } }, _sum: { total: true, paid: true }, _count: true }),
      prisma.expense.aggregate({ where: dateWhere, _sum: { amount: true }, _count: true }),
      prisma.revenue.aggregate({ where: dateWhere, _sum: { amount: true }, _count: true }),
      prisma.payroll.aggregate({ where: paidWhere, _sum: { netSalary: true }, _count: true }),
      prisma.feePayment.aggregate({ where: { ...paidWhere, status: 'PAID' }, _sum: { amount: true }, _count: true }),
      prisma.feePayment.aggregate({ where: { status: { in: ['PENDING', 'OVERDUE', 'PARTIAL'] } }, _sum: { amount: true }, _count: true }),
      prisma.product.findMany({
        where: { stock: { lte: 5 } },
        orderBy: { stock: 'asc' },
        take: 20,
        select: { id: true, name: true, sku: true, stock: true, minStock: true, price: true, cost: true }
      }),
      prisma.product.count(),
      prisma.employee.count(),
      prisma.student.count(),
      prisma.attendance.count({ where: { ...dateWhere, status: 'PRESENT' } }),
      prisma.attendance.count({ where: dateWhere }),
      prisma.saleItem.groupBy({
        by: ['productId'],
        _sum: { quantity: true, total: true },
        orderBy: { _sum: { total: 'desc' } },
        take: 5
      })
    ]);

    const productIds = topProducts.map((row) => row.productId);
    const productNames = productIds.length
      ? await prisma.product.findMany({ where: { id: { in: productIds } }, select: { id: true, name: true, sku: true } })
      : [];
    const nameById = new Map(productNames.map((product) => [product.id, product]));

    const totalSales = money(sales._sum.total);
    const totalPurchases = money(purchases._sum.total);
    const totalExpenses = money(expenses._sum.amount);
    const totalRevenues = money(revenues._sum.amount);

    const data = {
      period: { from: req.query.from || null, to: req.query.to || null },
      sales: { total: totalSales, paid: money(sales._sum.paid), outstanding: money(totalSales - money(sales._sum.paid)), count: sales._count },
      purchases: { total: totalPurchases, paid: money(purchases._sum.paid), outstanding: money(totalPurchases - money(purchases._sum.paid)), count: purchases._count },
      expenses: { total: totalExpenses, count: expenses._count },
      revenues: { total: totalRevenues, count: revenues._count },
      profit: money(totalSales + totalRevenues - totalPurchases - totalExpenses),
      payroll: { totalNet: money(payroll._sum.netSalary), count: payroll._count },
      fees: {
        collected: money(feesPaid._sum.amount),
        collectedCount: feesPaid._count,
        outstanding: money(feesPending._sum.amount),
        outstandingCount: feesPending._count
      },
      inventory: { products: productsCount, lowStockCount: lowStock.length, lowStock },
      people: { employees: employeesCount, students: studentsCount },
      attendance: {
        present: attendancePresent,
        total: attendanceTotal,
        rate: attendanceTotal ? Math.round((attendancePresent / attendanceTotal) * 10000) / 100 : null
      },
      topProducts: topProducts.map((row) => ({
        productId: row.productId,
        name: nameById.get(row.productId) ? nameById.get(row.productId).name : null,
        sku: nameById.get(row.productId) ? nameById.get(row.productId).sku : null,
        quantitySold: row._sum.quantity || 0,
        total: money(row._sum.total)
      }))
    };

    if (String(req.query.format || '').toLowerCase() === 'csv') {
      const rows = [
        ['metric', 'value'],
        ['period_from', data.period.from || ''],
        ['period_to', data.period.to || ''],
        ['sales_total', data.sales.total],
        ['sales_paid', data.sales.paid],
        ['sales_outstanding', data.sales.outstanding],
        ['sales_count', data.sales.count],
        ['purchases_total', data.purchases.total],
        ['purchases_paid', data.purchases.paid],
        ['purchases_outstanding', data.purchases.outstanding],
        ['purchases_count', data.purchases.count],
        ['expenses_total', data.expenses.total],
        ['revenues_total', data.revenues.total],
        ['profit', data.profit],
        ['payroll_total_net', data.payroll.totalNet],
        ['fees_collected', data.fees.collected],
        ['fees_outstanding', data.fees.outstanding],
        ['low_stock_count', data.inventory.lowStockCount],
        ['attendance_rate_percent', data.attendance.rate === null ? '' : data.attendance.rate]
      ];
      const csv = rows.map((row) => row.join(',')).join('\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="erp-report-summary.csv"');
      return res.send(csv);
    }

    return res.json({ data });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
