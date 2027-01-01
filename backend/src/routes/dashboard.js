const express = require('express');
const prisma = require('../prisma');

const router = express.Router();

function sum(result) {
  return Math.round(((result && result._sum && result._sum.total) || 0) * 100) / 100;
}

function sumAmount(result) {
  return Math.round(((result && result._sum && result._sum.amount) || 0) * 100) / 100;
}

router.get('/stats', async (req, res, next) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const [
      products,
      customers,
      suppliers,
      employees,
      students,
      teachers,
      projects,
      openTasks,
      lowStockProducts,
      salesAgg,
      purchasesAgg,
      expensesAgg,
      revenuesAgg,
      feesAgg,
      recentSales,
      recentPurchases,
      tasksByStatus,
      attendanceToday
    ] = await Promise.all([
      prisma.product.count(),
      prisma.customer.count(),
      prisma.supplier.count(),
      prisma.employee.count(),
      prisma.student.count(),
      prisma.teacher.count(),
      prisma.project.count(),
      prisma.task.count({ where: { status: { not: 'DONE' } } }),
      prisma.product.findMany({
        where: { stock: { lte: 5 } },
        orderBy: { stock: 'asc' },
        take: 10,
        include: { category: true, warehouse: true }
      }),
      prisma.saleInvoice.aggregate({ _sum: { total: true, paid: true }, _count: true }),
      prisma.purchaseInvoice.aggregate({ _sum: { total: true, paid: true }, _count: true }),
      prisma.expense.aggregate({ _sum: { amount: true }, _count: true }),
      prisma.revenue.aggregate({ _sum: { amount: true }, _count: true }),
      prisma.feePayment.aggregate({ where: { status: 'PAID' }, _sum: { amount: true }, _count: true }),
      prisma.saleInvoice.findMany({ orderBy: { id: 'desc' }, take: 5, include: { customer: true } }),
      prisma.purchaseInvoice.findMany({ orderBy: { id: 'desc' }, take: 5, include: { supplier: true } }),
      prisma.task.groupBy({ by: ['status'], _count: { _all: true } }),
      prisma.attendance.count({ where: { date: { gte: today, lt: tomorrow }, status: 'PRESENT' } })
    ]);

    const totalSales = sum(salesAgg);
    const totalPurchases = sum(purchasesAgg);
    const totalExpenses = sumAmount(expensesAgg);
    const totalRevenues = sumAmount(revenuesAgg);

    res.json({
      data: {
        counts: { products, customers, suppliers, employees, students, teachers, projects, openTasks },
        totals: {
          sales: totalSales,
          salesCount: salesAgg._count,
          purchases: totalPurchases,
          purchasesCount: purchasesAgg._count,
          expenses: totalExpenses,
          revenues: totalRevenues,
          feesCollected: sumAmount(feesAgg),
          profit: Math.round((totalSales + totalRevenues - totalPurchases - totalExpenses) * 100) / 100
        },
        lowStockProducts,
        recentSales,
        recentPurchases,
        tasksByStatus: tasksByStatus.map((row) => ({ status: row.status, count: row._count._all })),
        attendanceToday
      }
    });
  } catch (error) {
    next(error);
  }
});

router.get('/', (req, res) => {
  res.json({ message: 'Use GET /api/dashboard/stats' });
});

module.exports = router;
