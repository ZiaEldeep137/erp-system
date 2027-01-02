const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const nodemailer = require("nodemailer");
const { models, COLLECTIONS } = require("./models");
const { seedIfEmpty, resetCompanyData, importCompanyData } = require("./seed");
const { MODULES, ACTIONS, ACTIVITIES, ACTIVITY_MODULES, COMPANY_ROLES, can, canCapability, canReport, allowedReports, REPORT_TYPES, sanitizeCustomPermissions, effectivePermissions, catalog } = require("./permissions");
const { ensureChart, syncJournalForSource, removeJournalForSource, accountBalances, buildEntry, nextEntryNumber, newEntryId, round2 } = require("./accounting");
const { zatcaQrBase64, assistantAnswer, normalizePunch } = require("./features");
const QRCode = require("qrcode");

// Collections whose permission module differs from the collection name.
const COLLECTION_MODULE = { posShifts: "pos", fpDevices: "fingerprint" };
function moduleForCollection(collection) { return COLLECTION_MODULE[collection] || collection; }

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
    role: user.role, customPermissions: sanitizeCustomPermissions(user.customPermissions),
    phone: user.phone || "", avatar: user.avatar || "",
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
  const activity = ACTIVITIES[c.activity] || ACTIVITIES.all;
  c.activityLabelAr = activity.labelAr;
  c.activityLabelEn = activity.labelEn;
  c.activityIcon = activity.icon;
  c.suggestedRoles = activity.suggestedRoles;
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
  req.effective = effectivePermissions(req.user, req.company);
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
    if (req.company && !(req.company.enabledModules || []).includes(module)) {
      return res.status(403).json({ error: "Module " + module + " is not enabled for your company" });
    }
    if (!can(req.user, module, action, req.company)) {
      return res.status(403).json({ error: "Forbidden: you cannot " + action + " " + module });
    }
    next();
  };
}

function requireCapability(capability) {
  return function (req, res, next) {
    if (!canCapability(req.user, capability, req.company)) {
      return res.status(403).json({ error: "Forbidden: missing capability " + capability });
    }
    next();
  };
}

function permissionPayload(user, company) {
  const effective = effectivePermissions(user, company);
  return {
    permissions: effective.modules,
    effectivePermissions: effective,
    capabilities: effective.capabilities,
    allowedReports: allowedReports(user, company),
    catalog: catalog()
  };
}

function maskDoc(collection, doc, req) {
  const out = doc && doc.toJSON ? doc.toJSON() : { ...(doc || {}) };
  if (out._id && !out.id) out.id = out._id;
  delete out._id;
  delete out.passwordHash;
  delete out.password;
  delete out.resetTokenHash;
  delete out.resetTokenExpires;
  if (collection === "users") out.customPermissions = sanitizeCustomPermissions(out.customPermissions);
  if (collection === "employees" && !canCapability(req.user, "employees.view_salary", req.company) &&
      !canCapability(req.user, "payroll.view_salaries", req.company)) delete out.salary;
  if (collection === "teachers" && !canCapability(req.user, "payroll.view_salaries", req.company)) delete out.salary;
  if (collection === "products" && !canCapability(req.user, "sales.view_cost", req.company)) delete out.cost;
  if (collection === "payroll" && !canCapability(req.user, "payroll.view_salaries", req.company)) {
    delete out.base;
    delete out.bonus;
    delete out.deductions;
    delete out.net;
  }
  return out;
}

function grantExcess(actor, targetUser, company) {
  const actorEff = effectivePermissions(actor, company);
  const targetEff = effectivePermissions(targetUser, company);
  const modules = [];
  const capabilities = [];
  for (const [module, actions] of Object.entries(targetEff.modules)) {
    for (const action of actions) {
      if (!(actorEff.modules[module] || []).includes(action)) modules.push(module + "." + action);
    }
  }
  for (const [cap, allowed] of Object.entries(targetEff.capabilities)) {
    if (allowed && !actorEff.capabilities[cap]) capabilities.push(cap);
  }
  const reports = [];
  for (const [type, allowed] of Object.entries(targetEff.reports || {})) {
    if (allowed && !(actorEff.reports || {})[type]) reports.push("reports." + type);
  }
  return { modules, capabilities, reports, actorEff, targetEff };
}

function clampToActor(actor, targetUser, company) {
  const excess = grantExcess(actor, targetUser, company);
  const custom = sanitizeCustomPermissions(targetUser.customPermissions) || { modules: {}, capabilities: {} };
  for (const item of excess.modules) {
    const [module, action] = item.split(".");
    custom.modules[module] = custom.modules[module] || {};
    custom.modules[module][action] = false;
  }
  for (const cap of excess.capabilities) custom.capabilities[cap] = false;
  custom.reports = custom.reports || {};
  for (const item of excess.reports || []) custom.reports[item.replace("reports.", "")] = false;
  return sanitizeCustomPermissions(custom);
}

function validateUserManagement(req, oldUser, merged, explicitCustom) {
  const actor = req.user;
  if (actor.role === "superadmin") return "";
  if (!canCapability(actor, "users.manage", req.company)) return "Forbidden: missing capability users.manage";
  if (merged.role === "superadmin") return "You cannot create or promote a superadmin account";
  if (actor.role === "manager") {
    if (oldUser && ["admin", "superadmin"].includes(oldUser.role)) {
      return "Manager cannot edit admin or superadmin accounts";
    }
    if (merged.role === "admin") return "Manager cannot create or promote admin accounts";
  }
  if (oldUser && oldUser._id === actor.id &&
      (merged.role !== oldUser.role ||
       JSON.stringify(sanitizeCustomPermissions(merged.customPermissions)) !==
       JSON.stringify(sanitizeCustomPermissions(oldUser.customPermissions)))) {
    return "You cannot change your own role or permissions";
  }
  if (actor.role === "manager") {
    const excess = grantExcess(actor, merged, req.company);
    if ((excess.modules.length || excess.capabilities.length || excess.reports.length) && explicitCustom) {
      return "Manager cannot grant permissions beyond his own: " +
        excess.modules.concat(excess.capabilities, excess.reports).join(", ");
    }
    if (excess.modules.length || excess.capabilities.length || excess.reports.length) {
      merged.customPermissions = clampToActor(actor, merged, req.company);
    }
  }
  return "";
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
    delete doc.customPermissions;
  } else if (Object.prototype.hasOwnProperty.call(doc, "customPermissions")) {
    doc.customPermissions = sanitizeCustomPermissions(doc.customPermissions);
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
  if (!doc) return { ...base, companyId, fpApiKeySet: false };
  const { _id, createdAt, updatedAt, fpApiKeyHash, ...settings } = doc;
  return { ...base, ...settings, companyId, fpApiKeySet: !!fpApiKeyHash };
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
  res.json({ token, user: payload, company, ...permissionPayload(payload, company) });
});

app.get("/api/auth/me", requireDb, auth, async (req, res) => {
  res.json({ user: req.user, company: req.company, ...permissionPayload(req.user, req.company) });
});

app.get("/api/permissions/catalog", requireDb, auth, async (req, res) => {
  res.json(catalog());
});

app.get("/api/platform/activities", requireDb, auth, requireRole(["superadmin"]), async (req, res) => {
  res.json({ activities: ACTIVITIES, catalog: catalog() });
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
  if (doc.activity !== undefined && !ACTIVITIES[doc.activity]) {
    throw new Error("Invalid activity: " + doc.activity);
  }
  if (Array.isArray(doc.enabledModules)) {
    doc.enabledModules = doc.enabledModules.filter((m) => MODULES.includes(m) && m !== "platform");
    if (!doc.enabledModules.includes("dashboard")) doc.enabledModules.unshift("dashboard");
  } else if (!existing || (doc.activity && doc.activity !== existing.activity)) {
    doc.enabledModules = (ACTIVITY_MODULES[doc.activity || (existing && existing.activity) || "all"]).slice();
  } else {
    delete doc.enabledModules;
  }
  for (const key of Object.keys(doc)) if (doc[key] === undefined) delete doc[key];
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
  if (!body.activity || !ACTIVITIES[body.activity]) {
    return res.status(400).json({ error: "Company activity is required and must be a known activity" });
  }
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
  await ensureChart(companyId);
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
  await models.journalEntries.deleteMany({ companyId: company._id });
  await models.settings.deleteMany({ companyId: company._id });
  await company.deleteOne();
  res.json({ ok: true, id: req.params.id });
});

app.get("/api/platform/companies/:id/users", requireDb, auth, requireRole(["superadmin"]), async (req, res) => {
  const company = await models.companies.findById(req.params.id).lean();
  if (!company) return res.status(404).json({ error: "Company not found" });
  const users = await models.users.find({ companyId: company._id }).sort({ createdAt: 1 });
  res.json({ company: publicCompany(company), users: users.map((u) => publicUser(u.toObject())) });
});

app.put("/api/platform/companies/:id/users/:userId/permissions", requireDb, auth, requireRole(["superadmin"]), async (req, res) => {
  const company = await models.companies.findById(req.params.id).lean();
  if (!company) return res.status(404).json({ error: "Company not found" });
  const user = await models.users.findOne({ _id: req.params.userId, companyId: company._id });
  if (!user) return res.status(404).json({ error: "User not found in this company" });
  const body = req.body || {};
  if (body.role !== undefined) {
    if (!COMPANY_ROLES.includes(body.role)) return res.status(400).json({ error: "Invalid company role" });
    user.role = body.role;
  }
  if (Object.prototype.hasOwnProperty.call(body, "customPermissions")) {
    user.customPermissions = sanitizeCustomPermissions(body.customPermissions);
  }
  await user.save();
  const payload = publicUser(user.toObject());
  res.json({ user: payload, ...permissionPayload(payload, publicCompany(company)) });
});

app.put("/api/users/:id/permissions", requireDb, auth, async (req, res) => {
  if (req.user.role === "superadmin") {
    return res.status(403).json({ error: "Super admin uses platform user endpoints" });
  }
  if (!can(req.user, "users", "edit", req.company) || !canCapability(req.user, "users.manage", req.company)) {
    return res.status(403).json({ error: "Forbidden: missing capability users.manage" });
  }
  const user = await models.users.findOne({ _id: req.params.id, companyId: req.user.companyId });
  if (!user) return res.status(404).json({ error: "Not found" });
  const old = user.toObject();
  const body = req.body || {};
  const merged = { ...old };
  if (body.role !== undefined) {
    if (!COMPANY_ROLES.includes(body.role)) return res.status(400).json({ error: "Invalid company role" });
    merged.role = body.role;
  }
  const explicitCustom = Object.prototype.hasOwnProperty.call(body, "customPermissions");
  if (explicitCustom) merged.customPermissions = sanitizeCustomPermissions(body.customPermissions);
  const guardError = validateUserManagement(req, old, merged, explicitCustom);
  if (guardError) return res.status(403).json({ error: guardError });
  user.role = merged.role;
  user.customPermissions = sanitizeCustomPermissions(merged.customPermissions);
  await user.save();
  const payload = publicUser(user.toObject());
  res.json({ user: payload, ...permissionPayload(payload, req.company) });
});

app.get("/api/bootstrap", requireDb, auth, async (req, res) => {
  if (req.user.role === "superadmin") {
    const companies = await models.companies.find({}).sort({ createdAt: 1 }).lean();
    const rows = [];
    for (const company of companies) rows.push(await companyStats(company));
    const data = { settings: await getSettings(""), company: null, companies: rows, ...permissionPayload(req.user, null), user: req.user };
    COLLECTIONS.forEach((c) => { data[c] = c === "users" ? [req.user] : []; });
    return res.json(data);
  }
  const data = {
    settings: await getSettings(req.user.companyId),
    company: req.company,
    companies: [req.company],
    ...permissionPayload(req.user, req.company),
    user: req.user
  };
  for (const collection of COLLECTIONS) {
    if (!can(req.user, moduleForCollection(collection), "view", req.company)) {
      data[collection] = collection === "users" ? [req.user] : [];
      continue;
    }
    const docs = await models[collection].find({ companyId: req.user.companyId }).sort({ createdAt: -1 });
    data[collection] = docs.map((d) => maskDoc(collection, d, req));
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
    doc.subtotal = round2(items.reduce((sum, i) => sum + (i.qty || 0) * (i.price || 0), 0));
    doc.discount = doc.discount || 0;
    doc.taxRate = doc.taxRate || 0;
    doc.tax = round2((doc.subtotal - doc.discount) * doc.taxRate / 100);
    doc.total = round2(doc.subtotal - doc.discount + doc.tax);
  }
  if (collection === "contracts") {
    doc.boq = Array.isArray(doc.boq) ? doc.boq : [];
    doc.boqTotal = round2(doc.boq.reduce((sum, i) => sum + (Number(i.qty) || 0) * (Number(i.price) || 0), 0));
    if (!doc.contractValue && doc.boqTotal) doc.contractValue = doc.boqTotal;
  }
  if (collection === "progressBillings") {
    doc.amount = round2(doc.amount);
    doc.retention = round2(doc.retention);
    doc.net = round2(doc.amount - doc.retention);
  }
  if (collection === "subcontractors") {
    doc.remaining = round2((Number(doc.amount) || 0) - (Number(doc.paid) || 0));
  }
  if (collection === "reReservations") {
    const rest = (Number(doc.totalPrice) || 0) - (Number(doc.downPayment) || 0);
    if (doc.installmentCount > 0 && !doc.installmentValue) doc.installmentValue = round2(rest / doc.installmentCount);
  }
  if (collection === "rePayments") {
    doc.paidAmount = round2(doc.paidAmount);
    doc.remaining = round2((Number(doc.amount) || 0) - doc.paidAmount);
    doc.status = doc.remaining <= 0 && doc.amount > 0 ? "paid" : (doc.paidAmount > 0 ? "partial" : "pending");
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
    fees: [["studentId", "students"]],
    progressBillings: [["contractId", "contracts"]],
    subcontractors: [["contractId", "contracts"]],
    siteExpenses: [["contractId", "contracts"]],
    reUnits: [["projectId", "reProjects"]],
    reReservations: [["unitId", "reUnits"], ["customerId", "customers"]],
    rePayments: [["reservationId", "reReservations"], ["unitId", "reUnits"]],
    reInvestors: [["projectId", "reProjects"]]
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
    inventoryValue: canCapability(req.user, "sales.view_cost", req.company) ? products.reduce((a, p) => a + (p.stock || 0) * (p.cost || 0), 0) : null,
    payrollNet: canCapability(req.user, "payroll.view_salaries", req.company) ? sum(payroll, "net") : null,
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
      value: canCapability(req.user, "sales.view_cost", req.company) ? products.reduce((a, p) => a + (p.stock || 0) * (p.cost || 0), 0) : null,
      lowStock: products.filter((p) => (p.stock || 0) <= 5).map((p) => ({ id: p._id, name: p.name, stock: p.stock }))
    },
    payroll: { count: payroll.length, net: canCapability(req.user, "payroll.view_salaries", req.company) ? sum(payroll, "net") : null },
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
    if (!canCapability(req.user, "reports.export", req.company)) {
      return res.status(403).json({ error: "Forbidden: missing capability reports.export" });
    }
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


async function buildReport(req, type) {
  const companyId = req.user.companyId;
  const from = req.query.from || "";
  const to = req.query.to || "";
  const inRange = (row) => {
    const date = row.date || (row.month ? row.month + "-01" : "");
    return (!from || date >= from) && (!to || date <= to);
  };
  const load = async (c, filterDate) => {
    const rows = await models[c].find({ companyId }).lean();
    return filterDate ? rows.filter(inRange) : rows;
  };
  const [sales, purchases, expenses, revenues, fees, attendanceAll, products, customers, suppliers,
    employees, departments, payroll, tasksAll, stockMovements, warehouses, students, classes, grades, teachers,
    posShifts, contracts, progressBillings, subcontractors, siteExpenses,
    reProjects, reUnits, reReservations, rePayments, reInvestors] =
    await Promise.all([
      load("sales", true), load("purchases", true), load("expenses", true), load("revenues", true),
      load("fees", true), load("attendance", true), load("products"), load("customers"), load("suppliers"),
      load("employees"), load("departments"), load("payroll", true), load("tasks", true),
      load("stockMovements", true), load("warehouses"), load("students"), load("classes"), load("grades"), load("teachers"),
      load("posShifts", true), load("contracts"), load("progressBillings", true), load("subcontractors"),
      load("siteExpenses", true), load("reProjects"), load("reUnits"), load("reReservations", true),
      load("rePayments", true), load("reInvestors")
    ]);
  const nameMap = (rows) => Object.fromEntries(rows.map((r) => [r._id, r.name || "—"]));
  const customerNames = nameMap(customers);
  const supplierNames = nameMap(suppliers);
  const productNames = nameMap(products);
  const employeeNames = nameMap(employees);
  const departmentNames = nameMap(departments);
  const warehouseNames = nameMap(warehouses);
  const studentNames = nameMap(students);
  const classNames = nameMap(classes);
  const sum = (rows, key) => rows.reduce((a, r) => a + (Number(r[key]) || 0), 0);
  const group = (rows, keyFn, valFn) => {
    const map = {};
    rows.forEach((r) => {
      const k = keyFn(r) || "—";
      map[k] = (map[k] || 0) + valFn(r);
    });
    return Object.entries(map).map(([key, value]) => ({ key, value })).sort((a, b) => b.value - a.value);
  };
  const statusAr = { paid: "مدفوعة", pending: "معلقة", partial: "مدفوعة جزئياً", unpaid: "غير مدفوعة", present: "حاضر", absent: "غائب", late: "متأخر", todo: "قيد الانتظار", doing: "قيد التنفيذ", done: "مكتملة", active: "نشط", inactive: "غير نشط", onleave: "في إجازة" };
  const ownEmployeeIds = employees.filter((e) => e.email && req.user.email && e.email.toLowerCase() === req.user.email.toLowerCase()).map((e) => e._id);
  const ownScope = !["admin", "manager", "hr"].includes(req.user.role);
  const attendance = ownScope
    ? attendanceAll.filter((a) => ownEmployeeIds.includes(a.employeeId) || a.employeeId === req.user.id)
    : attendanceAll;
  const tasks = ownScope
    ? tasksAll.filter((t) => ownEmployeeIds.includes(t.assigneeId) || t.assigneeId === req.user.id)
    : tasksAll;
  const card = (labelAr, labelEn, value, money) => ({ labelAr, labelEn, value, money: !!money });
  const col = (key, labelAr, labelEn, money) => ({ key, labelAr, labelEn, money: !!money });
  const def = REPORT_TYPES[type];
  const base = {
    type, category: def.category, titleAr: def.labelAr, titleEn: def.labelEn, icon: def.icon,
    from, to, company: req.company ? { name: req.company.name, logo: req.company.logo || "", primaryColor: req.company.primaryColor || "" } : null,
    generatedAt: new Date().toISOString()
  };
  const canCost = canCapability(req.user, "sales.view_cost", req.company);
  const canSalary = canCapability(req.user, "payroll.view_salaries", req.company);

  if (type === "sales") {
    const byDate = group(sales, (s) => s.date, (s) => s.total || 0).sort((a, b) => a.key.localeCompare(b.key));
    return { ...base,
      summary: [card("إجمالي المبيعات", "Total Sales", sum(sales, "total"), true), card("عدد الفواتير", "Invoices", sales.length), card("المدفوع", "Paid", sum(sales.filter((s) => s.status === "paid"), "total"), true), card("المعلق", "Pending", sum(sales.filter((s) => s.status === "pending"), "total"), true)],
      columns: [col("number", "الرقم", "Number"), col("customer", "العميل", "Customer"), col("date", "التاريخ", "Date"), col("subtotal", "المجموع الفرعي", "Subtotal", true), col("discount", "الخصم", "Discount", true), col("tax", "الضريبة", "Tax", true), col("total", "الإجمالي", "Total", true), col("status", "الحالة", "Status")],
      rows: sales.map((s) => ({ number: s.number, customer: customerNames[s.customerId] || "—", date: s.date, subtotal: s.subtotal || 0, discount: s.discount || 0, tax: s.tax || 0, total: s.total || 0, status: statusAr[s.status] || s.status })),
      chart: { labels: byDate.map((g) => g.key), values: byDate.map((g) => g.value), money: true } };
  }
  if (type === "top_products") {
    const map = {};
    sales.forEach((s) => (s.items || []).forEach((i) => {
      const key = i.productId || i.name;
      if (!map[key]) map[key] = { product: i.name || productNames[i.productId] || "—", qty: 0, revenue: 0 };
      map[key].qty += Number(i.qty) || 0;
      map[key].revenue += (Number(i.qty) || 0) * (Number(i.price) || 0);
    }));
    const rows = Object.values(map).sort((a, b) => b.revenue - a.revenue);
    return { ...base,
      summary: [card("منتجات مباعة", "Products Sold", rows.length), card("إجمالي الكمية", "Total Quantity", sum(rows, "qty")), card("إجمالي الإيراد", "Total Revenue", sum(rows, "revenue"), true)],
      columns: [col("product", "المنتج", "Product"), col("qty", "الكمية المباعة", "Quantity Sold"), col("revenue", "الإيراد", "Revenue", true)],
      rows,
      chart: { labels: rows.slice(0, 8).map((r) => r.product), values: rows.slice(0, 8).map((r) => r.revenue), money: true } };
  }
  if (type === "customers") {
    const rows = customers.map((c) => {
      const invoices = sales.filter((s) => s.customerId === c._id);
      return { customer: c.name, company: c.company || "", phone: c.phone || "", city: c.city || "", invoices: invoices.length, total: sum(invoices, "total"), balance: c.balance || 0 };
    }).sort((a, b) => b.balance - a.balance);
    return { ...base,
      summary: [card("عدد العملاء", "Customers", rows.length), card("إجمالي المشتريات", "Total Purchases", sum(rows, "total"), true), card("أرصدة معلقة", "Pending Balances", sum(rows, "balance"), true)],
      columns: [col("customer", "العميل", "Customer"), col("company", "الشركة / الجهة", "Company"), col("phone", "الهاتف", "Phone"), col("city", "المدينة", "City"), col("invoices", "الفواتير", "Invoices"), col("total", "إجمالي المشتريات", "Total Purchases", true), col("balance", "الرصيد المعلق", "Pending Balance", true)],
      rows,
      chart: { labels: rows.slice(0, 8).map((r) => r.customer), values: rows.slice(0, 8).map((r) => r.balance), money: true } };
  }
  if (type === "purchases") {
    return { ...base,
      summary: [card("إجمالي المشتريات", "Total Purchases", sum(purchases, "total"), true), card("عدد الفواتير", "Invoices", purchases.length), card("المدفوع", "Paid", sum(purchases.filter((s) => s.status === "paid"), "total"), true), card("المعلق", "Pending", sum(purchases.filter((s) => s.status === "pending"), "total"), true)],
      columns: [col("number", "الرقم", "Number"), col("supplier", "المورد", "Supplier"), col("date", "التاريخ", "Date"), col("total", "الإجمالي", "Total", true), col("status", "الحالة", "Status")],
      rows: purchases.map((s) => ({ number: s.number, supplier: supplierNames[s.supplierId] || "—", date: s.date, total: s.total || 0, status: statusAr[s.status] || s.status })),
      chart: { labels: group(purchases, (s) => supplierNames[s.supplierId], (s) => s.total || 0).slice(0, 8).map((g) => g.key), values: group(purchases, (s) => supplierNames[s.supplierId], (s) => s.total || 0).slice(0, 8).map((g) => g.value), money: true } };
  }
  if (type === "suppliers") {
    const rows = suppliers.map((c) => {
      const invoices = purchases.filter((s) => s.supplierId === c._id);
      return { supplier: c.name, contact: c.contact || "", phone: c.phone || "", city: c.city || "", invoices: invoices.length, total: sum(invoices, "total"), balance: c.balance || 0 };
    }).sort((a, b) => b.balance - a.balance);
    return { ...base,
      summary: [card("عدد الموردين", "Suppliers", rows.length), card("إجمالي المشتريات", "Total Purchases", sum(rows, "total"), true), card("أرصدة معلقة", "Pending Balances", sum(rows, "balance"), true)],
      columns: [col("supplier", "المورد", "Supplier"), col("contact", "مسؤول التواصل", "Contact"), col("phone", "الهاتف", "Phone"), col("city", "المدينة", "City"), col("invoices", "الفواتير", "Invoices"), col("total", "إجمالي المشتريات", "Total Purchases", true), col("balance", "الرصيد المعلق", "Pending Balance", true)],
      rows };
  }
  if (type === "profit") {
    const salesTotal = sum(sales, "total"), purchasesTotal = sum(purchases, "total");
    const expensesTotal = sum(expenses, "amount"), revenuesTotal = sum(revenues, "amount"), feesTotal = sum(fees, "amount");
    const income = salesTotal + revenuesTotal + feesTotal;
    const net = income - purchasesTotal - expensesTotal;
    const rows = [
      { item: "المبيعات", value: salesTotal }, { item: "إيرادات", value: revenuesTotal },
      { item: "رسوم مدرسية محصلة", value: feesTotal }, { item: "المشتريات", value: purchasesTotal },
      { item: "مصروفات", value: expensesTotal }, { item: "صافي الربح", value: net }
    ];
    return { ...base,
      summary: [card("إجمالي الدخل", "Total Income", income, true), card("إجمالي المصروفات", "Total Outgo", purchasesTotal + expensesTotal, true), card("صافي الربح", "Net Profit", net, true), card("هامش الربح %", "Profit Margin %", income ? Math.round(net / income * 100) : 0)],
      columns: [col("item", "البند", "Item"), col("value", "القيمة", "Value", true)],
      rows,
      chart: { labels: rows.map((r) => r.item), values: rows.map((r) => r.value), money: true } };
  }
  if (type === "expenses" || type === "revenues") {
    const source = type === "expenses" ? expenses : revenues;
    const grouped = group(source, (e) => type === "expenses" ? e.category : e.source, (e) => e.amount || 0);
    return { ...base,
      summary: [card(type === "expenses" ? "إجمالي المصروفات" : "إجمالي الإيرادات", type === "expenses" ? "Total Expenses" : "Total Revenues", sum(source, "amount"), true), card("عدد البنود", "Items", source.length)],
      columns: [col("title", "البيان", "Description"), col("group", type === "expenses" ? "التصنيف" : "المصدر", type === "expenses" ? "Category" : "Source"), col("amount", "المبلغ", "Amount", true), col("date", "التاريخ", "Date")],
      rows: source.map((e) => ({ title: e.title, group: type === "expenses" ? e.category : e.source, amount: e.amount || 0, date: e.date })),
      chart: { labels: grouped.slice(0, 8).map((g) => g.key), values: grouped.slice(0, 8).map((g) => g.value), money: true } };
  }
  if (type === "inventory" || type === "low_stock") {
    const list = type === "low_stock" ? products.filter((p) => (p.stock || 0) <= 5) : products;
    const rows = list.map((p) => ({
      product: p.name, sku: p.sku || "", warehouse: warehouseNames[p.warehouseId] || "—",
      stock: p.stock || 0, cost: canCost ? p.cost || 0 : null, price: p.price || 0,
      value: canCost ? (p.stock || 0) * (p.cost || 0) : null,
      status: (p.stock || 0) <= 5 ? "منخفض — يحتاج طلب" : "متوفر"
    })).sort((a, b) => a.stock - b.stock);
    return { ...base,
      summary: [card("عدد المنتجات", "Products", rows.length), card("منتجات منخفضة", "Low Stock", products.filter((p) => (p.stock || 0) <= 5).length), card("قيمة المخزون", "Inventory Value", canCost ? rows.reduce((a, r) => a + (r.value || 0), 0) : null, true), card("إجمالي القطع", "Total Units", sum(rows, "stock"))],
      columns: [col("product", "المنتج", "Product"), col("sku", "SKU", "SKU"), col("warehouse", "المخزن", "Warehouse"), col("stock", "المخزون", "Stock"), col("cost", "التكلفة", "Cost", true), col("price", "سعر البيع", "Selling Price", true), col("value", "قيمة المخزون", "Inventory Value", true), col("status", "الحالة", "Status")],
      rows,
      chart: { labels: rows.slice(0, 8).map((r) => r.product), values: rows.slice(0, 8).map((r) => r.stock) } };
  }
  if (type === "stock_movements") {
    return { ...base,
      summary: [card("عدد الحركات", "Movements", stockMovements.length), card("دخول", "In", stockMovements.filter((m) => (m.qty || 0) > 0).reduce((a, m) => a + m.qty, 0)), card("خروج", "Out", Math.abs(stockMovements.filter((m) => (m.qty || 0) < 0).reduce((a, m) => a + m.qty, 0)))],
      columns: [col("product", "المنتج", "Product"), col("type", "النوع", "Type"), col("qty", "الكمية", "Quantity"), col("date", "التاريخ", "Date"), col("ref", "المرجع", "Reference"), col("note", "ملاحظة", "Note")],
      rows: stockMovements.map((m) => ({ product: productNames[m.productId] || "—", type: m.type, qty: m.qty || 0, date: m.date, ref: m.ref || "", note: m.note || "" })) };
  }
  if (type === "warehouse_value") {
    const rows = warehouses.map((w) => {
      const items = products.filter((p) => p.warehouseId === w._id);
      return { warehouse: w.name, location: w.location || "", manager: w.manager || "", products: items.length, units: sum(items, "stock"), value: canCost ? items.reduce((a, p) => a + (p.stock || 0) * (p.cost || 0), 0) : null };
    }).sort((a, b) => (b.value || 0) - (a.value || 0));
    return { ...base,
      summary: [card("عدد المخازن", "Warehouses", rows.length), card("إجمالي القطع", "Total Units", sum(rows, "units")), card("قيمة المخزون", "Inventory Value", canCost ? rows.reduce((a, r) => a + (r.value || 0), 0) : null, true)],
      columns: [col("warehouse", "المخزن", "Warehouse"), col("location", "الموقع", "Location"), col("manager", "المسؤول", "Manager"), col("products", "عدد المنتجات", "Products"), col("units", "إجمالي القطع", "Total Units"), col("value", "قيمة المخزون", "Inventory Value", true)],
      rows,
      chart: { labels: rows.map((r) => r.warehouse), values: rows.map((r) => r.value || 0), money: true } };
  }
  if (type === "attendance") {
    const counts = { present: 0, absent: 0, late: 0 };
    attendance.forEach((a) => { if (counts[a.status] !== undefined) counts[a.status] += 1; });
    return { ...base,
      summary: [card("حضور", "Present", counts.present), card("تأخير", "Late", counts.late), card("غياب", "Absent", counts.absent), card("إجمالي السجلات", "Records", attendance.length)],
      columns: [col("employee", "الموظف", "Employee"), col("date", "التاريخ", "Date"), col("checkIn", "وقت الحضور", "Check In"), col("checkOut", "وقت الانصراف", "Check Out"), col("status", "الحالة", "Status")],
      rows: attendance.map((a) => ({ employee: employeeNames[a.employeeId] || "—", date: a.date, checkIn: a.checkIn || "", checkOut: a.checkOut || "", status: statusAr[a.status] || a.status })),
      chart: { labels: ["حاضر", "متأخر", "غائب"], values: [counts.present, counts.late, counts.absent] } };
  }
  if (type === "payroll") {
    const byMonth = group(payroll, (p) => p.month, (p) => canSalary ? p.net || 0 : 0).sort((a, b) => a.key.localeCompare(b.key));
    return { ...base,
      summary: [card("عدد السجلات", "Records", payroll.length), card("إجمالي صافي الرواتب", "Total Net Payroll", canSalary ? sum(payroll, "net") : null, true)],
      columns: [col("employee", "الموظف", "Employee"), col("month", "الشهر", "Month"), col("base", "الأساسي", "Base", true), col("bonus", "المكافآت", "Bonuses", true), col("deductions", "الخصومات", "Deductions", true), col("net", "الصافي", "Net", true)],
      rows: payroll.map((p) => ({ employee: employeeNames[p.employeeId] || "—", month: p.month, base: canSalary ? p.base || 0 : null, bonus: canSalary ? p.bonus || 0 : null, deductions: canSalary ? p.deductions || 0 : null, net: canSalary ? p.net || 0 : null })),
      chart: { labels: byMonth.map((g) => g.key), values: byMonth.map((g) => g.value), money: true } };
  }
  if (type === "employees") {
    const rows = employees.map((e) => ({
      employee: e.name, department: departmentNames[e.departmentId] || "—", position: e.position || "",
      salary: canSalary || canCapability(req.user, "employees.view_salary", req.company) ? e.salary || 0 : null,
      hireDate: e.hireDate || "", status: statusAr[e.status] || e.status || "", phone: e.phone || "", email: e.email || ""
    }));
    const byDept = group(employees, (e) => departmentNames[e.departmentId], () => 1);
    return { ...base,
      summary: [card("عدد الموظفين", "Employees", rows.length), card("عدد الأقسام", "Departments", departments.length), card("إجمالي الرواتب", "Total Salaries", canSalary ? sum(rows, "salary") : null, true)],
      columns: [col("employee", "الموظف", "Employee"), col("department", "القسم", "Department"), col("position", "المسمى الوظيفي", "Job Title"), col("salary", "الراتب", "Salary", true), col("hireDate", "تاريخ التعيين", "Hire Date"), col("status", "الحالة", "Status"), col("phone", "الهاتف", "Phone"), col("email", "البريد", "Email")],
      rows,
      chart: { labels: byDept.map((g) => g.key), values: byDept.map((g) => g.value) } };
  }
  if (type === "tasks") {
    const counts = { todo: 0, doing: 0, done: 0 };
    tasks.forEach((t) => { if (counts[t.status] !== undefined) counts[t.status] += 1; });
    return { ...base,
      summary: [card("إجمالي المهام", "Tasks", tasks.length), card("قيد الانتظار", "To Do", counts.todo), card("قيد التنفيذ", "In Progress", counts.doing), card("مكتملة", "Done", counts.done)],
      columns: [col("title", "المهمة", "Task"), col("assignee", "المسؤول", "Assignee"), col("status", "الحالة", "Status"), col("dueDate", "الاستحقاق", "Due Date")],
      rows: tasks.map((t) => ({ title: t.title, assignee: employeeNames[t.assigneeId] || "—", status: statusAr[t.status] || t.status, dueDate: t.dueDate || "" })),
      chart: { labels: ["قيد الانتظار", "قيد التنفيذ", "مكتملة"], values: [counts.todo, counts.doing, counts.done] } };
  }
  if (type === "grades") {
    const bySubject = {};
    grades.forEach((g) => {
      if (!bySubject[g.subject]) bySubject[g.subject] = { sum: 0, count: 0 };
      bySubject[g.subject].sum += (g.score / (g.maxScore || 100)) * 100;
      bySubject[g.subject].count += 1;
    });
    const subjectRows = Object.entries(bySubject).map(([subject, v]) => ({ subject, average: Math.round(v.sum / v.count), count: v.count }));
    return { ...base,
      summary: [card("عدد الدرجات", "Grades", grades.length), card("عدد المواد", "Subjects", subjectRows.length), card("المتوسط العام %", "Overall Average %", grades.length ? Math.round(grades.reduce((a, g) => a + (g.score / (g.maxScore || 100)) * 100, 0) / grades.length) : 0)],
      columns: [col("student", "الطالب", "Student"), col("subject", "المادة", "Subject"), col("score", "الدرجة", "Score"), col("maxScore", "الدرجة القصوى", "Max Score"), col("term", "الفصل الدراسي", "Term")],
      rows: grades.map((g) => ({ student: studentNames[g.studentId] || "—", subject: g.subject, score: g.score, maxScore: g.maxScore, term: g.term })),
      chart: { labels: subjectRows.map((r) => r.subject), values: subjectRows.map((r) => r.average) } };
  }
  if (type === "fees") {
    const rows = classes.map((c) => {
      const studs = students.filter((s) => s.classId === c._id);
      const total = sum(studs, "feesTotal"), paid = sum(studs, "feesPaid");
      return { class: c.name, students: studs.length, total, paid, remaining: total - paid, rate: total ? Math.round(paid / total * 100) : 0 };
    });
    const totalFees = sum(students, "feesTotal"), paidFees = sum(students, "feesPaid");
    return { ...base,
      summary: [card("إجمالي الرسوم", "Total Fees", totalFees, true), card("المحصّل", "Collected", paidFees, true), card("المتبقي", "Remaining", totalFees - paidFees, true), card("نسبة التحصيل %", "Collection Rate %", totalFees ? Math.round(paidFees / totalFees * 100) : 0)],
      columns: [col("class", "الفصل", "Class"), col("students", "الطلاب", "Students"), col("total", "إجمالي الرسوم", "Total Fees", true), col("paid", "المحصّل", "Collected", true), col("remaining", "المتبقي", "Remaining", true), col("rate", "نسبة التحصيل %", "Collection Rate %")],
      rows,
      chart: { labels: rows.map((r) => r.class), values: rows.map((r) => r.paid), money: true } };
  }
  if (type === "students") {
    const rows = students.map((s) => ({
      student: s.name, class: classNames[s.classId] || "—", guardian: s.guardian || "", phone: s.phone || "",
      feesTotal: s.feesTotal || 0, feesPaid: s.feesPaid || 0, remaining: (s.feesTotal || 0) - (s.feesPaid || 0),
      status: statusAr[s.feesStatus] || s.feesStatus || ""
    }));
    const byClass = group(students, (s) => classNames[s.classId], () => 1);
    return { ...base,
      summary: [card("عدد الطلاب", "Students", rows.length), card("عدد الفصول", "Classes", classes.length), card("عدد المعلمين", "Teachers", teachers.length)],
      columns: [col("student", "الطالب", "Student"), col("class", "الفصل", "Class"), col("guardian", "ولي الأمر", "Guardian"), col("phone", "الهاتف", "Phone"), col("feesTotal", "إجمالي الرسوم", "Total Fees", true), col("feesPaid", "المدفوع", "Paid", true), col("remaining", "المتبقي", "Remaining", true), col("status", "حالة السداد", "Payment Status")],
      rows,
      chart: { labels: byClass.map((g) => g.key), values: byClass.map((g) => g.value) } };
  }
  if (type === "pos_sales") {
    const posSales = sales.filter((s) => s.source === "pos");
    const rows = posShifts.map((sh) => {
      const shiftSales = posSales.filter((s) => s.shiftId === sh._id);
      return {
        number: sh.number || "", cashier: sh.cashier || "", openedAt: sh.openedAt || "", closedAt: sh.closedAt || "",
        status: sh.status === "open" ? "مفتوحة" : "مغلقة",
        salesCount: shiftSales.length, salesTotal: sum(shiftSales, "total"),
        cashTotal: sum(shiftSales.filter((s) => s.paymentMethod === "cash"), "total"),
        cardTotal: sum(shiftSales.filter((s) => s.paymentMethod === "card"), "total"),
        openingCash: sh.openingCash || 0, expectedCash: sh.expectedCash || 0,
        closingCash: sh.closingCash || 0, difference: sh.difference || 0
      };
    });
    return { ...base,
      summary: [card("مبيعات نقاط البيع", "POS Sales", sum(posSales, "total"), true), card("عدد العمليات", "Transactions", posSales.length), card("كاش", "Cash", sum(posSales.filter((s) => s.paymentMethod === "cash"), "total"), true), card("بطاقة", "Card", sum(posSales.filter((s) => s.paymentMethod === "card"), "total"), true)],
      columns: [col("number", "الوردية", "Shift"), col("cashier", "الكاشير", "Cashier"), col("openedAt", "الفتح", "Opened"), col("closedAt", "الإغلاق", "Closed"), col("status", "الحالة", "Status"), col("salesCount", "عمليات", "Txns"), col("salesTotal", "المبيعات", "Sales", true), col("cashTotal", "كاش", "Cash", true), col("cardTotal", "بطاقة", "Card", true), col("difference", "فرق الكاش", "Cash Diff", true)],
      rows,
      chart: { labels: rows.map((r) => r.number), values: rows.map((r) => r.salesTotal), money: true } };
  }
  if (type === "contracting") {
    const rows = contracts.map((c) => {
      const billed = sum(progressBillings.filter((b) => b.contractId === c._id), "amount");
      const retention = sum(progressBillings.filter((b) => b.contractId === c._id), "retention");
      const siteCost = sum(siteExpenses.filter((e) => e.contractId === c._id), "amount");
      const subCost = sum(subcontractors.filter((x) => x.contractId === c._id), "amount");
      return {
        contract: c.name, client: c.client || "", contractValue: c.contractValue || 0,
        billed, billedPercent: c.contractValue ? Math.round(billed / c.contractValue * 100) : 0,
        retention, siteCost, subcontractors: subCost,
        totalCost: siteCost + subCost, margin: billed - siteCost - subCost,
        remaining: (c.contractValue || 0) - billed, status: c.status || ""
      };
    });
    return { ...base,
      summary: [card("قيمة العقود", "Contract Value", sum(rows, "contractValue"), true), card("المستخلصات", "Billed", sum(rows, "billed"), true), card("إجمالي التكاليف", "Total Costs", sum(rows, "totalCost"), true), card("احتجاز", "Retention", sum(rows, "retention"), true)],
      columns: [col("contract", "العقد", "Contract"), col("client", "العميل", "Client"), col("contractValue", "قيمة العقد", "Value", true), col("billed", "مستخلصات", "Billed", true), col("billedPercent", "نسبة الإنجاز %", "Billed %"), col("retention", "احتجاز", "Retention", true), col("siteCost", "مصروفات موقع", "Site Costs", true), col("subcontractors", "مقاولو باطن", "Subcontractors", true), col("margin", "هامش حتى الآن", "Margin So Far", true), col("remaining", "المتبقي من العقد", "Remaining", true)],
      rows,
      chart: { labels: rows.map((r) => r.contract), values: rows.map((r) => r.billed), money: true } };
  }
  if (type === "realestate") {
    const projectNames = nameMap(reProjects);
    const rows = reUnits.map((u) => {
      const reservation = reReservations.find((r) => r.unitId === u._id && r.status !== "cancelled");
      const unitPayments = rePayments.filter((pay) => pay.unitId === u._id || (reservation && pay.reservationId === reservation._id));
      const collected = sum(unitPayments, "paidAmount") + (reservation ? (reservation.downPayment || 0) : 0);
      const due = unitPayments.filter((pay) => (pay.paidAmount || 0) < (pay.amount || 0) && (pay.dueDate || "") <= new Date().toISOString().slice(0, 10));
      return {
        project: projectNames[u.projectId] || "—", unit: u.code || "", type: u.type || "", area: u.area || 0,
        price: u.price || 0, status: { available: "متاحة", reserved: "محجوزة", sold: "مباعة" }[u.status] || u.status || "",
        customer: reservation ? (reservation.customerName || customerNames[reservation.customerId] || "") : "",
        collected, remaining: (u.price || 0) - collected,
        dueInstallments: due.length,
        dueAmount: due.reduce((a, pay) => a + ((pay.amount || 0) - (pay.paidAmount || 0)), 0)
      };
    });
    return { ...base,
      summary: [card("الوحدات", "Units", rows.length), card("متاحة", "Available", reUnits.filter((u) => u.status === "available").length), card("مباعة", "Sold", reUnits.filter((u) => u.status === "sold").length), card("المحصّل", "Collected", sum(rows, "collected"), true), card("أقساط مستحقة", "Due Installments", sum(rows, "dueAmount"), true)],
      columns: [col("project", "المشروع", "Project"), col("unit", "الوحدة", "Unit"), col("type", "النوع", "Type"), col("area", "المساحة", "Area"), col("price", "السعر", "Price", true), col("status", "الحالة", "Status"), col("customer", "العميل", "Customer"), col("collected", "المحصّل", "Collected", true), col("remaining", "المتبقي", "Remaining", true), col("dueAmount", "مستحق الآن", "Due Now", true)],
      rows,
      chart: { labels: rows.map((r) => r.unit), values: rows.map((r) => r.collected), money: true } };
  }
  if (["journal", "ledger", "trial_balance", "income_statement", "balance_sheet", "account_statement"].includes(type)) {
    const balances = await accountBalances(companyId, from, to);
    const allBalances = await accountBalances(companyId, "", to);
    let entries = await models.journalEntries.find({ companyId }).sort({ date: 1, createdAt: 1 }).lean();
    entries = entries.filter((e) => (!from || (e.date || "") >= from) && (!to || (e.date || "") <= to));
    const typeAr = { asset: "أصول", liability: "خصوم", equity: "حقوق ملكية", revenue: "إيرادات", expense: "مصروفات", other: "أخرى" };
    if (type === "journal") {
      const rows = [];
      entries.forEach((e) => (e.lines || []).forEach((l) => rows.push({
        number: e.number || "", date: e.date, description: e.description, direction: e.direction || "",
        account: l.accountCode + " — " + l.accountNameAr, debit: l.debit || 0, credit: l.credit || 0,
        source: (e.sourceType || "") + (e.sourceRef ? " / " + e.sourceRef : "")
      })));
      return { ...base,
        summary: [card("عدد القيود", "Journal Entries", entries.length),
          card("إجمالي المدين", "Total Debit", round2(rows.reduce((a, r) => a + r.debit, 0)), true),
          card("إجمالي الدائن", "Total Credit", round2(rows.reduce((a, r) => a + r.credit, 0)), true)],
        columns: [col("number", "رقم القيد", "Entry No."), col("date", "التاريخ", "Date"),
          col("description", "البيان / مصدر العملية", "Description / Source"),
          col("direction", "التوجيه المحاسبي", "Accounting Direction"),
          col("account", "الحساب", "Account"), col("debit", "مدين", "Debit", true),
          col("credit", "دائن", "Credit", true), col("source", "المستند المصدر", "Source Document")],
        rows };
    }
    if (type === "ledger" || type === "account_statement") {
      const wanted = req.query.account || "";
      const rows = [];
      const running = {};
      const opening = {};
      if (from) {
        const before = await models.journalEntries.find({ companyId }).lean();
        before.filter((e) => (e.date || "") < from).forEach((e) => (e.lines || []).forEach((l) => {
          opening[l.accountCode] = round2((opening[l.accountCode] || 0) + (l.debit || 0) - (l.credit || 0));
        }));
      }
      entries.forEach((e) => (e.lines || []).forEach((l) => {
        if (wanted && l.accountCode !== wanted) return;
        if (running[l.accountCode] === undefined) running[l.accountCode] = opening[l.accountCode] || 0;
        running[l.accountCode] = round2(running[l.accountCode] + (l.debit || 0) - (l.credit || 0));
        rows.push({
          account: l.accountCode + " — " + l.accountNameAr, date: e.date, number: e.number || "",
          description: e.description, debit: l.debit || 0, credit: l.credit || 0,
          balance: running[l.accountCode],
          balanceSide: running[l.accountCode] >= 0 ? "مدين" : "دائن"
        });
      }));
      const accountInfo = wanted ? balances.find((a) => a.code === wanted) : null;
      return { ...base,
        titleAr: type === "ledger" ? "دفتر الأستاذ" + (accountInfo ? " — " + accountInfo.nameAr : "") : "كشف حساب" + (accountInfo ? " — " + accountInfo.nameAr : ""),
        summary: [card("عدد الحركات", "Movements", rows.length),
          card("إجمالي المدين", "Total Debit", round2(rows.reduce((a, r) => a + r.debit, 0)), true),
          card("إجمالي الدائن", "Total Credit", round2(rows.reduce((a, r) => a + r.credit, 0)), true),
          card("الرصيد الختامي", "Closing Balance", accountInfo ? accountInfo.balance : null, true)],
        columns: [col("account", "الحساب", "Account"), col("date", "التاريخ", "Date"),
          col("number", "رقم القيد", "Entry No."), col("description", "البيان", "Description"),
          col("debit", "مدين", "Debit", true), col("credit", "دائن", "Credit", true),
          col("balance", "الرصيد الجاري", "Running Balance", true), col("balanceSide", "طبيعة الرصيد", "Balance Side")],
        rows };
    }
    if (type === "trial_balance") {
      const rows = balances.filter((a) => a.debit || a.credit).map((a) => ({
        code: a.code, account: a.nameAr, type: typeAr[a.type] || a.type,
        debit: a.debit, credit: a.credit,
        balanceDebit: a.debit > a.credit ? round2(a.debit - a.credit) : 0,
        balanceCredit: a.credit > a.debit ? round2(a.credit - a.debit) : 0
      }));
      const totalDebit = round2(rows.reduce((a, r) => a + r.balanceDebit, 0));
      const totalCredit = round2(rows.reduce((a, r) => a + r.balanceCredit, 0));
      return { ...base,
        summary: [card("إجمالي الأرصدة المدينة", "Total Debit Balances", totalDebit, true),
          card("إجمالي الأرصدة الدائنة", "Total Credit Balances", totalCredit, true),
          card("الفرق (يجب أن يكون صفراً)", "Difference (must be zero)", round2(totalDebit - totalCredit), true)],
        columns: [col("code", "الكود", "Code"), col("account", "الحساب", "Account"),
          col("type", "النوع", "Type"), col("debit", "إجمالي مدين", "Total Debit", true),
          col("credit", "إجمالي دائن", "Total Credit", true),
          col("balanceDebit", "رصيد مدين", "Debit Balance", true),
          col("balanceCredit", "رصيد دائن", "Credit Balance", true)],
        rows };
    }
    if (type === "income_statement") {
      const revenueRows = balances.filter((a) => a.type === "revenue" && (a.debit || a.credit))
        .map((a) => ({ item: a.code + " — " + a.nameAr, kind: "إيراد", value: round2(a.credit - a.debit) }));
      const expenseRows = balances.filter((a) => a.type === "expense" && (a.debit || a.credit))
        .map((a) => ({ item: a.code + " — " + a.nameAr, kind: "مصروف", value: round2(a.debit - a.credit) }));
      const totalRevenue = round2(revenueRows.reduce((a, r) => a + r.value, 0));
      const totalExpense = round2(expenseRows.reduce((a, r) => a + r.value, 0));
      const net = round2(totalRevenue - totalExpense);
      return { ...base,
        summary: [card("إجمالي الإيرادات", "Total Revenue", totalRevenue, true),
          card("إجمالي المصروفات", "Total Expenses", totalExpense, true),
          card("صافي الربح / الخسارة", "Net Profit / Loss", net, true)],
        columns: [col("item", "الحساب", "Account"), col("kind", "النوع", "Type"), col("value", "القيمة", "Value", true)],
        rows: revenueRows.concat(expenseRows).concat([{ item: "صافي الربح / الخسارة", kind: "النتيجة", value: net }]),
        chart: { labels: ["الإيرادات", "المصروفات", "الصافي"], values: [totalRevenue, totalExpense, net], money: true } };
    }
    if (type === "balance_sheet") {
      const assetRows = allBalances.filter((a) => a.type === "asset" && (a.debit || a.credit))
        .map((a) => ({ item: a.code + " — " + a.nameAr, side: "أصول", value: round2(a.debit - a.credit) }));
      const liabilityRows = allBalances.filter((a) => a.type === "liability" && (a.debit || a.credit))
        .map((a) => ({ item: a.code + " — " + a.nameAr, side: "خصوم", value: round2(a.credit - a.debit) }));
      const equityRows = allBalances.filter((a) => a.type === "equity" && (a.debit || a.credit))
        .map((a) => ({ item: a.code + " — " + a.nameAr, side: "حقوق ملكية", value: round2(a.credit - a.debit) }));
      const revenueTotal = round2(allBalances.filter((a) => a.type === "revenue").reduce((a, x) => a + x.credit - x.debit, 0));
      const expenseTotal = round2(allBalances.filter((a) => a.type === "expense").reduce((a, x) => a + x.debit - x.credit, 0));
      const netIncome = round2(revenueTotal - expenseTotal);
      const totalAssets = round2(assetRows.reduce((a, r) => a + r.value, 0));
      const totalLiabilities = round2(liabilityRows.reduce((a, r) => a + r.value, 0));
      const totalEquity = round2(equityRows.reduce((a, r) => a + r.value, 0) + netIncome);
      return { ...base,
        summary: [card("إجمالي الأصول", "Total Assets", totalAssets, true),
          card("إجمالي الخصوم", "Total Liabilities", totalLiabilities, true),
          card("حقوق الملكية + صافي الدخل", "Equity + Net Income", totalEquity, true),
          card("الفرق (يجب أن يكون صفراً)", "Difference (must be zero)", round2(totalAssets - totalLiabilities - totalEquity), true)],
        columns: [col("item", "الحساب", "Account"), col("side", "الجانب", "Side"), col("value", "القيمة", "Value", true)],
        rows: assetRows.concat(liabilityRows, equityRows,
          [{ item: "صافي دخل الفترة (إيرادات - مصروفات)", side: "حقوق ملكية", value: netIncome }]),
        chart: { labels: ["الأصول", "الخصوم", "حقوق الملكية"], values: [totalAssets, totalLiabilities, totalEquity], money: true } };
    }
  }

  return null;
}

app.get("/api/reports/list", requireDb, auth, async (req, res) => {
  if (req.user.role === "superadmin") return res.json({ reports: [] });
  res.json({ reports: allowedReports(req.user, req.company) });
});

app.get("/api/reports/:type", requireDb, auth, async (req, res) => {
  const type = req.params.type;
  if (!REPORT_TYPES[type]) return res.status(404).json({ error: "Unknown report type" });
  if (req.user.role === "superadmin" || !canReport(req.user, type, req.company)) {
    return res.status(403).json({ error: "Forbidden: report " + type + " is not available for your account" });
  }
  const report = await buildReport(req, type);
  if (req.query.format === "csv") {
    if (!canCapability(req.user, "reports.export", req.company)) {
      return res.status(403).json({ error: "Forbidden: missing capability reports.export" });
    }
    const escapeCsv = (v) => '"' + String(v === undefined || v === null ? "" : v).replace(/"/g, '""') + '"';
    const lines = [report.columns.map((c) => escapeCsv(c.labelAr)).join(",")]
      .concat(report.rows.map((r) => report.columns.map((c) => escapeCsv(r[c.key])).join(",")));
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", "attachment; filename=\"" + type + "-report.csv\"");
    return res.send("\uFEFF" + lines.join("\n"));
  }
  res.json(report);
});


function journalGuard(action) {
  return function (req, res, next) {
    if (req.user.role === "superadmin") return res.status(403).json({ error: "Super admin uses platform endpoints" });
    if (!(req.company.enabledModules || []).includes("journal")) {
      return res.status(403).json({ error: "Module journal is not enabled for your company" });
    }
    if (!can(req.user, "journal", action, req.company)) {
      return res.status(403).json({ error: "Forbidden: you cannot " + action + " journal" });
    }
    next();
  };
}

function publicEntry(entry) {
  const out = entry && entry.toJSON ? entry.toJSON() : { ...(entry || {}) };
  if (out._id && !out.id) out.id = out._id;
  delete out._id;
  delete out.createdAt;
  delete out.updatedAt;
  return out;
}

app.get("/api/journal", requireDb, auth, journalGuard("view"), async (req, res) => {
  await ensureChart(req.user.companyId);
  let entries = await models.journalEntries.find({ companyId: req.user.companyId }).sort({ date: -1, createdAt: -1 }).lean();
  const from = req.query.from || "";
  const to = req.query.to || "";
  const sourceType = req.query.sourceType || "";
  const account = req.query.account || "";
  const q = String(req.query.q || "").trim().toLowerCase();
  entries = entries.filter((e) =>
    (!from || (e.date || "") >= from) && (!to || (e.date || "") <= to) &&
    (!sourceType || e.sourceType === sourceType) &&
    (!account || (e.lines || []).some((l) => l.accountCode === account)) &&
    (!q || JSON.stringify(e).toLowerCase().includes(q)));
  res.json(entries.map(publicEntry));
});

app.get("/api/journal/:id", requireDb, auth, journalGuard("view"), async (req, res) => {
  const entry = await models.journalEntries.findOne({ _id: req.params.id, companyId: req.user.companyId }).lean();
  if (!entry) return res.status(404).json({ error: "Not found" });
  res.json(publicEntry(entry));
});

app.post("/api/journal", requireDb, auth, journalGuard("create"), requireCapability("accounting.manual_journal"), async (req, res) => {
  const body = req.body || {};
  const chart = await ensureChart(req.user.companyId);
  const chartByCode = Object.fromEntries(chart.map((a) => [a.code, a]));
  const rawLines = Array.isArray(body.lines) ? body.lines : [];
  if (rawLines.length < 2) return res.status(400).json({ error: "Manual journal entry needs at least two lines" });
  for (const line of rawLines) {
    if (!chartByCode[line.accountCode]) {
      return res.status(400).json({ error: "Unknown account code: " + line.accountCode });
    }
    const debit = Number(line.debit) || 0;
    const credit = Number(line.credit) || 0;
    if (debit < 0 || credit < 0 || (debit > 0 && credit > 0) || (debit === 0 && credit === 0)) {
      return res.status(400).json({ error: "Each journal line must have either a debit or a credit amount" });
    }
  }
  const totalDebit = round2(rawLines.reduce((a, l) => a + (Number(l.debit) || 0), 0));
  const totalCredit = round2(rawLines.reduce((a, l) => a + (Number(l.credit) || 0), 0));
  if (totalDebit <= 0 || Math.abs(totalDebit - totalCredit) > 0.01) {
    return res.status(400).json({
      error: "قيد غير متوازن: إجمالي المدين " + totalDebit + " لا يساوي إجمالي الدائن " + totalCredit +
        " / Unbalanced entry: total debit must equal total credit"
    });
  }
  let entry;
  try {
    entry = buildEntry({
      date: body.date || new Date().toISOString().slice(0, 10),
      description: String(body.description || "قيد يومية يدوي").trim(),
      sourceType: "manual", sourceId: "", sourceRef: String(body.sourceRef || "").trim(), manual: true,
      lines: rawLines.map((l) => [l.accountCode, Number(l.debit) || 0, Number(l.credit) || 0, String(l.memo || "")])
    }, chartByCode);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
  const created = await models.journalEntries.create({
    _id: newEntryId(), companyId: req.user.companyId,
    number: await nextEntryNumber(req.user.companyId),
    createdBy: req.user.email, ...entry
  });
  res.status(201).json(publicEntry(created.toObject()));
});

app.delete("/api/journal/:id", requireDb, auth, journalGuard("delete"), requireCapability("accounting.manual_journal"), async (req, res) => {
  const entry = await models.journalEntries.findOne({ _id: req.params.id, companyId: req.user.companyId });
  if (!entry) return res.status(404).json({ error: "Not found" });
  if (!entry.manual) {
    return res.status(400).json({ error: "Automatic journal entries cannot be deleted directly; edit or delete the source document" });
  }
  await entry.deleteOne();
  res.json({ ok: true, id: req.params.id });
});

app.put("/api/settings", requireDb, auth, async (req, res) => {
  const settings = cleanBody("settings", req.body);
  delete settings.id;
  delete settings.fpApiKeyHash;
  delete settings.fpApiKeySet;
  const canBranding = canCapability(req.user, "settings.branding", req.company);
  const canCompanySettings = canCapability(req.user, "settings.company", req.company);
  if (!can(req.user, "settings", "edit", req.company) || (!canBranding && !canCompanySettings)) {
    return res.status(403).json({ error: "Forbidden: missing settings capability" });
  }
  const brandingFields = ["companyName", "logo", "primaryColor"];
  const companyFields = ["currency", "taxRate", "whatsapp", "theme", "vatNumber", "commercialRegister", "address", "zatcaEnabled", "defaultInvoiceType"];
  if (!canBranding && brandingFields.some((f) => settings[f] !== undefined)) {
    return res.status(403).json({ error: "Forbidden: missing capability settings.branding" });
  }
  if (!canCompanySettings && companyFields.some((f) => settings[f] !== undefined)) {
    return res.status(403).json({ error: "Forbidden: missing capability settings.company" });
  }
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

app.post("/api/admin/reset", requireDb, auth, requireCapability("data.reset"), async (req, res) => {
  await resetCompanyData(req.user.companyId);
  res.json({ ok: true, message: "Company demo data reset" });
});

app.post("/api/admin/import", requireDb, auth, requireCapability("data.import"), async (req, res) => {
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

app.get("/api/admin/export", requireDb, auth, requireCapability("data.export"), async (req, res) => {
  const data = { settings: await getSettings(req.user.companyId), company: req.company };
  for (const collection of COLLECTIONS) {
    const docs = await models[collection].find({ companyId: req.user.companyId }).sort({ createdAt: -1 });
    data[collection] = docs.map((d) => maskDoc(collection, d, req));
  }
  res.json(data);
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
    const moduleName = moduleForCollection(collection);
    if (!(req.company.enabledModules || []).includes(moduleName)) {
      return res.status(403).json({ error: "Module " + moduleName + " is not enabled for your company" });
    }
    if (!can(req.user, moduleName, action, req.company)) {
      return res.status(403).json({ error: "Forbidden: you cannot " + action + " " + collection });
    }
    if (collection === "users" && action !== "view" &&
        !canCapability(req.user, "users.manage", req.company)) {
      return res.status(403).json({ error: "Forbidden: missing capability users.manage" });
    }
    if (collection === "stockMovements" && action !== "view" &&
        !canCapability(req.user, "inventory.adjust_stock", req.company)) {
      return res.status(403).json({ error: "Forbidden: missing capability inventory.adjust_stock" });
    }
    if (collection === "accounts" && action !== "view" &&
        !canCapability(req.user, "accounting.manage_accounts", req.company)) {
      return res.status(403).json({ error: "Forbidden: missing capability accounting.manage_accounts" });
    }
    if (collection === "sales" && action === "delete" &&
        !canCapability(req.user, "sales.delete_invoice", req.company)) {
      return res.status(403).json({ error: "Forbidden: missing capability sales.delete_invoice" });
    }
    next();
  };
}


async function attachZatcaQr(doc, req) {
  const settings = await getSettings(req.user.companyId);
  doc.invoiceType = doc.invoiceType || settings.defaultInvoiceType || "simplified";
  if (doc.customerId && !doc.buyerVat) {
    const customer = await scopedDoc("customers", doc.customerId, req.user.companyId);
    if (customer && customer.vatNumber) doc.buyerVat = customer.vatNumber;
  }
  doc.issuedAt = doc.issuedAt || new Date().toISOString();
  if (settings.zatcaEnabled && /^3\d{13}3$/.test(String(settings.vatNumber || ""))) {
    doc.zatcaQr = zatcaQrBase64({
      sellerName: settings.companyName || req.company.name,
      vatNumber: settings.vatNumber,
      timestamp: doc.issuedAt,
      total: doc.total,
      vatAmount: doc.tax
    });
    try {
      doc.zatcaQrSvg = await QRCode.toString(doc.zatcaQr, { type: "svg", margin: 1, width: 180, errorCorrectionLevel: "M" });
    } catch (e) { doc.zatcaQrSvg = ""; }
  }
  return doc;
}

// ---- POS ----
app.post("/api/pos/checkout", requireDb, auth, requirePermission("pos", "create"), async (req, res) => {
  const body = req.body || {};
  const itemsIn = Array.isArray(body.items) ? body.items : [];
  if (!itemsIn.length) return res.status(400).json({ error: "Cart is empty / السلة فاضية" });
  const discount = round2(body.discount);
  if (discount > 0 && !canCapability(req.user, "pos.discount", req.company) &&
      !canCapability(req.user, "sales.discount", req.company)) {
    return res.status(403).json({ error: "Forbidden: missing capability pos.discount" });
  }
  let shift = null;
  if (body.shiftId) {
    shift = await scopedDoc("posShifts", body.shiftId, req.user.companyId);
    if (!shift || shift.status !== "open") return res.status(400).json({ error: "Shift is not open / الوردية غير مفتوحة" });
  }
  const items = [];
  for (const item of itemsIn) {
    const product = await scopedDoc("products", item.productId, req.user.companyId);
    if (!product) return res.status(400).json({ error: "Product does not belong to your company" });
    const qty = Number(item.qty) || 0;
    if (qty <= 0) return res.status(400).json({ error: "Quantity must be above zero" });
    items.push({
      productId: product._id, name: product.name, qty,
      price: item.price !== undefined ? round2(item.price) : round2(product.price),
      cost: round2(product.cost)
    });
  }
  const settings = await getSettings(req.user.companyId);
  const taxRate = body.taxRate !== undefined ? Number(body.taxRate) : (settings.taxRate || 0);
  const count = await models.sales.countDocuments({ companyId: req.user.companyId });
  const doc = computeDerived("sales", {
    _id: newId("pos"), companyId: req.user.companyId,
    number: "POS-" + (1001 + count),
    customerId: body.customerId || "",
    date: new Date().toISOString().slice(0, 10),
    items, discount, taxRate,
    status: "paid",
    paymentMethod: body.paymentMethod === "card" ? "card" : "cash",
    invoiceType: body.invoiceType || settings.defaultInvoiceType || "simplified",
    buyerVat: body.buyerVat || "",
    source: "pos",
    shiftId: shift ? shift._id : "",
    paidAmount: round2(body.paidAmount)
  });
  doc.changeAmount = round2(Math.max(0, doc.paidAmount - doc.total));
  if (doc.customerId && !(await scopedDoc("customers", doc.customerId, req.user.companyId))) {
    return res.status(400).json({ error: "Customer does not belong to your company" });
  }
  await attachZatcaQr(doc, req);
  const created = await models.sales.create(doc);
  await applyInvoice("sales", created.toObject(), 1);
  await syncJournalForSource("sales", created.toObject(), req.user.companyId, req.user);
  if (shift) {
    shift.salesCount = (shift.salesCount || 0) + 1;
    shift.salesTotal = round2((shift.salesTotal || 0) + created.total);
    if (created.paymentMethod === "card") shift.cardTotal = round2((shift.cardTotal || 0) + created.total);
    else shift.cashTotal = round2((shift.cashTotal || 0) + created.total);
    shift.expectedCash = round2((shift.openingCash || 0) + (shift.cashTotal || 0));
    await shift.save();
  }
  res.status(201).json({ invoice: maskDoc("sales", created, req), shift: shift ? maskDoc("posShifts", shift, req) : null });
});

app.post("/api/pos/shifts/open", requireDb, auth, requirePermission("pos", "create"), requireCapability("pos.shift_close"), async (req, res) => {
  const existing = await models.posShifts.findOne({ companyId: req.user.companyId, status: "open", cashier: req.user.name });
  if (existing) return res.status(409).json({ error: "You already have an open shift / عندك وردية مفتوحة بالفعل", shift: maskDoc("posShifts", existing, req) });
  const count = await models.posShifts.countDocuments({ companyId: req.user.companyId });
  const shift = await models.posShifts.create({
    _id: newId("shf"), companyId: req.user.companyId,
    number: "SHIFT-" + (101 + count), cashier: req.user.name,
    openedAt: new Date().toISOString(), closedAt: "",
    openingCash: round2(req.body && req.body.openingCash),
    closingCash: 0, expectedCash: round2(req.body && req.body.openingCash),
    difference: 0, salesCount: 0, salesTotal: 0, cashTotal: 0, cardTotal: 0, status: "open"
  });
  res.status(201).json(maskDoc("posShifts", shift, req));
});

app.post("/api/pos/shifts/:id/close", requireDb, auth, requirePermission("pos", "edit"), requireCapability("pos.shift_close"), async (req, res) => {
  const shift = await scopedDoc("posShifts", req.params.id, req.user.companyId);
  if (!shift) return res.status(404).json({ error: "Shift not found" });
  if (shift.status !== "open") return res.status(400).json({ error: "Shift already closed" });
  const shiftSales = await models.sales.find({ companyId: req.user.companyId, shiftId: shift._id }).lean();
  shift.salesCount = shiftSales.length;
  shift.salesTotal = round2(shiftSales.reduce((a, s) => a + (s.total || 0), 0));
  shift.cashTotal = round2(shiftSales.filter((s) => s.paymentMethod !== "card").reduce((a, s) => a + (s.total || 0), 0));
  shift.cardTotal = round2(shiftSales.filter((s) => s.paymentMethod === "card").reduce((a, s) => a + (s.total || 0), 0));
  shift.expectedCash = round2((shift.openingCash || 0) + shift.cashTotal);
  shift.closingCash = round2(req.body && req.body.closingCash);
  shift.difference = round2(shift.closingCash - shift.expectedCash);
  shift.closedAt = new Date().toISOString();
  shift.status = "closed";
  await shift.save();
  res.json(maskDoc("posShifts", shift, req));
});

// ---- AI assistant (local intent engine over real company data) ----
app.post("/api/assistant/ask", requireDb, auth, requirePermission("assistant", "view"), async (req, res) => {
  const question = String((req.body && req.body.question) || "").trim();
  if (!question) return res.status(400).json({ error: "Question is required" });
  const settings = await getSettings(req.user.companyId);
  const result = await assistantAnswer({
    models, companyId: req.user.companyId, user: req.user, company: req.company,
    question, lang: (req.body && req.body.lang) || "ar", can, settings
  });
  // Optional: if an OpenAI key is configured, let it phrase the grounded
  // local answer more naturally. Numbers always come from the local engine.
  if (process.env.OPENAI_API_KEY && result.intent !== "denied" && typeof fetch === "function") {
    try {
      const aiRes = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + process.env.OPENAI_API_KEY },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || "gpt-4o-mini",
          messages: [
            { role: "system", content: "You are an ERP assistant. Rephrase the grounded answer naturally in the user's language. Never change any number or invent data." },
            { role: "user", content: "Question: " + question + "\nGrounded answer: " + result.answer }
          ],
          temperature: 0.2
        })
      });
      if (aiRes.ok) {
        const data = await aiRes.json();
        const text = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
        if (text) result.answer = text.trim();
        result.engine = "openai+local";
      }
    } catch (err) { /* local answer stands */ }
  }
  res.json({ ...result, engine: result.engine || "local" });
});

// ---- Fingerprint attendance ----
async function applyPunches(companyId, rows) {
  const employees = await models.employees.find({ companyId }).lean();
  const byCode = {};
  const byName = {};
  employees.forEach((e) => {
    if (e.fingerprintId) byCode[String(e.fingerprintId).trim()] = e;
    byName[String(e.name || "").trim().toLowerCase()] = e;
  });
  let imported = 0;
  const skipped = [];
  const grouped = {};
  for (const raw of rows) {
    const punch = normalizePunch(raw || {});
    if (!punch) { skipped.push({ row: raw, reason: "bad datetime" }); continue; }
    const employee = (punch.code && byCode[punch.code]) || (punch.name && byName[punch.name.toLowerCase()]);
    if (!employee) { skipped.push({ row: raw, reason: "employee not found: " + (punch.code || punch.name) }); continue; }
    const key = employee._id + "|" + punch.date;
    grouped[key] = grouped[key] || { employee, date: punch.date, times: [] };
    grouped[key].times.push(punch);
  }
  for (const group of Object.values(grouped)) {
    const times = group.times.map((t) => t.time).sort();
    const checkIn = times[0];
    const checkOut = times.length > 1 ? times[times.length - 1] : "";
    const late = checkIn > "09:15";
    let record = await models.attendance.findOne({ companyId, employeeId: group.employee._id, date: group.date });
    if (record) {
      if (!record.checkIn || checkIn < record.checkIn) record.checkIn = checkIn;
      if (checkOut && (!record.checkOut || checkOut > record.checkOut)) record.checkOut = checkOut;
      record.status = late && record.status !== "absent" ? "late" : "present";
      record.source = "fingerprint";
      await record.save();
    } else {
      record = await models.attendance.create({
        _id: newId("att"), companyId, employeeId: group.employee._id, date: group.date,
        checkIn, checkOut, status: late ? "late" : "present", source: "fingerprint"
      });
    }
    imported += group.times.length;
  }
  return { imported, skipped: skipped.slice(0, 20), skippedCount: skipped.length, days: Object.keys(grouped).length };
}

app.post("/api/fingerprint/import", requireDb, auth, requirePermission("fingerprint", "create"), requireCapability("fingerprint.import"), async (req, res) => {
  const rows = Array.isArray(req.body && req.body.rows) ? req.body.rows : [];
  if (!rows.length) return res.status(400).json({ error: "No punch rows / مفيش بصمات في الملف" });
  if (rows.length > 5000) return res.status(400).json({ error: "Too many rows (max 5000)" });
  const result = await applyPunches(req.user.companyId, rows);
  res.json({ ok: true, ...result });
});

app.post("/api/fingerprint/punch", requireDb, auth, requirePermission("fingerprint", "create"), async (req, res) => {
  const now = new Date();
  const date = now.toISOString().slice(0, 10);
  const time = now.toISOString().slice(11, 16);
  let employee = null;
  if (req.body && req.body.employeeId) {
    employee = await scopedDoc("employees", req.body.employeeId, req.user.companyId);
  } else {
    employee = await models.employees.findOne({ companyId: req.user.companyId, email: req.user.email });
  }
  if (!employee) return res.status(400).json({ error: "No employee record linked to your account / مفيش سجل موظف مربوط بحسابك" });
  const type = req.body && req.body.type === "out" ? "out" : "in";
  let record = await models.attendance.findOne({ companyId: req.user.companyId, employeeId: employee._id, date });
  if (!record) {
    record = await models.attendance.create({
      _id: newId("att"), companyId: req.user.companyId, employeeId: employee._id, date,
      checkIn: type === "in" ? time : "", checkOut: type === "out" ? time : "",
      status: time > "09:15" && type === "in" ? "late" : "present", source: "manual-punch"
    });
  } else {
    if (type === "in" && !record.checkIn) record.checkIn = time;
    if (type === "out") record.checkOut = time;
    record.source = "manual-punch";
    await record.save();
  }
  res.json({ ok: true, attendance: maskDoc("attendance", record, req) });
});

app.post("/api/fingerprint/api-key", requireDb, auth, requirePermission("fingerprint", "edit"), requireCapability("fingerprint.devices"), async (req, res) => {
  const plain = "fp_" + crypto.randomBytes(24).toString("hex");
  const hash = crypto.createHash("sha256").update(plain).digest("hex");
  await models.settings.updateOne(
    { _id: req.user.companyId },
    { $set: { fpApiKeyHash: hash, _id: req.user.companyId, companyId: req.user.companyId } },
    { upsert: true }
  );
  res.json({
    ok: true, apiKey: plain, companyId: req.user.companyId,
    endpoint: "/api/fingerprint/device-punch",
    note: "Save this key now, it will not be shown again. A local agent on the device network POSTs punches with header x-api-key."
  });
});

// Local-agent endpoint: no user session, per-company API key instead.
app.post("/api/fingerprint/device-punch", requireDb, async (req, res) => {
  const companyId = String((req.body && req.body.companyId) || req.headers["x-company-id"] || "");
  const apiKey = String(req.headers["x-api-key"] || "");
  if (!companyId || !apiKey) return res.status(401).json({ error: "companyId and x-api-key are required" });
  const settings = await models.settings.findOne({ companyId }).lean();
  const hash = crypto.createHash("sha256").update(apiKey).digest("hex");
  if (!settings || !settings.fpApiKeyHash || settings.fpApiKeyHash !== hash) {
    return res.status(401).json({ error: "Invalid API key" });
  }
  const rows = Array.isArray(req.body.rows) ? req.body.rows : [req.body];
  const result = await applyPunches(companyId, rows);
  res.json({ ok: true, ...result });
});

app.get("/api/:collection", requireDb, auth, collectionGuard("view"), async (req, res) => {
  const collection = req.params.collection;
  const docs = await models[collection].find({ companyId: req.user.companyId }).sort({ createdAt: -1 });
  let rows = docs.map((d) => maskDoc(collection, d, req));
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
  res.json(maskDoc(req.params.collection, doc, req));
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
  if (collection === "sales" && Number(doc.discount || 0) > 0 &&
      !canCapability(req.user, "sales.discount", req.company)) {
    return res.status(403).json({ error: "Forbidden: missing capability sales.discount" });
  }
  if (collection === "purchases" && doc.status === "paid" &&
      !canCapability(req.user, "purchases.approve", req.company)) {
    return res.status(403).json({ error: "Forbidden: missing capability purchases.approve" });
  }
  if (collection === "users") {
    const explicitCustom = Object.prototype.hasOwnProperty.call(req.body || {}, "customPermissions");
    const guardError = validateUserManagement(req, null, doc, explicitCustom);
    if (guardError) return res.status(403).json({ error: guardError });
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
  if (collection === "revenues" && !String(doc.source || "").trim()) {
    return res.status(400).json({ error: "مصدر الإيراد مطلوب: الإيراد جاي منين؟ / Revenue source is required" });
  }
  if (collection === "expenses" && !String(doc.category || "").trim()) {
    return res.status(400).json({ error: "تصنيف المصروف مطلوب للتوجيه المحاسبي / Expense category is required" });
  }
  if ((collection === "revenues" || collection === "expenses") && !(Number(doc.amount) > 0)) {
    return res.status(400).json({ error: "Amount must be greater than zero" });
  }
  if (collection === "accounts") {
    doc.code = String(doc.code || "").trim();
    doc.nameAr = String(doc.nameAr || doc.name || "").trim();
    doc.nameEn = String(doc.nameEn || doc.nameAr).trim();
    doc.name = doc.nameAr;
    if (!doc.code || !doc.nameAr) return res.status(400).json({ error: "Account code and Arabic name are required" });
    if (!["asset", "liability", "equity", "revenue", "expense"].includes(doc.type)) {
      return res.status(400).json({ error: "Invalid account type" });
    }
    if (!["debit", "credit"].includes(doc.normalBalance)) {
      doc.normalBalance = ["asset", "expense"].includes(doc.type) ? "debit" : "credit";
    }
    doc.isSystem = false;
    if (await models.accounts.findOne({ companyId: req.user.companyId, code: doc.code })) {
      return res.status(409).json({ error: "Account code already exists in your company" });
    }
  }
  if (collection === "sales") await attachZatcaQr(doc, req);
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
  if (collection === "reReservations" && created.unitId) {
    await models.reUnits.updateOne(
      { _id: created.unitId, companyId: req.user.companyId },
      { $set: { status: created.status === "sold" ? "sold" : "reserved" } }
    );
  }
  if (collection === "stockMovements") await adjustProductStock(created.productId, created.qty || 0, req.user.companyId);
  await syncJournalForSource(collection, created.toObject(), req.user.companyId, req.user);
  res.status(201).json(maskDoc(collection, created, req));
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
  if (collection === "sales" && Number(merged.discount || 0) > Number(old.discount || 0) &&
      !canCapability(req.user, "sales.discount", req.company)) {
    return res.status(403).json({ error: "Forbidden: missing capability sales.discount" });
  }
  if (collection === "purchases" && merged.status === "paid" && old.status !== "paid" &&
      !canCapability(req.user, "purchases.approve", req.company)) {
    return res.status(403).json({ error: "Forbidden: missing capability purchases.approve" });
  }
  if (collection === "students" && Number(merged.feesTotal || 0) < Number(old.feesTotal || 0) &&
      !canCapability(req.user, "fees.discount", req.company)) {
    return res.status(403).json({ error: "Forbidden: missing capability fees.discount" });
  }
  if (collection === "users") {
    if (!COMPANY_ROLES.includes(merged.role)) return res.status(400).json({ error: "Invalid company role" });
    const explicitCustom = Object.prototype.hasOwnProperty.call(req.body || {}, "customPermissions");
    const guardError = validateUserManagement(req, old, merged, explicitCustom);
    if (guardError) return res.status(403).json({ error: guardError });
    if (body.password && existing._id !== req.user.id &&
        !canCapability(req.user, "users.reset_password", req.company)) {
      return res.status(403).json({ error: "Forbidden: missing capability users.reset_password" });
    }
    if (merged.email) {
      const dup = await models.users.findOne({ email: String(merged.email).toLowerCase(), _id: { $ne: old._id } });
      if (dup) return res.status(409).json({ error: "Email already registered" });
      merged.email = String(merged.email).toLowerCase();
    }
    if (body.password) merged.passwordHash = await bcrypt.hash(body.password, 10);
    delete merged.password;
  }
  if (collection === "revenues" && !String(merged.source || "").trim()) {
    return res.status(400).json({ error: "مصدر الإيراد مطلوب: الإيراد جاي منين؟ / Revenue source is required" });
  }
  if (collection === "expenses" && !String(merged.category || "").trim()) {
    return res.status(400).json({ error: "تصنيف المصروف مطلوب للتوجيه المحاسبي / Expense category is required" });
  }
  if (collection === "accounts") {
    if (!canCapability(req.user, "accounting.manage_accounts", req.company)) {
      return res.status(403).json({ error: "Forbidden: missing capability accounting.manage_accounts" });
    }
    if (old.isSystem && merged.code !== old.code) {
      return res.status(400).json({ error: "System account code cannot be changed" });
    }
    merged.nameAr = String(merged.nameAr || merged.name || "").trim();
    merged.nameEn = String(merged.nameEn || merged.nameAr).trim();
    merged.name = merged.nameAr;
    merged.isSystem = !!old.isSystem;
    const dupAccount = await models.accounts.findOne({ companyId: req.user.companyId, code: merged.code, _id: { $ne: old._id } });
    if (dupAccount) return res.status(409).json({ error: "Account code already exists in your company" });
  }
  if (collection === "sales" || collection === "purchases") await applyInvoice(collection, old, -1);
  if (collection === "fees") await adjustStudentFees(old.studentId, -(old.amount || 0), req.user.companyId);
  if (collection === "stockMovements") await adjustProductStock(old.productId, -(old.qty || 0), req.user.companyId);
  if (collection === "sales") await attachZatcaQr(merged, req);
  Object.assign(existing, merged);
  await existing.save();
  if (collection === "sales" || collection === "purchases") await applyInvoice(collection, existing.toObject(), 1);
  if (collection === "fees") await adjustStudentFees(existing.studentId, existing.amount || 0, req.user.companyId);
  if (collection === "stockMovements") await adjustProductStock(existing.productId, existing.qty || 0, req.user.companyId);
  if (collection === "reReservations") {
    if (old.unitId && old.unitId !== existing.unitId) {
      await models.reUnits.updateOne({ _id: old.unitId, companyId: req.user.companyId }, { $set: { status: "available" } });
    }
    if (existing.unitId) {
      await models.reUnits.updateOne(
        { _id: existing.unitId, companyId: req.user.companyId },
        { $set: { status: existing.status === "sold" ? "sold" : existing.status === "cancelled" ? "available" : "reserved" } }
      );
    }
  }
  await syncJournalForSource(collection, existing.toObject(), req.user.companyId, req.user);
  res.json(maskDoc(collection, existing, req));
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
  if (collection === "users" && req.user.role === "manager" && ["admin", "superadmin"].includes(existing.role)) {
    return res.status(403).json({ error: "Manager cannot delete admin or superadmin accounts" });
  }
  if (collection === "attendance" && !canCapability(req.user, "attendance.approve", req.company)) {
    return res.status(403).json({ error: "Forbidden: missing capability attendance.approve" });
  }
  const old = existing.toObject();
  if (collection === "accounts" && old.isSystem) {
    return res.status(400).json({ error: "System accounts cannot be deleted" });
  }
  if (collection === "sales" || collection === "purchases") await applyInvoice(collection, old, -1);
  if (collection === "fees") await adjustStudentFees(old.studentId, -(old.amount || 0), req.user.companyId);
  if (collection === "stockMovements") await adjustProductStock(old.productId, -(old.qty || 0), req.user.companyId);
  await existing.deleteOne();
  if (collection === "reReservations" && old.unitId) {
    await models.reUnits.updateOne({ _id: old.unitId, companyId: req.user.companyId }, { $set: { status: "available" } });
  }
  await removeJournalForSource(collection, old._id, req.user.companyId);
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
