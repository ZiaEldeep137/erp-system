const mongoose = require("mongoose");

const FIELDS = {
  companies: {
    name: String, slug: String, logo: String, primaryColor: String, activity: String,
    enabledModules: [String], plan: String, seatLimit: Number, subscriptionStatus: String,
    subscriptionEndsAt: String, currency: String, phone: String, email: String,
    address: String, createdBy: String
  },
  users: { companyId: String, name: String, email: String, passwordHash: String, role: String, customPermissions: mongoose.Schema.Types.Mixed, phone: String, avatar: String, title: String, department: String, resetTokenHash: String, resetTokenExpires: Number },
  categories: { companyId: String, name: String },
  warehouses: { companyId: String, name: String, location: String, manager: String },
  products: { companyId: String, name: String, sku: String, barcode: String, categoryId: String, price: Number, cost: Number, stock: Number, warehouseId: String },
  stockMovements: { companyId: String, productId: String, type: String, qty: Number, date: String, ref: String, note: String },
  customers: { companyId: String, name: String, company: String, phone: String, email: String, city: String, balance: Number, vatNumber: String },
  sales: { companyId: String, number: String, customerId: String, date: String, items: [mongoose.Schema.Types.Mixed], discount: Number, taxRate: Number, subtotal: Number, tax: Number, total: Number, status: String, paymentMethod: String, invoiceType: String, buyerVat: String, source: String, shiftId: String, paidAmount: Number, changeAmount: Number, zatcaQr: String, zatcaQrSvg: String, issuedAt: String },
  suppliers: { companyId: String, name: String, contact: String, phone: String, email: String, city: String, balance: Number },
  purchases: { companyId: String, number: String, supplierId: String, date: String, items: [mongoose.Schema.Types.Mixed], discount: Number, taxRate: Number, subtotal: Number, tax: Number, total: Number, status: String, paymentMethod: String },
  departments: { companyId: String, name: String },
  employees: { companyId: String, name: String, departmentId: String, position: String, salary: Number, hireDate: String, status: String, phone: String, email: String, fingerprintId: String },
  attendance: { companyId: String, employeeId: String, date: String, checkIn: String, checkOut: String, status: String, source: String },
  payroll: { companyId: String, employeeId: String, month: String, base: Number, bonus: Number, deductions: Number, net: Number, paid: Boolean, paidDate: String, paymentMethod: String, date: String },
  projects: { companyId: String, name: String, client: String, status: String, startDate: String, endDate: String },
  tasks: { companyId: String, title: String, assigneeId: String, projectId: String, status: String, dueDate: String },
  classes: { companyId: String, name: String, grade: String, capacity: Number },
  students: { companyId: String, name: String, classId: String, guardian: String, phone: String, feesTotal: Number, feesPaid: Number, feesStatus: String },
  teachers: { companyId: String, name: String, subject: String, salary: Number, phone: String },
  grades: { companyId: String, studentId: String, subject: String, score: Number, maxScore: Number, term: String },
  fees: { companyId: String, studentId: String, amount: Number, date: String, method: String },
  expenses: { companyId: String, title: String, category: String, amount: Number, date: String, paymentMethod: String, accountCode: String },
  revenues: { companyId: String, title: String, source: String, amount: Number, date: String, paymentMethod: String, accountCode: String },
  accounts: { companyId: String, code: String, name: String, nameAr: String, nameEn: String, type: String, normalBalance: String, isSystem: Boolean },
  journalEntries: { companyId: String, number: String, date: String, description: String, direction: String, sourceType: String, sourceId: String, sourceRef: String, manual: Boolean, lines: [mongoose.Schema.Types.Mixed], totalDebit: Number, totalCredit: Number, createdBy: String },
  activity: { companyId: String, text: String, date: String, user: String },
  posShifts: { companyId: String, number: String, cashier: String, openedAt: String, closedAt: String, openingCash: Number, closingCash: Number, expectedCash: Number, difference: Number, salesCount: Number, salesTotal: Number, cashTotal: Number, cardTotal: Number, status: String },
  fpDevices: { companyId: String, name: String, ip: String, port: Number, serial: String, location: String, status: String },
  contracts: { companyId: String, name: String, client: String, contractValue: Number, retentionRate: Number, status: String, startDate: String, endDate: String, progress: Number, boq: [mongoose.Schema.Types.Mixed], note: String },
  progressBillings: { companyId: String, contractId: String, number: String, date: String, percent: Number, amount: Number, retention: Number, net: Number, status: String },
  subcontractors: { companyId: String, name: String, contractId: String, work: String, amount: Number, paid: Number, phone: String, status: String },
  siteExpenses: { companyId: String, contractId: String, title: String, category: String, amount: Number, date: String, paymentMethod: String },
  reProjects: { companyId: String, name: String, location: String, status: String, totalUnits: Number, startDate: String, endDate: String, note: String },
  reUnits: { companyId: String, projectId: String, code: String, type: String, area: Number, price: Number, status: String, floor: String },
  reReservations: { companyId: String, unitId: String, customerId: String, customerName: String, date: String, downPayment: Number, totalPrice: Number, installmentCount: Number, installmentValue: Number, status: String },
  rePayments: { companyId: String, reservationId: String, unitId: String, customerName: String, dueDate: String, amount: Number, paidAmount: Number, date: String, status: String, method: String },
  reInvestors: { companyId: String, name: String, projectId: String, sharePercent: Number, invested: Number, returns: Number, phone: String },
  settings: { companyId: String, companyName: String, currency: String, taxRate: Number, theme: String, whatsapp: String, logo: String, primaryColor: String, vatNumber: String, commercialRegister: String, address: String, zatcaEnabled: Boolean, defaultInvoiceType: String, fpApiKeyHash: String }
};

const MODEL_NAMES = {
  companies: "Company",
  users: "User", categories: "Category", warehouses: "Warehouse", products: "Product",
  stockMovements: "StockMovement", customers: "Customer", sales: "SalesInvoice",
  suppliers: "Supplier", purchases: "PurchaseInvoice", departments: "Department",
  employees: "Employee", attendance: "Attendance", payroll: "Payroll", projects: "Project",
  tasks: "Task", classes: "ClassRoom", students: "Student", teachers: "Teacher",
  grades: "Grade", fees: "FeePayment", expenses: "Expense", revenues: "Revenue",
  accounts: "Account", journalEntries: "JournalEntry", activity: "ActivityLog", settings: "Setting",
  posShifts: "PosShift", fpDevices: "FpDevice", contracts: "Contract", progressBillings: "ProgressBilling",
  subcontractors: "Subcontractor", siteExpenses: "SiteExpense", reProjects: "ReProject", reUnits: "ReUnit",
  reReservations: "ReReservation", rePayments: "RePayment", reInvestors: "ReInvestor"
};

const models = {};
for (const [collection, fields] of Object.entries(FIELDS)) {
  const schema = new mongoose.Schema(
    { _id: { type: String }, ...fields },
    { collection, strict: false, timestamps: true, versionKey: false }
  );
  if (fields.companyId) schema.index({ companyId: 1 });
  if (collection === "users") schema.index({ email: 1 }, { unique: true, sparse: true });
  if (collection === "companies") schema.index({ slug: 1 }, { unique: true, sparse: true });
  schema.set("toJSON", {
    transform(doc, ret) {
      ret.id = ret._id;
      delete ret._id;
      delete ret.passwordHash;
      delete ret.password;
      delete ret.resetTokenHash;
      delete ret.resetTokenExpires;
      delete ret.fpApiKeyHash;
      if (ret.role) {
        ret.companyId = ret.companyId || "";
        ret.phone = ret.phone || "";
        ret.avatar = ret.avatar || "";
        ret.title = ret.title || "";
        ret.department = ret.department || "";
      }
      delete ret.createdAt;
      delete ret.updatedAt;
      return ret;
    }
  });
  models[collection] = mongoose.models[MODEL_NAMES[collection]] || mongoose.model(MODEL_NAMES[collection], schema);
}

const COLLECTIONS = Object.keys(FIELDS).filter((name) => name !== "settings" && name !== "companies" && name !== "journalEntries");

module.exports = { models, COLLECTIONS, FIELDS };
