const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const nodemailer = require("nodemailer");
const { models, COLLECTIONS } = require("./models");
const { seedIfEmpty, resetCompanyData, importCompanyData } = require("./seed");
const { MODULES, ACTIVITY_MODULES, COMPANY_ROLES, can, permissionsFor } = require("./permissions");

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
    id: user._id, companyId: user.companyId || "", name: user.name, email: user.email,
    role: user.role, phone: user.phone || "", avatar: user.avatar || "",
    title: user.title || "", department: user.department || ""
  };
}

function publicCompany(company) {
  if (!company) return null;
  const c = company.toJSON ? company.toJSON() : { ...company, id: company._id };
  delete c._id;
  c.enabledModules = c.enabledModules && c.enabledModules.length
    ? c.enabledModules
    : (ACTIVITY_MODULES[c.activity] || ACTIVITY_MODULES.all);
  return c;
}

function companyBlocked(company) {
  if (!company) return "Company not found";
  if (company.subscriptionStatus === "suspended") {
    return "تم إيقاف اشتراك شركتك مؤقتاً، تواصل مع إدارة المنصة / Your company subscription is suspended, contact the platform admin";
  }
  if (company.subscriptionStatus === "expired") {
    return "انتهى اشتراك شركتك، تواصل مع إدارة المنصة للتجديد / Your company subscription has expired, contact the platform admin to renew";
  }
  if (company.subscriptionEndsAt && company.subscriptionEndsAt < new Date().toISOString().slice(0, 10)) {
    return "انتهى اشتراك شركتك، تواصل مع إدارة المنصة للتجديد / Your company subscription has expired, contact the platform admin to renew";
  }
  return "";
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

async function auth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return res.status(401).json({ error: "Missing token" });
  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
  const user = await models.users.findById(payload.id).lean();
  if (!user) return res.status(401).json({ error: "User no longer exists" });
  req.user = publicUser(user);
  req.company = null;
  if (user.role !== "superadmin") {
    const company = await models.companies.findById(user.companyId).lean();
    const blocked = companyBlocked(company);
    if (blocked) return res.status(403).json({ error: blocked, code: "company_blocked" });
    req.company = publicCompany(company);
  }
  next();
}

function requireRole(roles) {
  return function (req, res, next) {
    if (!roles.includes(req.user.role)) return res.status(403).json({ error: "Forbidden for role " + req.user.role });
    next();
  };
}

function requirePermission(module, action) {
  return function (req, res, next) {
    if (!can(req.user.role, module, action)) {
      return res.status(403).json({ error: "Forbidden: role " + req.user.role + " cannot " + action + " " + module });
    }
    if (req.company && module !== "dashboard" && module !== "activity" &&
        !(req.company.enabledModules || []).includes(module)) {
      return res.status(403).json({ error: "Module " + module + " is not enabled for your company" });
    }
    next();
  };
}

function newId(collection) {
  return collection.slice(0, 3) + "-" + Date.now().toString(36) + Math.floor(Math.random() * 99999);
}

function cleanBody(collection, body) {
  const doc = { ...(body || {}) };
  delete doc._id;
  delete doc.companyId;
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

async function getSettings(companyId) {
  if (!companyId) {
    return { companyName: "منصة ERP لإدارة الشركات", currency: "EGP", taxRate: 14, theme: "dark", whatsapp: "", logo: "", primaryColor: "#14b8a6" };
  }
  const company = await models.companies.findById(companyId).lean();
  const doc = await models.settings.findOne({ companyId }).lean();
  const base = {
    companyName: company ? company.name : "شركة",
    currency: company && company.currency ? company.currency : "EGP",
    taxRate: 14, theme: "dark", whatsapp: company ? company.phone || "" : "",
    logo: company ? company.logo || "" : "",
    primaryColor: company ? company.primaryColor || "#14b8a6" : "#14b8a6"
  };
  if (!doc) return { ...base, companyId };
  const { _id, createdAt, updatedAt, ...settings } = doc;
  return { ...base, ...settings, companyId };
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
  res.json({ settings: await getSettings("") });
});

app.post("/api/auth/login", requireDb, async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  const user = await models.users.findOne({ email }).lean();
  if (!user || !(await bcrypt.compare(password, user.passwordHash || ""))) {
    return res.status(401).json({ error: "Invalid email or password" });
  }
  let company = null;
  if (user.role !== "superadmin") {
    const companyDoc = await models.companies.findById(user.companyId).lean();
    const blocked = companyBlocked(companyDoc);
    if (blocked) return res.status(403).json({ error: blocked, code: "company_blocked" });
    company = publicCompany(companyDoc);
  }
  const payload = publicUser(user);
  const token = jwt.sign(payload, JWT_SECRET, { expiresIn: "7d" });
  res.json({ token, user: payload, company, permissions: permissionsFor(user.role) });
});

app.get("/api/auth/me", requireDb, auth, async (req, res) => {
  res.json({ user: req.user, company: req.company, permissions: permissionsFor(req.user.role) });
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
  res.json({ user: publicUser(user.toObject()), company: req.company });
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

async function companyStats(company) {
  const id = company._id || company.id;
  const [users, products, customers, employees, students, sales] = await Promise.all([
    models.users.countDocuments({ companyId: id }),
    models.products.countDocuments({ companyId: id }),
    models.customers.countDocuments({ companyId: id }),
    models.employees.countDocuments({ companyId: id }),
    models.students.countDocuments({ companyId: id }),
    models.sales.countDocuments({ companyId: id })
  ]);
  return { ...publicCompany(company), stats: { users, products, customers, employees, students, sales } };
}

app.get("/api/platform/companies", requireDb, auth, requireRole(["superadmin"]), async (req, res) => {
  const companies = await models.companies.find({}).sort({ createdAt: 1 }).lean();
  const rows = [];
  for (const company of companies) rows.push(await companyStats(company));
  res.json(rows);
});

app.get("/api/platform/stats", requireDb, auth, requireRole(["superadmin"]), async (req, res) => {
  const companies = await models.companies.find({}).lean();
  const rows = [];
  for (const company of companies) rows.push(await companyStats(company));
  res.json({
    companies: rows.length,
    active: rows.filter((c) => c.subscriptionStatus === "active").length,
    trial: rows.filter((c) => c.subscriptionStatus === "trial").length,
    suspended: rows.filter((c) => c.subscriptionStatus === "suspended").length,
    users: rows.reduce((a, c) => a + c.stats.users, 0),
    byActivity: rows.reduce((acc, c) => { acc[c.activity] = (acc[c.activity] || 0) + 1; return acc; }, {}),
    byPlan: rows.reduce((acc, c) => { acc[c.plan] = (acc[c.plan] || 0) + 1; return acc; }, {}),
    rows
  });
});

function cleanCompanyBody(body, existing) {
  const doc = { ...(body || {}) };
  delete doc._id;
  delete doc.id;
  delete doc.stats;
  delete doc.adminName;
  delete doc.adminEmail;
  delete doc.adminPassword;
  if (doc.name !== undefined) doc.name = String(doc.name || "").trim();
  if (doc.slug !== undefined) {
    doc.slug = String(doc.slug || "").trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
  }
  if (!doc.slug && doc.name && !existing) {
    doc.slug = "company-" + Date.now().toString(36);
  }
  if (doc.activity && !ACTIVITY_MODULES[doc.activity]) doc.activity = "all";
  if (!Array.isArray(doc.enabledModules) || !doc.enabledModules.length) {
    if (!existing || doc.activity) doc.enabledModules = ACTIVITY_MODULES[doc.activity || (existing && existing.activity) || "all"];
  } else {
    doc.enabledModules = doc.enabledModules.filter((m) => MODULES.includes(m) && m !== "platform");
    if (!doc.enabledModules.includes("dashboard")) doc.enabledModules.unshift("dashboard");
  }
  if (doc.plan && !["free", "basic", "pro", "enterprise"].includes(doc.plan)) doc.plan = "basic";
  if (doc.subscriptionStatus && !["active", "trial", "suspended", "expired"].includes(doc.subscriptionStatus)) {
    doc.subscriptionStatus = "active";
  }
  if (doc.seatLimit !== undefined) doc.seatLimit = Math.max(1, Number(doc.seatLimit) || 10);
  if (doc.logo && String(doc.logo).length > 280000) throw new Error("Logo image is too large");
  return doc;
}

app.post("/api/platform/companies", requireDb, auth, requireRole(["superadmin"]), async (req, res) => {
  const body = req.body || {};
  if (!String(body.name || "").trim()) return res.status(400).json({ error: "Company name is required" });
  if (!String(body.adminEmail || "").trim() || !String(body.adminPassword || "")) {
    return res.status(400).json({ error: "Company admin email and password are required" });
  }
  if (String(body.adminPassword).length < 6) return res.status(400).json({ error: "Admin password must be at least 6 characters" });
  const adminEmail = String(body.adminEmail).trim().toLowerCase();
  if (await models.users.findOne({ email: adminEmail })) {
    return res.status(409).json({ error: "Admin email already registered" });
  }
  let doc;
  try { doc = cleanCompanyBody(body, null); } catch (err) { return res.status(400).json({ error: err.message }); }
  if (await models.companies.findOne({ slug: doc.slug })) {
    return res.status(409).json({ error: "Company slug already exists" });
  }
  const companyId = body.id && /^[a-zA-Z0-9-]+$/.test(body.id) ? body.id : newId("comp");
  if (await models.companies.findById(companyId)) return res.status(409).json({ error: "Company id already exists" });
  const company = await models.companies.create({
    _id: companyId,
    name: doc.name,
    slug: doc.slug,
    logo: doc.logo || "",
    primaryColor: doc.primaryColor || "#14b8a6",
    activity: doc.activity || "all",
    enabledModules: doc.enabledModules,
    plan: doc.plan || "basic",
    seatLimit: doc.seatLimit || 10,
    subscriptionStatus: doc.subscriptionStatus || "trial",
    subscriptionEndsAt: doc.subscriptionEndsAt || "",
    currency: doc.currency || "EGP",
    phone: doc.phone || "",
    email: doc.email || adminEmail,
    address: doc.address || "",
    createdBy: req.user.email
  });
  await models.settings.create({
    _id: companyId, companyId, companyName: company.name, currency: company.currency,
    taxRate: 14, theme: "dark", whatsapp: company.phone || "",
    logo: company.logo || "", primaryColor: company.primaryColor
  });
  const admin = await models.users.create({
    _id: newId("usr"), companyId, name: String(body.adminName || "مدير الشركة").trim(),
    email: adminEmail, passwordHash: await bcrypt.hash(String(body.adminPassword), 10),
    role: "admin", phone: "", avatar: "", title: "مدير الشركة", department: "الإدارة"
  });
  res.status(201).json({ company: await companyStats(company.toObject()), admin: publicUser(admin.toObject()) });
});

app.put("/api/platform/companies/:id", requireDb, auth, requireRole(["superadmin"]), async (req, res) => {
  const company = await models.companies.findById(req.params.id);
  if (!company) return res.status(404).json({ error: "Company not found" });
  let doc;
  try { doc = cleanCompanyBody(req.body, company.toObject()); } catch (err) { return res.status(400).json({ error: err.message }); }
  if (doc.slug && doc.slug !== company.slug && await models.companies.findOne({ slug: doc.slug })) {
    return res.status(409).json({ error: "Company slug already exists" });
  }
  Object.assign(company, doc);
  await company.save();
  await models.settings.updateOne(
    { companyId: company._id },
    { $set: { companyName: company.name, currency: company.currency, whatsapp: company.phone || "", logo: company.logo || "", primaryColor: company.primaryColor || "#14b8a6" } },
    { upsert: false }
  );
  res.json({ company: await companyStats(company.toObject()) });
});

app.patch("/api/platform/companies/:id", requireDb, auth, requireRole(["superadmin"]), async (req, res) => {
  req.method = "PUT";
  const company = await models.companies.findById(req.params.id);
  if (!company) return res.status(404).json({ error: "Company not found" });
  let doc;
  try { doc = cleanCompanyBody(req.body, company.toObject()); } catch (err) { return res.status(400).json({ error: err.message }); }
  Object.assign(company, doc);
  await company.save();
  res.json({ company: await companyStats(company.toObject()) });
});

app.delete("/api/platform/companies/:id", requireDb, auth, requireRole(["superadmin"]), async (req, res) => {
  const company = await models.companies.findById(req.params.id);
  if (!company) return res.status(404).json({ error: "Company not found" });
  for (const collection of COLLECTIONS) {
    await models[collection].deleteMany({ companyId: company._id });
  }
  await models.settings.deleteMany({ companyId: company._id });
  await company.deleteOne();
  res.json({ ok: true, id: req.params.id });
});

app.get("/api/bootstrap", requireDb, auth, async (req, res) => {
  if (req.user.role === "superadmin") {
    const companies = await models.companies.find({}).sort({ createdAt: 1 }).lean();
    const rows = [];
    for (const company of companies) rows.push(await companyStats(company));
    const data = { settings: await getSettings(""), company: null, companies: rows, permissions: permissionsFor(req.user.role), user: req.user };
    COLLECTIONS.forEach((c) => { data[c] = c === "users" ? [req.user] : []; });
    return res.json(data);
  }
  const data = {
    settings: await getSettings(req.user.companyId),
    company: req.company,
    companies: [req.company],
    permissions: permissionsFor(req.user.role),
    user: req.user
  };
  for (const collection of COLLECTIONS) {
    if (!can(req.user.role, collection, "view") ||
        (collection !== "activity" && !(req.company.enabledModules || []).includes(collection))) {
      data[collection] = collection === "users" ? [req.user] : [];
      continue;
    }
    if (collection === "users" && req.user.role !== "admin") {
      data.users = [req.user];
      continue;
    }
    const docs = await models[collection].find({ companyId: req.user.companyId }).sort({ createdAt: -1 });
    data[collection] = docs.map((d) => d.toJSON());
  }
  res.json(data);
});

async function scopedDoc(collection, id, companyId) {
  if (!id) return null;
  return models[collection].findOne({ _id: id, companyId });
}

async function adjustProductStock(productId, delta, companyId) {
  const product = await scopedDoc("products", productId, companyId);
  if (!product) return;
  product.stock = Math.max(0, (product.stock || 0) + delta);
  await product.save();
}

async function addMovement(productId, type, qty, date, ref, note, companyId) {
  await models.stockMovements.create({
    _id: newId("mov"), companyId, productId, type, qty,
    date: date || new Date().toISOString().slice(0, 10), ref: ref || "", note: note || ""
  });
}

async function applyInvoice(kind, inv, direction) {
  const isSales = kind === "sales";
  const companyId = inv.companyId;
  for (const item of inv.items || []) {
    if (!item.productId) continue;
    const delta = (isSales ? -item.qty : item.qty) * direction;
    await adjustProductStock(item.productId, delta, companyId);
    await addMovement(
      item.productId,
      direction > 0 ? (isSales ? "بيع" : "شراء") : "تسوية",
      delta, inv.date, inv.number,
      (direction > 0 ? (isSales ? "فاتورة بيع " : "فاتورة شراء ") : "إلغاء فاتورة ") + inv.number,
      companyId
    );
  }
  const partnerCollection = isSales ? "customers" : "suppliers";
  const partnerId = isSales ? inv.customerId : inv.supplierId;
  if (partnerId) {
    const partner = await scopedDoc(partnerCollection, partnerId, companyId);
    if (partner) {
      const owed = inv.status === "pending" ? (inv.total || 0) : 0;
      partner.balance = Math.max(0, (partner.balance || 0) + owed * direction);
      await partner.save();
    }
  }
}

async function adjustStudentFees(studentId, delta, companyId) {
  const student = await scopedDoc("students", studentId, companyId);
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

async function validateReferences(collection, doc, companyId) {
  const refs = {
    products: [["categoryId", "categories"], ["warehouseId", "warehouses"]],
    stockMovements: [["productId", "products"]],
    sales: [["customerId", "customers"]],
    purchases: [["supplierId", "suppliers"]],
    employees: [["departmentId", "departments"]],
    attendance: [["employeeId", "employees"]],
    payroll: [["employeeId", "employees"]],
    tasks: [["assigneeId", "employees"], ["projectId", "projects"]],
    students: [["classId", "classes"]],
    grades: [["studentId", "students"]],
    fees: [["studentId", "students"]]
  }[collection] || [];
  for (const [field, target] of refs) {
    if (doc[field]) {
      const found = await scopedDoc(target, doc[field], companyId);
      if (!found) return field + " does not belong to your company";
    }
  }
  if (collection === "sales" || collection === "purchases") {
    for (const item of doc.items || []) {
      if (item.productId && !(await scopedDoc("products", item.productId, companyId))) {
        return "Invoice item product does not belong to your company";
      }
    }
  }
  return "";
}

app.get("/api/dashboard", requireDb, auth, requirePermission("dashboard", "view"), async (req, res) => {
  if (req.user.role === "superadmin") {
    const companies = await models.companies.find({}).lean();
    const rows = [];
    for (const company of companies) rows.push(await companyStats(company));
    return res.json({ platform: true, companies: rows.length, users: rows.reduce((a, c) => a + c.stats.users, 0), rows });
  }
  const companyId = req.user.companyId;
  const [sales, purchases, products, customers, employees, students, expenses, revenues, fees, payroll] =
    await Promise.all(["sales", "purchases", "products", "customers", "employees", "students", "expenses", "revenues", "fees", "payroll"]
      .map((c) => models[c].find({ companyId }).lean()));
  const sum = (rows, key) => rows.reduce((a, r) => a + (r[key] || 0), 0);
  const salesTotal = sum(sales, "total");
  const purchasesTotal = sum(purchases, "total");
  const expensesTotal = sum(expenses, "amount");
  const revenuesTotal = sum(revenues, "amount");
  const feesTotal = sum(fees, "amount");
  res.json({
    companyId,
    sales: salesTotal, purchases: purchasesTotal, expenses: expensesTotal,
    revenues: revenuesTotal, fees: feesTotal,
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

app.get("/api/reports/summary", requireDb, auth, requirePermission("reports", "view"), async (req, res) => {
  const companyId = req.user.companyId;
  const from = req.query.from || "";
  const to = req.query.to || "";
  const inRange = (row) => (!from || (row.date || "") >= from) && (!to || (row.date || "") <= to);
  const load = async (c) => (await models[c].find({ companyId }).lean()).filter(inRange);
  const [sales, purchases, expenses, revenues, fees, attendance] =
    await Promise.all(["sales", "purchases", "expenses", "revenues", "fees", "attendance"].map(load));
  const [products, payroll, students, grades] =
    await Promise.all(["products", "payroll", "students", "grades"].map((c) => models[c].find({ companyId }).lean()));
  const sum = (rows, key) => rows.reduce((a, r) => a + (r[key] || 0), 0);
  const summary = {
    companyId, from, to,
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

app.put("/api/settings", requireDb, auth, requirePermission("settings", "edit"), async (req, res) => {
  const settings = cleanBody("settings", req.body);
  delete settings.id;
  if (settings.logo && String(settings.logo).length > 280000) {
    return res.status(400).json({ error: "Logo image is too large" });
  }
  await models.settings.updateOne(
    { _id: req.user.companyId },
    { $set: { ...settings, _id: req.user.companyId, companyId: req.user.companyId } },
    { upsert: true }
  );
  const companyUpdate = {};
  if (settings.companyName) companyUpdate.name = settings.companyName;
  if (settings.currency) companyUpdate.currency = settings.currency;
  if (settings.whatsapp !== undefined) companyUpdate.phone = settings.whatsapp;
  if (settings.logo !== undefined) companyUpdate.logo = settings.logo;
  if (settings.primaryColor) companyUpdate.primaryColor = settings.primaryColor;
  if (Object.keys(companyUpdate).length) {
    await models.companies.updateOne({ _id: req.user.companyId }, { $set: companyUpdate });
  }
  const company = await models.companies.findById(req.user.companyId).lean();
  res.json({ settings: await getSettings(req.user.companyId), company: publicCompany(company) });
});

app.post("/api/admin/reset", requireDb, auth, requireRole(["admin"]), async (req, res) => {
  await resetCompanyData(req.user.companyId);
  res.json({ ok: true, message: "Company demo data reset" });
});

app.post("/api/admin/import", requireDb, auth, requireRole(["admin"]), async (req, res) => {
  if (!req.body || !Array.isArray(req.body.products) || !req.body.settings) {
    return res.status(400).json({ error: "Invalid backup file" });
  }
  const seatLimit = req.company.seatLimit || 100;
  if (Array.isArray(req.body.users) && req.body.users.length > seatLimit) {
    return res.status(403).json({ error: "Backup users exceed your seat limit (" + seatLimit + ")" });
  }
  await importCompanyData(req.user.companyId, req.body);
  res.json({ ok: true, message: "Backup imported into your company" });
});

function collectionGuard(action) {
  return function (req, res, next) {
    const collection = req.params.collection;
    if (!COLLECTIONS.includes(collection)) {
      return res.status(404).json({ error: "Unknown collection" });
    }
    if (req.user.role === "superadmin") {
      return res.status(403).json({ error: "Super admin uses platform endpoints" });
    }
    if (!can(req.user.role, collection, action)) {
      return res.status(403).json({ error: "Forbidden: role " + req.user.role + " cannot " + action + " " + collection });
    }
    if (collection !== "activity" && !(req.company.enabledModules || []).includes(collection)) {
      return res.status(403).json({ error: "Module " + collection + " is not enabled for your company" });
    }
    next();
  };
}

app.get("/api/:collection", requireDb, auth, collectionGuard("view"), async (req, res) => {
  const collection = req.params.collection;
  const docs = await models[collection].find({ companyId: req.user.companyId }).sort({ createdAt: -1 });
  let rows = docs.map((d) => d.toJSON());
  const q = String(req.query.q || "").trim().toLowerCase();
  if (q) rows = rows.filter((r) => JSON.stringify(r).toLowerCase().includes(q));
  const offset = Math.max(0, Number(req.query.offset) || 0);
  const limit = Number(req.query.limit) || 0;
  if (limit > 0) rows = rows.slice(offset, offset + limit);
  res.json(rows);
});

app.get("/api/:collection/:id", requireDb, auth, collectionGuard("view"), async (req, res) => {
  const doc = await scopedDoc(req.params.collection, req.params.id, req.user.companyId);
  if (!doc) return res.status(404).json({ error: "Not found" });
  res.json(doc.toJSON());
});

app.post("/api/:collection", requireDb, auth, collectionGuard("create"), async (req, res) => {
  const collection = req.params.collection;
  const body = cleanBody(collection, req.body);
  const id = body.id || newId(collection);
  delete body.id;
  if (await models[collection].findById(id)) {
    return res.status(409).json({ error: "Record id already exists" });
  }
  const doc = computeDerived(collection, { ...body, _id: id, companyId: req.user.companyId });
  const refError = await validateReferences(collection, doc, req.user.companyId);
  if (refError) return res.status(400).json({ error: refError });
  if (collection === "users") {
    if (!doc.email || !doc.password) return res.status(400).json({ error: "Email and password are required" });
    if (!COMPANY_ROLES.includes(doc.role)) return res.status(400).json({ error: "Invalid company role" });
    const exists = await models.users.findOne({ email: String(doc.email).toLowerCase() });
    if (exists) return res.status(409).json({ error: "Email already registered" });
    const seats = await models.users.countDocuments({ companyId: req.user.companyId });
    if (seats >= (req.company.seatLimit || 100)) {
      return res.status(403).json({ error: "Seat limit reached for your plan (" + req.company.seatLimit + ")" });
    }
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
    callMeBotAlert("ERP " + req.company.name + ": new sales invoice " + created.number + " total " + created.total);
    for (const item of created.items || []) {
      if (!item.productId) continue;
      const product = await scopedDoc("products", item.productId, req.user.companyId);
      if (product && (product.stock || 0) <= 5) {
        callMeBotAlert("ERP " + req.company.name + ": low stock " + product.name + " remaining " + product.stock);
      }
    }
  }
  if (collection === "fees") await adjustStudentFees(created.studentId, created.amount || 0, req.user.companyId);
  if (collection === "stockMovements") await adjustProductStock(created.productId, created.qty || 0, req.user.companyId);
  res.status(201).json(created.toJSON());
});

async function updateHandler(req, res) {
  const collection = req.params.collection;
  const existing = await scopedDoc(collection, req.params.id, req.user.companyId);
  if (!existing) return res.status(404).json({ error: "Not found" });
  const old = existing.toObject();
  const body = cleanBody(collection, req.body);
  delete body.id;
  const merged = computeDerived(collection, { ...old, ...body, _id: old._id, companyId: req.user.companyId });
  const refError = await validateReferences(collection, merged, req.user.companyId);
  if (refError) return res.status(400).json({ error: refError });
  if (collection === "users") {
    if (!COMPANY_ROLES.includes(merged.role)) return res.status(400).json({ error: "Invalid company role" });
    if (existing._id === req.user.id && merged.role !== old.role) {
      return res.status(400).json({ error: "You cannot change your own role" });
    }
    if (merged.email) {
      const dup = await models.users.findOne({ email: String(merged.email).toLowerCase(), _id: { $ne: old._id } });
      if (dup) return res.status(409).json({ error: "Email already registered" });
      merged.email = String(merged.email).toLowerCase();
    }
    if (body.password) merged.passwordHash = await bcrypt.hash(body.password, 10);
    delete merged.password;
  }
  if (collection === "sales" || collection === "purchases") await applyInvoice(collection, old, -1);
  if (collection === "fees") await adjustStudentFees(old.studentId, -(old.amount || 0), req.user.companyId);
  if (collection === "stockMovements") await adjustProductStock(old.productId, -(old.qty || 0), req.user.companyId);
  Object.assign(existing, merged);
  await existing.save();
  if (collection === "sales" || collection === "purchases") await applyInvoice(collection, existing.toObject(), 1);
  if (collection === "fees") await adjustStudentFees(existing.studentId, existing.amount || 0, req.user.companyId);
  if (collection === "stockMovements") await adjustProductStock(existing.productId, existing.qty || 0, req.user.companyId);
  res.json(existing.toJSON());
}

app.put("/api/:collection/:id", requireDb, auth, collectionGuard("edit"), updateHandler);
app.patch("/api/:collection/:id", requireDb, auth, collectionGuard("edit"), updateHandler);

app.delete("/api/:collection/:id", requireDb, auth, collectionGuard("delete"), async (req, res) => {
  const collection = req.params.collection;
  const existing = await scopedDoc(collection, req.params.id, req.user.companyId);
  if (!existing) return res.status(404).json({ error: "Not found" });
  if (collection === "users" && existing._id === req.user.id) {
    return res.status(400).json({ error: "You cannot delete your own account" });
  }
  const old = existing.toObject();
  if (collection === "sales" || collection === "purchases") await applyInvoice(collection, old, -1);
  if (collection === "fees") await adjustStudentFees(old.studentId, -(old.amount || 0), req.user.companyId);
  if (collection === "stockMovements") await adjustProductStock(old.productId, -(old.qty || 0), req.user.companyId);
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
