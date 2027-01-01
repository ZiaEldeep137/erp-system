const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const nodemailer = require("nodemailer");
const { models, COLLECTIONS } = require("./models");
const { seedIfEmpty, resetDatabase, importDatabase } = require("./seed");

const app = express();
const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-change-me";

app.use(cors({
  origin: process.env.FRONTEND_ORIGIN ? process.env.FRONTEND_ORIGIN.split(",") : true,
  credentials: false
}));
app.use(express.json({ limit: "5mb" }));

let connectPromise = null;
function connectDb() {
  if (!process.env.MONGODB_URI) return Promise.reject(new Error("MONGODB_URI is not set"));
  if (mongoose.connection.readyState === 1) return Promise.resolve(mongoose.connection);
  if (!connectPromise) {
    connectPromise = mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 })
      .then(async () => {
        await seedIfEmpty();
        return mongoose.connection;
      })
      .catch((err) => {
        connectPromise = null;
        throw err;
      });
  }
  return connectPromise;
}

async function requireDb(req, res, next) {
  try {
    await connectDb();
    next();
  } catch (err) {
    res.status(503).json({ error: "Database unavailable: " + err.message });
  }
}

function publicUser(user) {
  return {
    id: user._id, name: user.name, email: user.email, role: user.role,
    phone: user.phone || "", avatar: user.avatar || "",
    title: user.title || "", department: user.department || ""
  };
}

function callMeBotAlert(text) {
  const phone = process.env.CALLMEBOT_PHONE;
  const apikey = process.env.CALLMEBOT_APIKEY;
  if (!phone || !apikey || typeof fetch !== "function") return;
  const url = "https://api.callmebot.com/whatsapp.php?phone=" + encodeURIComponent(phone) +
    "&text=" + encodeURIComponent(text) + "&apikey=" + encodeURIComponent(apikey);
  fetch(url).catch(() => null);
}

async function sendResetEmail(email, link) {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) return false;
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });
  await transporter.sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to: email,
    subject: "ERP password reset",
    text: "Reset your ERP password using this link (valid for 1 hour): " + link,
    html: "<p>Reset your ERP password using this link (valid for 1 hour):</p><p><a href=\"" + link + "\">" + link + "</a></p>"
  });
  return true;
}

function auth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return res.status(401).json({ error: "Missing token" });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

function requireRole(roles) {
  return function (req, res, next) {
    if (!roles.includes(req.user.role)) return res.status(403).json({ error: "Forbidden for role " + req.user.role });
    next();
  };
}

function newId(collection) {
  return collection.slice(0, 3) + "-" + Date.now().toString(36) + Math.floor(Math.random() * 99999);
}

function cleanBody(collection, body) {
  const doc = { ...(body || {}) };
  delete doc._id;
  delete doc.createdAt;
  delete doc.updatedAt;
  delete doc.resetTokenHash;
  delete doc.resetTokenExpires;
  if (collection !== "users") {
    delete doc.password;
    delete doc.passwordHash;
  }
  return doc;
}

async function getSettings() {
  const doc = await models.settings.findById("settings").lean();
  if (!doc) return { companyName: "شركة الأفق لإدارة الأعمال", currency: "EGP", taxRate: 14, theme: "dark", whatsapp: "" };
  const { _id, createdAt, updatedAt, ...settings } = doc;
  return settings;
}

app.get("/api/health", async (req, res) => {
  if (!process.env.MONGODB_URI) {
    return res.status(503).json({ ok: false, database: "not configured", error: "MONGODB_URI is not set" });
  }
  try {
    await connectDb();
    res.json({ ok: true, database: "connected", name: mongoose.connection.name });
  } catch (err) {
    res.status(503).json({ ok: false, database: "unavailable", error: err.message });
  }
});

app.get("/api/public/settings", requireDb, async (req, res) => {
  res.json({ settings: await getSettings() });
});

app.post("/api/auth/login", requireDb, async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  const user = await models.users.findOne({ email }).lean();
  if (!user || !(await bcrypt.compare(password, user.passwordHash || ""))) {
    return res.status(401).json({ error: "Invalid email or password" });
  }
  const payload = publicUser(user);
  const token = jwt.sign(payload, JWT_SECRET, { expiresIn: "7d" });
  res.json({ token, user: payload });
});

app.get("/api/auth/me", requireDb, auth, async (req, res) => {
  const user = await models.users.findById(req.user.id).lean();
  if (!user) return res.status(401).json({ error: "User no longer exists" });
  res.json({ user: publicUser(user) });
});

app.put("/api/auth/profile", requireDb, auth, async (req, res) => {
  const user = await models.users.findById(req.user.id);
  if (!user) return res.status(401).json({ error: "User no longer exists" });
  const body = req.body || {};
  if (body.name !== undefined) {
    if (!String(body.name).trim()) return res.status(400).json({ error: "Name is required" });
    user.name = String(body.name).trim();
  }
  if (body.email !== undefined) {
    const email = String(body.email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Invalid email" });
    const dup = await models.users.findOne({ email, _id: { $ne: user._id } });
    if (dup) return res.status(409).json({ error: "Email already registered" });
    user.email = email;
  }
  if (body.phone !== undefined) user.phone = String(body.phone || "").trim();
  if (body.title !== undefined) user.title = String(body.title || "").trim();
  if (body.department !== undefined) user.department = String(body.department || "").trim();
  if (body.avatar !== undefined) {
    const avatar = String(body.avatar || "");
    if (avatar && !avatar.startsWith("data:image/")) return res.status(400).json({ error: "Avatar must be an image" });
    if (avatar.length > 280000) return res.status(400).json({ error: "Avatar image is too large" });
    user.avatar = avatar;
  }
  await user.save();
  res.json({ user: publicUser(user.toObject()) });
});

app.post("/api/auth/change-password", requireDb, auth, async (req, res) => {
  const currentPassword = String(req.body.currentPassword || "");
  const newPassword = String(req.body.newPassword || "");
  if (newPassword.length < 6) return res.status(400).json({ error: "New password must be at least 6 characters" });
  const user = await models.users.findById(req.user.id);
  if (!user) return res.status(401).json({ error: "User no longer exists" });
  if (!(await bcrypt.compare(currentPassword, user.passwordHash || ""))) {
    return res.status(401).json({ error: "Current password is incorrect" });
  }
  user.passwordHash = await bcrypt.hash(newPassword, 10);
  user.resetTokenHash = "";
  user.resetTokenExpires = 0;
  await user.save();
  res.json({ ok: true, message: "Password changed" });
});

const forgotCooldown = new Map();
app.post("/api/auth/forgot-password", requireDb, async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const key = email + "|" + (req.ip || "");
  const now = Date.now();
  const generic = { ok: true, message: "If this email is registered, a password reset link has been sent." };
  if (forgotCooldown.get(key) && now - forgotCooldown.get(key) < 60000) return res.json(generic);
  forgotCooldown.set(key, now);
  const user = email ? await models.users.findOne({ email }) : null;
  if (user) {
    const token = crypto.randomBytes(32).toString("hex");
    user.resetTokenHash = crypto.createHash("sha256").update(token).digest("hex");
    user.resetTokenExpires = now + 3600000;
    await user.save();
    const base = (process.env.FRONTEND_URL || "https://ziaeldeep137.github.io/erp-system/").replace(/\/?$/, "/");
    const link = base + "?reset=" + token;
    try { await sendResetEmail(user.email, link); } catch (err) { console.error("Reset email failed:", err.message); }
    callMeBotAlert("ERP: password reset requested for " + user.email);
  }
  res.json(generic);
});

app.post("/api/auth/reset-password", requireDb, async (req, res) => {
  const token = String(req.body.token || "");
  const newPassword = String(req.body.newPassword || "");
  if (!token) return res.status(400).json({ error: "Reset token is required" });
  if (newPassword.length < 6) return res.status(400).json({ error: "New password must be at least 6 characters" });
  const hash = crypto.createHash("sha256").update(token).digest("hex");
  const user = await models.users.findOne({ resetTokenHash: hash });
  if (!user || !user.resetTokenExpires || user.resetTokenExpires < Date.now()) {
    return res.status(400).json({ error: "Reset link is invalid or expired" });
  }
  user.passwordHash = await bcrypt.hash(newPassword, 10);
  user.resetTokenHash = "";
  user.resetTokenExpires = 0;
  await user.save();
  res.json({ ok: true, message: "Password reset successfully" });
});

app.get("/api/bootstrap", requireDb, auth, async (req, res) => {
  const data = { settings: await getSettings() };
  for (const collection of COLLECTIONS) {
    if (collection === "users" && req.user.role !== "admin") {
      const self = await models.users.findById(req.user.id);
      data.users = self ? [self.toJSON()] : [];
    } else {
      const docs = await models[collection].find({}).sort({ createdAt: -1 });
      data[collection] = docs.map((d) => d.toJSON());
    }
  }
  res.json(data);
});

async function adjustProductStock(productId, delta) {
  const product = await models.products.findById(productId);
  if (!product) return;
  product.stock = Math.max(0, (product.stock || 0) + delta);
  await product.save();
}

async function addMovement(productId, type, qty, date, ref, note) {
  await models.stockMovements.create({
    _id: newId("mov"), productId, type, qty,
    date: date || new Date().toISOString().slice(0, 10), ref: ref || "", note: note || ""
  });
}

async function applyInvoice(kind, inv, direction) {
  const isSales = kind === "sales";
  for (const item of inv.items || []) {
    const delta = (isSales ? -item.qty : item.qty) * direction;
    await adjustProductStock(item.productId, delta);
    await addMovement(
      item.productId,
      direction > 0 ? (isSales ? "بيع" : "شراء") : "تسوية",
      delta,
      inv.date,
      inv.number,
      (direction > 0 ? (isSales ? "فاتورة بيع " : "فاتورة شراء ") : "إلغاء فاتورة ") + inv.number
    );
  }
  const partnerCollection = isSales ? "customers" : "suppliers";
  const partnerId = isSales ? inv.customerId : inv.supplierId;
  if (partnerId) {
    const partner = await models[partnerCollection].findById(partnerId);
    if (partner) {
      const owed = inv.status === "pending" ? (inv.total || 0) : 0;
      partner.balance = Math.max(0, (partner.balance || 0) + owed * direction);
      await partner.save();
    }
  }
}

async function adjustStudentFees(studentId, delta) {
  const student = await models.students.findById(studentId);
  if (!student) return;
  student.feesPaid = Math.max(0, (student.feesPaid || 0) + delta);
  student.feesStatus = student.feesPaid >= student.feesTotal && student.feesTotal > 0
    ? "paid" : (student.feesPaid > 0 ? "partial" : "unpaid");
  await student.save();
}

function computeDerived(collection, doc) {
  if (collection === "payroll") {
    doc.net = (doc.base || 0) + (doc.bonus || 0) - (doc.deductions || 0);
  }
  if (collection === "students") {
    doc.feesPaid = doc.feesPaid || 0;
    doc.feesStatus = doc.feesPaid >= doc.feesTotal && doc.feesTotal > 0
      ? "paid" : (doc.feesPaid > 0 ? "partial" : "unpaid");
  }
  if (collection === "sales" || collection === "purchases") {
    const items = doc.items || [];
    doc.subtotal = items.reduce((sum, i) => sum + (i.qty || 0) * (i.price || 0), 0);
    doc.discount = doc.discount || 0;
    doc.taxRate = doc.taxRate || 0;
    doc.tax = Math.round((doc.subtotal - doc.discount) * doc.taxRate / 100);
    doc.total = doc.subtotal - doc.discount + doc.tax;
  }
  return doc;
}

app.get("/api/dashboard", requireDb, auth, async (req, res) => {
  const [sales, purchases, products, customers, employees, students, expenses, revenues, fees, payroll] =
    await Promise.all(["sales", "purchases", "products", "customers", "employees", "students", "expenses", "revenues", "fees", "payroll"]
      .map((c) => models[c].find({}).lean()));
  const sum = (rows, key) => rows.reduce((a, r) => a + (r[key] || 0), 0);
  const salesTotal = sum(sales, "total");
  const purchasesTotal = sum(purchases, "total");
  const expensesTotal = sum(expenses, "amount");
  const revenuesTotal = sum(revenues, "amount");
  const feesTotal = sum(fees, "amount");
  res.json({
    sales: salesTotal,
    purchases: purchasesTotal,
    expenses: expensesTotal,
    revenues: revenuesTotal,
    fees: feesTotal,
    income: salesTotal + revenuesTotal + feesTotal,
    outgo: purchasesTotal + expensesTotal,
    net: salesTotal + revenuesTotal + feesTotal - purchasesTotal - expensesTotal,
    inventoryValue: products.reduce((a, p) => a + (p.stock || 0) * (p.cost || 0), 0),
    payrollNet: sum(payroll, "net"),
    counts: {
      products: products.length, customers: customers.length,
      employees: employees.length, students: students.length,
      lowStock: products.filter((p) => (p.stock || 0) <= 5).length
    }
  });
});

app.get("/api/reports/summary", requireDb, auth, async (req, res) => {
  const from = req.query.from || "";
  const to = req.query.to || "";
  const inRange = (row) => (!from || (row.date || "") >= from) && (!to || (row.date || "") <= to);
  const load = async (c) => (await models[c].find({}).lean()).filter(inRange);
  const [sales, purchases, expenses, revenues, fees, attendance] =
    await Promise.all(["sales", "purchases", "expenses", "revenues", "fees", "attendance"].map(load));
  const [products, payroll, students, grades] =
    await Promise.all(["products", "payroll", "students", "grades"].map((c) => models[c].find({}).lean()));
  const sum = (rows, key) => rows.reduce((a, r) => a + (r[key] || 0), 0);
  const summary = {
    from, to,
    sales: { count: sales.length, total: sum(sales, "total"), paid: sum(sales.filter((s) => s.status === "paid"), "total"), pending: sum(sales.filter((s) => s.status === "pending"), "total") },
    purchases: { count: purchases.length, total: sum(purchases, "total"), paid: sum(purchases.filter((s) => s.status === "paid"), "total"), pending: sum(purchases.filter((s) => s.status === "pending"), "total") },
    expenses: { count: expenses.length, total: sum(expenses, "amount") },
    revenues: { count: revenues.length, total: sum(revenues, "amount") },
    fees: { count: fees.length, total: sum(fees, "amount") },
    profit: sum(sales, "total") + sum(revenues, "amount") + sum(fees, "amount") - sum(purchases, "total") - sum(expenses, "amount"),
    inventory: {
      products: products.length,
      value: products.reduce((a, p) => a + (p.stock || 0) * (p.cost || 0), 0),
      lowStock: products.filter((p) => (p.stock || 0) <= 5).map((p) => ({ id: p._id, name: p.name, stock: p.stock }))
    },
    payroll: { count: payroll.length, net: sum(payroll, "net") },
    attendance: {
      present: attendance.filter((a) => a.status === "present").length,
      absent: attendance.filter((a) => a.status === "absent").length,
      late: attendance.filter((a) => a.status === "late").length
    },
    school: {
      students: students.length,
      feesTotal: sum(students, "feesTotal"),
      feesPaid: sum(students, "feesPaid"),
      averageGrade: grades.length ? Math.round(grades.reduce((a, g) => a + (g.score / (g.maxScore || 100)) * 100, 0) / grades.length * 10) / 10 : 0
    }
  };
  if (req.query.format === "csv") {
    const rows = [
      ["section", "metric", "value"],
      ["sales", "total", summary.sales.total],
      ["purchases", "total", summary.purchases.total],
      ["expenses", "total", summary.expenses.total],
      ["revenues", "total", summary.revenues.total],
      ["fees", "total", summary.fees.total],
      ["profit", "net", summary.profit],
      ["inventory", "value", summary.inventory.value],
      ["payroll", "net", summary.payroll.net]
    ];
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    return res.send(rows.map((r) => r.join(",")).join("\n"));
  }
  res.json(summary);
});

app.put("/api/settings", requireDb, auth, requireRole(["admin"]), async (req, res) => {
  const settings = cleanBody("settings", req.body);
  delete settings.id;
  await models.settings.updateOne({ _id: "settings" }, { $set: { ...settings, _id: "settings" } }, { upsert: true });
  res.json({ settings: await getSettings() });
});

app.post("/api/admin/reset", requireDb, auth, requireRole(["admin"]), async (req, res) => {
  await resetDatabase();
  res.json({ ok: true, message: "Demo data reset" });
});

app.post("/api/admin/import", requireDb, auth, requireRole(["admin"]), async (req, res) => {
  if (!req.body || !Array.isArray(req.body.products) || !req.body.settings) {
    return res.status(400).json({ error: "Invalid backup file" });
  }
  await importDatabase(req.body);
  res.json({ ok: true, message: "Backup imported" });
});

function collectionGuard(req, res, next) {
  if (!COLLECTIONS.includes(req.params.collection)) {
    return res.status(404).json({ error: "Unknown collection" });
  }
  if (req.params.collection === "users" && req.user.role !== "admin") {
    return res.status(403).json({ error: "Users are admin only" });
  }
  next();
}

app.get("/api/:collection", requireDb, auth, collectionGuard, async (req, res) => {
  const collection = req.params.collection;
  const docs = await models[collection].find({}).sort({ createdAt: -1 });
  let rows = docs.map((d) => d.toJSON());
  const q = String(req.query.q || "").trim().toLowerCase();
  if (q) rows = rows.filter((r) => JSON.stringify(r).toLowerCase().includes(q));
  const offset = Math.max(0, Number(req.query.offset) || 0);
  const limit = Number(req.query.limit) || 0;
  if (limit > 0) rows = rows.slice(offset, offset + limit);
  res.json(rows);
});

app.get("/api/:collection/:id", requireDb, auth, collectionGuard, async (req, res) => {
  const doc = await models[req.params.collection].findById(req.params.id);
  if (!doc) return res.status(404).json({ error: "Not found" });
  res.json(doc.toJSON());
});

app.post("/api/:collection", requireDb, auth, collectionGuard, async (req, res) => {
  const collection = req.params.collection;
  const body = cleanBody(collection, req.body);
  const id = body.id || newId(collection);
  delete body.id;
  const doc = computeDerived(collection, { ...body, _id: id });
  if (collection === "users") {
    if (!doc.email || !doc.password) return res.status(400).json({ error: "Email and password are required" });
    const exists = await models.users.findOne({ email: String(doc.email).toLowerCase() });
    if (exists) return res.status(409).json({ error: "Email already registered" });
    doc.email = String(doc.email).toLowerCase();
    doc.passwordHash = await bcrypt.hash(doc.password, 10);
    delete doc.password;
  }
  if (collection === "users" && doc.avatar && String(doc.avatar).length > 280000) {
    return res.status(400).json({ error: "Avatar image is too large" });
  }
  const created = await models[collection].create(doc);
  if (collection === "sales" || collection === "purchases") await applyInvoice(collection, created.toObject(), 1);
  if (collection === "sales") {
    callMeBotAlert("ERP: new sales invoice " + created.number + " total " + created.total);
    for (const item of created.items || []) {
      const product = await models.products.findById(item.productId).lean();
      if (product && (product.stock || 0) <= 5) {
        callMeBotAlert("ERP: low stock " + product.name + " remaining " + product.stock);
      }
    }
  }
  if (collection === "fees") await adjustStudentFees(created.studentId, created.amount || 0);
  if (collection === "stockMovements") await adjustProductStock(created.productId, created.qty || 0);
  res.status(201).json(created.toJSON());
});

async function updateHandler(req, res) {
  const collection = req.params.collection;
  const existing = await models[collection].findById(req.params.id);
  if (!existing) return res.status(404).json({ error: "Not found" });
  const old = existing.toObject();
  const body = cleanBody(collection, req.body);
  delete body.id;
  const merged = computeDerived(collection, { ...old, ...body, _id: old._id });
  if (collection === "users") {
    if (merged.email) {
      const dup = await models.users.findOne({ email: String(merged.email).toLowerCase(), _id: { $ne: old._id } });
      if (dup) return res.status(409).json({ error: "Email already registered" });
      merged.email = String(merged.email).toLowerCase();
    }
    if (body.password) merged.passwordHash = await bcrypt.hash(body.password, 10);
    delete merged.password;
  }
  if (collection === "sales" || collection === "purchases") await applyInvoice(collection, old, -1);
  if (collection === "fees") await adjustStudentFees(old.studentId, -(old.amount || 0));
  if (collection === "stockMovements") await adjustProductStock(old.productId, -(old.qty || 0));
  Object.assign(existing, merged);
  await existing.save();
  if (collection === "sales" || collection === "purchases") await applyInvoice(collection, existing.toObject(), 1);
  if (collection === "fees") await adjustStudentFees(existing.studentId, existing.amount || 0);
  if (collection === "stockMovements") await adjustProductStock(existing.productId, existing.qty || 0);
  res.json(existing.toJSON());
}

app.put("/api/:collection/:id", requireDb, auth, collectionGuard, updateHandler);
app.patch("/api/:collection/:id", requireDb, auth, collectionGuard, updateHandler);

app.delete("/api/:collection/:id", requireDb, auth, collectionGuard, requireRole(["admin", "manager"]), async (req, res) => {
  const collection = req.params.collection;
  const existing = await models[collection].findById(req.params.id);
  if (!existing) return res.status(404).json({ error: "Not found" });
  if (collection === "users" && existing._id === req.user.id) {
    return res.status(400).json({ error: "You cannot delete your own account" });
  }
  const old = existing.toObject();
  if (collection === "sales" || collection === "purchases") await applyInvoice(collection, old, -1);
  if (collection === "fees") await adjustStudentFees(old.studentId, -(old.amount || 0));
  if (collection === "stockMovements") await adjustProductStock(old.productId, -(old.qty || 0));
  await existing.deleteOne();
  res.json({ ok: true, id: req.params.id });
});

app.use((req, res) => res.status(404).json({ error: "Not found" }));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: err.message || "Server error" });
});

if (require.main === module) {
  const port = process.env.PORT || 4000;
  app.listen(port, () => console.log("ERP backend listening on port " + port));
}

module.exports = app;
module.exports.connectDb = connectDb;
