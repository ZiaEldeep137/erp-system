const bcrypt = require("bcryptjs");
const { models, COLLECTIONS } = require("./models");
const buildSeed = require("./seedData");
const { ACTIVITY_MODULES } = require("./permissions");
const { ensureChart, migrateAccounting } = require("./accounting");

async function hashUser(row, companyId) {
  const doc = { ...row, _id: row.id, companyId: companyId !== undefined ? companyId : (row.companyId || "") };
  delete doc.id;
  if (doc.password) doc.passwordHash = await bcrypt.hash(doc.password, 10);
  if (!doc.passwordHash) doc.passwordHash = await bcrypt.hash("password123", 10);
  delete doc.password;
  return doc;
}

async function insertDataset(data, companyId) {
  for (const collection of COLLECTIONS) {
    const rows = data[collection] || [];
    if (!rows.length) continue;
    const docs = [];
    for (const row of rows) {
      if (collection === "users") {
        docs.push(await hashUser(row, companyId));
        continue;
      }
      const doc = { ...row, _id: row.id, companyId };
      delete doc.id;
      if ((collection === "customers" || collection === "suppliers") && doc.balance === undefined) {
        const invoices = collection === "customers" ? data.sales : data.purchases;
        const key = collection === "customers" ? "customerId" : "supplierId";
        doc.balance = (invoices || [])
          .filter((inv) => inv[key] === row.id && inv.status === "pending")
          .reduce((sum, inv) => sum + (inv.total || 0), 0);
      }
      docs.push(doc);
    }
    await models[collection].insertMany(docs, { ordered: false });
  }
  if (data.settings) {
    await models.settings.updateOne(
      { _id: companyId },
      { $set: { ...data.settings, _id: companyId, companyId } },
      { upsert: true }
    );
  }
}

async function insertMultiSeed() {
  const seed = buildSeed.buildMultiSeed();
  for (const company of seed.companies) {
    const doc = { ...company, _id: company.id, enabledModules: ACTIVITY_MODULES[company.activity] || ACTIVITY_MODULES.all };
    delete doc.id;
    await models.companies.updateOne({ _id: doc._id }, { $setOnInsert: doc }, { upsert: true });
    const existing = await models.users.countDocuments({ companyId: company.id });
    if (!existing) await insertDataset(seed.datasets[company.id], company.id);
  }
  const superDoc = await hashUser(seed.superadmin, "");
  await models.users.updateOne({ email: seed.superadmin.email }, { $setOnInsert: superDoc }, { upsert: true });
  return seed;
}

async function ensureSuperadmin() {
  const existing = await models.users.findOne({ role: "superadmin" });
  if (existing) return existing;
  const byEmail = await models.users.findOne({ email: "superadmin@erp.local" });
  if (byEmail) {
    byEmail.role = "superadmin";
    byEmail.companyId = "";
    await byEmail.save();
    return byEmail;
  }
  const seed = buildSeed.buildMultiSeed();
  const doc = await hashUser(seed.superadmin, "");
  return models.users.create(doc);
}

async function ensureDemoCompanyUsers(companyId) {
  const wanted = [
    { id: "u-hr-" + companyId, name: "ريم الشريف", email: "hr@erp.local", password: "hr123", role: "hr", title: "مديرة الموارد البشرية", department: "الموارد البشرية" },
    { id: "u-accountant-" + companyId, name: "منى عبد العزيز", email: "accountant@erp.local", password: "account123", role: "accountant", title: "محاسبة أولى", department: "المحاسبة" }
  ];
  for (const row of wanted) {
    const exists = await models.users.findOne({ email: row.email });
    if (!exists) await models.users.create(await hashUser({ ...row, phone: "", avatar: "" }, companyId));
  }
}

async function migrateExisting() {
  const companyCount = await models.companies.countDocuments();
  const userCount = await models.users.countDocuments();
  if (companyCount === 0 && userCount === 0) {
    await insertMultiSeed();
    const seededCompanies = await models.companies.find({}).lean();
    for (const c of seededCompanies) {
      await ensureChart(c._id);
      await migrateAccounting(c._id);
    }
    return { seeded: true, migrated: false };
  }
  let company = await models.companies.findOne({}).sort({ createdAt: 1 });
  let migrated = false;
  if (!company) {
    const oldSettings = await models.settings.findOne({}).lean();
    const ends = new Date();
    ends.setFullYear(ends.getFullYear() + 1);
    company = await models.companies.create({
      _id: "comp-default",
      name: (oldSettings && oldSettings.companyName) || "شركة النور التجارية",
      slug: "default-company",
      logo: (oldSettings && oldSettings.logo) || "",
      primaryColor: (oldSettings && oldSettings.primaryColor) || "#14b8a6",
      activity: "all",
      enabledModules: ACTIVITY_MODULES.all,
      plan: "enterprise",
      seatLimit: 100,
      subscriptionStatus: "active",
      subscriptionEndsAt: ends.toISOString().slice(0, 10),
      currency: (oldSettings && oldSettings.currency) || "EGP",
      phone: (oldSettings && oldSettings.whatsapp) || "",
      email: "",
      address: "",
      createdBy: "migration"
    });
    migrated = true;
  }
  const orphanFilter = { $or: [{ companyId: { $exists: false } }, { companyId: null }, { companyId: "" }] };
  for (const collection of COLLECTIONS) {
    const filter = collection === "users"
      ? { ...orphanFilter, role: { $ne: "superadmin" } }
      : orphanFilter;
    const result = await models[collection].updateMany(filter, { $set: { companyId: company._id } });
    if (result.modifiedCount) migrated = true;
  }
  const settingsResult = await models.settings.updateMany(orphanFilter, { $set: { companyId: company._id } });
  if (settingsResult.modifiedCount) migrated = true;
  const companies = await models.companies.find({}).lean();
  for (const c of companies) {
    const settings = await models.settings.findOne({ companyId: c._id });
    if (!settings) {
      await models.settings.create({
        _id: c._id, companyId: c._id, companyName: c.name, currency: c.currency || "EGP",
        taxRate: 14, theme: "dark", whatsapp: c.phone || "", logo: c.logo || "",
        primaryColor: c.primaryColor || "#14b8a6"
      });
    }
    const enabled = (!c.enabledModules || !c.enabledModules.length)
      ? (ACTIVITY_MODULES[c.activity] || ACTIVITY_MODULES.all).slice()
      : c.enabledModules.slice();
    const presetModules = ACTIVITY_MODULES[c.activity] || ACTIVITY_MODULES.all;
    for (const m of ["accounts", "journal", "assistant", "fingerprint"]) if (!enabled.includes(m)) enabled.push(m);
    for (const m of ["pos", "contracts", "progressBillings", "subcontractors", "siteExpenses",
      "reProjects", "reUnits", "reReservations", "rePayments", "reInvestors"]) {
      if (presetModules.includes(m) && !enabled.includes(m)) enabled.push(m);
    }
    await models.companies.updateOne({ _id: c._id }, { $set: { enabledModules: enabled } });
    await ensureChart(c._id);
    await migrateAccounting(c._id);
  }
  // Demo construction/real-estate company (added with POS/ZATCA/AI/fingerprint release)
  const constructionCompany = await models.companies.findById("comp-construction");
  if (!constructionCompany) {
    const seed = buildSeed.buildMultiSeed();
    const companyDoc = seed.companies.find((c) => c.id === "comp-construction");
    if (companyDoc) {
      const doc = { ...companyDoc, _id: companyDoc.id, enabledModules: ACTIVITY_MODULES[companyDoc.activity] || ACTIVITY_MODULES.all };
      delete doc.id;
      await models.companies.create(doc);
      await insertDataset(seed.datasets["comp-construction"], "comp-construction");
      await ensureChart("comp-construction");
      await migrateAccounting("comp-construction");
    }
  }
  await ensureSuperadmin();
  if (migrated) await ensureDemoCompanyUsers(company._id);
  return { seeded: false, migrated, companyId: company._id };
}

async function seedIfEmpty() {
  const result = await migrateExisting();
  return result.seeded || result.migrated;
}

async function resetCompanyData(companyId) {
  const company = await models.companies.findById(companyId).lean();
  if (!company) throw new Error("Company not found");
  for (const collection of COLLECTIONS) {
    if (collection === "users") continue;
    await models[collection].deleteMany({ companyId });
  }
  await models.journalEntries.deleteMany({ companyId });
  await models.settings.deleteMany({ companyId });
  const seed = buildSeed.buildMultiSeed();
  let data = seed.datasets[companyId];
  if (!data) {
    if (company.activity === "school") data = buildSeed.buildSchoolSeed();
    else if (company.activity === "services") data = buildSeed.buildServicesSeed();
    else if (company.activity === "construction" || company.activity === "real_estate") data = buildSeed.buildConstructionSeed();
    else data = buildSeed();
    Object.keys(data).forEach((key) => {
      if (Array.isArray(data[key])) {
        data[key] = data[key].map((row) => ({ ...row, id: companyId + "-" + row.id, companyId }));
      }
    });
    const idMap = {};
    Object.keys(data).forEach((key) => {
      if (!Array.isArray(data[key])) return;
      data[key].forEach((row) => { idMap[row.id.replace(companyId + "-", "")] = row.id; });
    });
    const walk = (value) => {
      if (typeof value === "string" && idMap[value]) return idMap[value];
      if (Array.isArray(value)) return value.map(walk);
      if (value && typeof value === "object") Object.keys(value).forEach((k) => { value[k] = walk(value[k]); });
      return value;
    };
    data = walk(data);
  }
  const withoutUsers = { ...data, users: [] };
  await insertDataset(withoutUsers, companyId);
  await ensureChart(companyId);
  await migrateAccounting(companyId);
  return true;
}

async function resetDatabase() {
  for (const collection of COLLECTIONS) await models[collection].deleteMany({});
  await models.journalEntries.deleteMany({});
  await models.settings.deleteMany({});
  await models.companies.deleteMany({});
  await insertMultiSeed();
  return true;
}

async function importCompanyData(companyId, data) {
  const existingUsers = await models.users.find({ companyId }).lean();
  const hashByEmail = {};
  existingUsers.forEach((u) => { hashByEmail[String(u.email).toLowerCase()] = u.passwordHash; });
  for (const collection of COLLECTIONS) {
    await models[collection].deleteMany({ companyId });
  }
  await models.journalEntries.deleteMany({ companyId });
  await models.settings.deleteMany({ companyId });
  for (const collection of COLLECTIONS) {
    const rows = data[collection] || [];
    if (!rows.length) continue;
    const docs = [];
    for (const row of rows) {
      const doc = {
        ...row,
        _id: row.id || collection.slice(0, 3) + "-" + Date.now().toString(36) + Math.floor(Math.random() * 99999),
        companyId
      };
      delete doc.id;
      if (collection === "users") {
        if (doc.role === "superadmin") continue;
        const email = String(doc.email || "").toLowerCase();
        if (!email) continue;
        const clash = await models.users.findOne({ email, companyId: { $ne: companyId } });
        if (clash) continue;
        doc.email = email;
        if (doc.password) doc.passwordHash = await bcrypt.hash(doc.password, 10);
        if (!doc.passwordHash) doc.passwordHash = hashByEmail[email] || await bcrypt.hash("password123", 10);
        delete doc.password;
      }
      docs.push(doc);
    }
    if (docs.length) await models[collection].insertMany(docs, { ordered: false });
  }
  if (data.settings) {
    await models.settings.updateOne(
      { _id: companyId },
      { $set: { ...data.settings, _id: companyId, companyId } },
      { upsert: true }
    );
  }
  await ensureChart(companyId);
  await migrateAccounting(companyId);
  return true;
}

async function importDatabase(data) {
  const company = await models.companies.findOne({}).sort({ createdAt: 1 });
  if (!company) throw new Error("No company to import into");
  return importCompanyData(company._id, data);
}

module.exports = {
  seedIfEmpty, migrateExisting, resetDatabase, resetCompanyData,
  importDatabase, importCompanyData, insertDataset, insertMultiSeed, ensureSuperadmin
};
