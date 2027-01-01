const mongoose = require("mongoose");

const FIELDS = {
  users: { name: String, email: String, passwordHash: String, role: String, phone: String, avatar: String, title: String, department: String, resetTokenHash: String, resetTokenExpires: Number },
  categories: { name: String },
  warehouses: { name: String, location: String, manager: String },
  products: { name: String, sku: String, categoryId: String, price: Number, cost: Number, stock: Number, warehouseId: String },
  stockMovements: { productId: String, type: String, qty: Number, date: String, ref: String, note: String },
  customers: { name: String, company: String, phone: String, email: String, city: String, balance: Number },
  sales: { number: String, customerId: String, date: String, items: [mongoose.Schema.Types.Mixed], discount: Number, taxRate: Number, subtotal: Number, tax: Number, total: Number, status: String },
  suppliers: { name: String, contact: String, phone: String, email: String, city: String, balance: Number },
  purchases: { number: String, supplierId: String, date: String, items: [mongoose.Schema.Types.Mixed], discount: Number, taxRate: Number, subtotal: Number, tax: Number, total: Number, status: String },
  departments: { name: String },
  employees: { name: String, departmentId: String, position: String, salary: Number, hireDate: String, status: String, phone: String, email: String },
  attendance: { employeeId: String, date: String, checkIn: String, checkOut: String, status: String },
  payroll: { employeeId: String, month: String, base: Number, bonus: Number, deductions: Number, net: Number },
  projects: { name: String, client: String, status: String, startDate: String, endDate: String },
  tasks: { title: String, assigneeId: String, projectId: String, status: String, dueDate: String },
  classes: { name: String, grade: String, capacity: Number },
  students: { name: String, classId: String, guardian: String, phone: String, feesTotal: Number, feesPaid: Number, feesStatus: String },
  teachers: { name: String, subject: String, salary: Number, phone: String },
  grades: { studentId: String, subject: String, score: Number, maxScore: Number, term: String },
  fees: { studentId: String, amount: Number, date: String, method: String },
  expenses: { title: String, category: String, amount: Number, date: String },
  revenues: { title: String, source: String, amount: Number, date: String },
  activity: { text: String, date: String, user: String },
  settings: { companyName: String, currency: String, taxRate: Number, theme: String, whatsapp: String }
};

const MODEL_NAMES = {
  users: "User", categories: "Category", warehouses: "Warehouse", products: "Product",
  stockMovements: "StockMovement", customers: "Customer", sales: "SalesInvoice",
  suppliers: "Supplier", purchases: "PurchaseInvoice", departments: "Department",
  employees: "Employee", attendance: "Attendance", payroll: "Payroll", projects: "Project",
  tasks: "Task", classes: "ClassRoom", students: "Student", teachers: "Teacher",
  grades: "Grade", fees: "FeePayment", expenses: "Expense", revenues: "Revenue",
  activity: "ActivityLog", settings: "Setting"
};

const models = {};
for (const [collection, fields] of Object.entries(FIELDS)) {
  const schema = new mongoose.Schema(
    { _id: { type: String }, ...fields },
    { collection, strict: false, timestamps: true, versionKey: false }
  );
  schema.set("toJSON", {
    transform(doc, ret) {
      ret.id = ret._id;
      delete ret._id;
      delete ret.passwordHash;
      delete ret.password;
      delete ret.resetTokenHash;
      delete ret.resetTokenExpires;
      if (ret.role) {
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

const COLLECTIONS = Object.keys(FIELDS).filter((name) => name !== "settings");

module.exports = { models, COLLECTIONS, FIELDS };
