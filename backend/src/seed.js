const bcrypt = require("bcryptjs");
const { models, COLLECTIONS } = require("./models");
const buildSeed = require("./seedData");

async function insertSeed(data) {
  for (const collection of COLLECTIONS) {
    const rows = data[collection] || [];
    if (!rows.length) continue;
    const docs = [];
    for (const row of rows) {
      const doc = { ...row, _id: row.id };
      delete doc.id;
      if (collection === "users") {
        doc.passwordHash = await bcrypt.hash(row.password || "password123", 10);
        delete doc.password;
      }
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
  await models.settings.updateOne(
    { _id: "settings" },
    { $set: { ...data.settings, _id: "settings" } },
    { upsert: true }
  );
}

async function seedIfEmpty() {
  const userCount = await models.users.countDocuments();
  if (userCount > 0) return false;
  await insertSeed(buildSeed());
  return true;
}

async function resetDatabase() {
  for (const collection of COLLECTIONS) {
    await models[collection].deleteMany({});
  }
  await models.settings.deleteMany({});
  await insertSeed(buildSeed());
  return true;
}

async function importDatabase(data) {
  const existingUsers = await models.users.find({}).lean();
  const hashByEmail = {};
  existingUsers.forEach((u) => { hashByEmail[String(u.email).toLowerCase()] = u.passwordHash; });
  for (const collection of COLLECTIONS) {
    await models[collection].deleteMany({});
  }
  await models.settings.deleteMany({});
  const prepared = { ...data };
  prepared.users = (data.users || []).map((u) => ({
    ...u,
    password: u.password || null,
    passwordHash: hashByEmail[String(u.email || "").toLowerCase()] || null
  }));
  for (const collection of COLLECTIONS) {
    const rows = prepared[collection] || [];
    if (!rows.length) continue;
    const docs = [];
    for (const row of rows) {
      const doc = { ...row, _id: row.id || collection.slice(0, 3) + "-" + Date.now().toString(36) + Math.floor(Math.random() * 99999) };
      delete doc.id;
      if (collection === "users") {
        if (doc.password) doc.passwordHash = await bcrypt.hash(doc.password, 10);
        if (!doc.passwordHash) doc.passwordHash = await bcrypt.hash("password123", 10);
        delete doc.password;
      }
      docs.push(doc);
    }
    await models[collection].insertMany(docs, { ordered: false });
  }
  if (data.settings) {
    await models.settings.updateOne(
      { _id: "settings" },
      { $set: { ...data.settings, _id: "settings" } },
      { upsert: true }
    );
  }
  return true;
}

module.exports = { seedIfEmpty, resetDatabase, importDatabase, insertSeed };
