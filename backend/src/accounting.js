const { models } = require("./models");

const DEFAULT_ACCOUNTS = [
  ["1010", "الخزينة / النقدية", "Cash", "asset", "debit"],
  ["1020", "البنك", "Bank", "asset", "debit"],
  ["1030", "العملاء / المدينون", "Accounts Receivable", "asset", "debit"],
  ["1040", "المخزون", "Inventory", "asset", "debit"],
  ["1050", "ضريبة القيمة المضافة مدينة", "VAT Receivable", "asset", "debit"],
  ["2010", "الموردون / الدائنون", "Accounts Payable", "liability", "credit"],
  ["2020", "ضريبة القيمة المضافة مستحقة", "VAT Payable", "liability", "credit"],
  ["2030", "رواتب مستحقة", "Salaries Payable", "liability", "credit"],
  ["2040", "قروض", "Loans", "liability", "credit"],
  ["3010", "رأس المال", "Capital", "equity", "credit"],
  ["3020", "أرباح مرحلة", "Retained Earnings", "equity", "credit"],
  ["4010", "إيرادات المبيعات", "Sales Revenue", "revenue", "credit"],
  ["4020", "إيرادات خدمات", "Service Revenue", "revenue", "credit"],
  ["4030", "إيرادات رسوم دراسية", "School Fees Revenue", "revenue", "credit"],
  ["4040", "إيرادات أخرى", "Other Revenue", "revenue", "credit"],
  ["4050", "خصم مسموح به", "Discounts Allowed", "expense", "debit"],
  ["4060", "خصم مكتسب", "Discounts Received", "revenue", "credit"],
  ["5010", "تكلفة البضاعة المباعة", "Cost of Goods Sold", "expense", "debit"],
  ["5020", "مصروفات رواتب", "Salaries Expense", "expense", "debit"],
  ["5030", "مصروفات إيجار", "Rent Expense", "expense", "debit"],
  ["5040", "مصروفات مرافق", "Utilities Expense", "expense", "debit"],
  ["5050", "مصروفات تسويق", "Marketing Expense", "expense", "debit"],
  ["5060", "تسويات مخزون", "Inventory Adjustment", "expense", "debit"],
  ["5090", "مصروفات أخرى", "Other Expenses", "expense", "debit"],
  ["2050", "احتجاز مستخلصات مستحق", "Retention Payable", "liability", "credit"],
  ["2060", "دفعات مقدمة من العملاء", "Customer Advances", "liability", "credit"],
  ["4070", "إيرادات مقاولات", "Contracting Revenue", "revenue", "credit"],
  ["4080", "إيرادات تطوير عقاري", "Real Estate Revenue", "revenue", "credit"],
  ["5070", "تكاليف مواقع ومشاريع", "Site & Project Costs", "expense", "debit"]
].map(([code, nameAr, nameEn, type, normalBalance]) => ({
  code, nameAr, nameEn, name: nameAr, type, normalBalance, isSystem: true
}));

const ACCOUNT_BY_CODE = Object.fromEntries(DEFAULT_ACCOUNTS.map((a) => [a.code, a]));

const EXPENSE_ACCOUNT_BY_CATEGORY = [
  [/إيجار|ايجار|rent/i, "5030"],
  [/مرافق|كهرباء|مياه|إنترنت|انترنت|utilities|electric|water|internet/i, "5040"],
  [/تسويق|إعلان|اعلان|marketing|advertis/i, "5050"],
  [/راتب|رواتب|أجور|اجور|salar|payroll|wage/i, "5020"]
];

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function expenseAccountCode(category, explicit) {
  if (explicit && ACCOUNT_BY_CODE[explicit]) return explicit;
  const text = String(category || "");
  for (const [pattern, code] of EXPENSE_ACCOUNT_BY_CATEGORY) {
    if (pattern.test(text)) return code;
  }
  return "5090";
}

function revenueAccountCode(source, explicit) {
  if (explicit && ACCOUNT_BY_CODE[explicit]) return explicit;
  const text = String(source || "");
  if (/خدمات|صيانة|مشاريع|تدريب|service|project|training|maintenance/i.test(text)) return "4020";
  if (/رسوم|مدرسة|fees|school/i.test(text)) return "4030";
  if (/مبيعات|sales/i.test(text)) return "4010";
  return "4040";
}

function paymentAccountCode(method) {
  const text = String(method || "");
  if (/بنك|تحويل|بطاقة|bank|transfer|card/i.test(text)) return "1020";
  return "1010";
}

async function ensureChart(companyId) {
  if (!companyId) return [];
  const existing = await models.accounts.find({ companyId }).lean();
  const have = new Set(existing.map((a) => a.code));
  const missing = DEFAULT_ACCOUNTS.filter((a) => !have.has(a.code)).map((a) => ({
    _id: "acc-" + companyId + "-" + a.code,
    companyId,
    ...a
  }));
  if (missing.length) {
    await models.accounts.insertMany(missing, { ordered: false }).catch(() => null);
  }
  return models.accounts.find({ companyId }).sort({ code: 1 }).lean();
}

function makeLine(code, debit, credit, memo, chartByCode) {
  const account = (chartByCode && chartByCode[code]) || ACCOUNT_BY_CODE[code] || { code, nameAr: code, nameEn: code };
  return {
    accountCode: code,
    accountNameAr: account.nameAr || account.name || code,
    accountNameEn: account.nameEn || account.name || code,
    debit: round2(debit),
    credit: round2(credit),
    memo: memo || ""
  };
}

function directionText(lines) {
  const debits = lines.filter((l) => l.debit > 0).map((l) => "ح/ " + l.accountNameAr);
  const credits = lines.filter((l) => l.credit > 0).map((l) => "ح/ " + l.accountNameAr);
  return "من " + debits.join(" و") + " إلى " + credits.join(" و");
}

function buildEntry(spec, chartByCode) {
  const lines = spec.lines
    .map(([code, debit, credit, memo]) => makeLine(code, debit, credit, memo, chartByCode))
    .filter((l) => l.debit > 0 || l.credit > 0);
  const totalDebit = round2(lines.reduce((a, l) => a + l.debit, 0));
  const totalCredit = round2(lines.reduce((a, l) => a + l.credit, 0));
  if (!lines.length || totalDebit <= 0) return null;
  if (Math.abs(totalDebit - totalCredit) > 0.01) {
    throw new Error("Unbalanced journal entry for " + spec.sourceType + " " + spec.sourceId +
      ": debit " + totalDebit + " credit " + totalCredit);
  }
  return {
    date: spec.date || new Date().toISOString().slice(0, 10),
    description: spec.description,
    direction: directionText(lines),
    sourceType: spec.sourceType,
    sourceId: spec.sourceId,
    sourceRef: spec.sourceRef || "",
    manual: !!spec.manual,
    lines,
    totalDebit,
    totalCredit
  };
}

async function entrySpecsFor(collection, doc, companyId) {
  const specs = [];
  const id = doc._id || doc.id;
  if (collection === "sales") {
    const customer = doc.customerId ? await models.customers.findOne({ _id: doc.customerId, companyId }).lean() : null;
    const paid = doc.status === "paid";
    const debitAccount = paid ? paymentAccountCode(doc.paymentMethod) : "1030";
    const lines = [
      [debitAccount, doc.total || 0, 0, paid ? "تحصيل فاتورة بيع" : "مستحق على العميل"],
      ["4050", doc.discount || 0, 0, "خصم ممنوح للعميل"],
      ["4010", 0, doc.subtotal || 0, "إيراد بيع قبل الخصم والضريبة"],
      ["2020", 0, doc.tax || 0, "ضريبة قيمة مضافة مستحقة"]
    ];
    let cogs = 0;
    for (const item of doc.items || []) {
      if (!item.productId) continue;
      const product = await models.products.findOne({ _id: item.productId, companyId }).lean();
      const cost = Number(item.cost !== undefined ? item.cost : (product ? product.cost : 0)) || 0;
      cogs += (Number(item.qty) || 0) * cost;
    }
    if (cogs > 0) {
      lines.push(["5010", cogs, 0, "تكلفة البضاعة المباعة"]);
      lines.push(["1040", 0, cogs, "خروج بضاعة من المخزون"]);
    }
    specs.push({
      date: doc.date, sourceType: "sales", sourceId: id, sourceRef: doc.number || "",
      description: "فاتورة بيع " + (doc.number || "") + (customer ? " — العميل: " + customer.name : "") +
        (paid ? " (مدفوعة)" : " (آجلة — مستحقة على العميل)"),
      lines
    });
  }
  if (collection === "purchases") {
    const supplier = doc.supplierId ? await models.suppliers.findOne({ _id: doc.supplierId, companyId }).lean() : null;
    const paid = doc.status === "paid";
    const creditAccount = paid ? paymentAccountCode(doc.paymentMethod) : "2010";
    specs.push({
      date: doc.date, sourceType: "purchases", sourceId: id, sourceRef: doc.number || "",
      description: "فاتورة شراء " + (doc.number || "") + (supplier ? " — المورد: " + supplier.name : "") +
        (paid ? " (مدفوعة)" : " (آجلة — مستحقة للمورد)"),
      lines: [
        ["1040", doc.subtotal || 0, 0, "دخول بضاعة للمخزون"],
        ["1050", doc.tax || 0, 0, "ضريبة قيمة مضافة قابلة للخصم"],
        [creditAccount, 0, doc.total || 0, paid ? "سداد فاتورة شراء" : "مستحق للمورد"],
        ["4060", 0, doc.discount || 0, "خصم مكتسب من المورد"]
      ]
    });
  }
  if (collection === "expenses") {
    specs.push({
      date: doc.date, sourceType: "expenses", sourceId: id, sourceRef: doc.category || "",
      description: "مصروف: " + (doc.title || "") + " — التصنيف: " + (doc.category || "أخرى"),
      lines: [
        [expenseAccountCode(doc.category, doc.accountCode), doc.amount || 0, 0, doc.title || ""],
        [paymentAccountCode(doc.paymentMethod || doc.method), 0, doc.amount || 0, "سداد المصروف"]
      ]
    });
  }
  if (collection === "revenues") {
    specs.push({
      date: doc.date, sourceType: "revenues", sourceId: id, sourceRef: doc.source || "",
      description: "إيراد: " + (doc.title || "") + " — المصدر: " + (doc.source || ""),
      lines: [
        [paymentAccountCode(doc.paymentMethod || doc.method), doc.amount || 0, 0, "تحصيل إيراد من مصدره"],
        [revenueAccountCode(doc.source, doc.accountCode), 0, doc.amount || 0, "مصدر الإيراد: " + (doc.source || "")]
      ]
    });
  }
  if (collection === "payroll") {
    const employee = doc.employeeId ? await models.employees.findOne({ _id: doc.employeeId, companyId }).lean() : null;
    const date = doc.date || ((doc.month || new Date().toISOString().slice(0, 7)) + "-28");
    const net = Number(doc.net !== undefined ? doc.net : (doc.base || 0) + (doc.bonus || 0) - (doc.deductions || 0)) || 0;
    specs.push({
      date, sourceType: "payroll", sourceId: id, sourceRef: doc.month || "",
      description: "استحقاق راتب " + (employee ? employee.name : "") + " — شهر " + (doc.month || ""),
      lines: [
        ["5020", net, 0, "مصروف راتب مستحق"],
        ["2030", 0, net, "راتب مستحق للموظف"]
      ]
    });
    if (doc.paid) {
      specs.push({
        date: doc.paidDate || date, sourceType: "payroll", sourceId: id, sourceRef: doc.month || "",
        description: "صرف راتب " + (employee ? employee.name : "") + " — شهر " + (doc.month || ""),
        lines: [
          ["2030", net, 0, "إقفال الراتب المستحق"],
          [paymentAccountCode(doc.paymentMethod), 0, net, "صرف الراتب"]
        ]
      });
    }
  }
  if (collection === "students") {
    if ((doc.feesTotal || 0) > 0) {
      specs.push({
        date: doc.date || new Date().toISOString().slice(0, 10),
        sourceType: "students", sourceId: id, sourceRef: doc.name || "",
        description: "استحقاق رسوم دراسية — الطالب: " + (doc.name || ""),
        lines: [
          ["1030", doc.feesTotal || 0, 0, "رسوم مستحقة على الطالب / ولي الأمر"],
          ["4030", 0, doc.feesTotal || 0, "إيراد رسوم دراسية"]
        ]
      });
    }
  }
  if (collection === "fees") {
    const student = doc.studentId ? await models.students.findOne({ _id: doc.studentId, companyId }).lean() : null;
    specs.push({
      date: doc.date, sourceType: "fees", sourceId: id, sourceRef: student ? student.name : "",
      description: "تحصيل رسوم دراسية" + (student ? " — الطالب: " + student.name : ""),
      lines: [
        [paymentAccountCode(doc.method), doc.amount || 0, 0, "تحصيل رسوم"],
        ["1030", 0, doc.amount || 0, "تخفيض المستحق على الطالب"]
      ]
    });
  }
  if (collection === "stockMovements") {
    const isInvoiceMovement = /^(INV|PUR)-/.test(String(doc.ref || "")) ||
      /فاتورة/.test(String(doc.note || ""));
    const isAdjustment = !isInvoiceMovement &&
      (doc.type === "تسوية" || doc.type === "adjustment" || !doc.ref || doc.ref === "ADJ");
    if (isAdjustment && (doc.qty || 0) !== 0) {
      const product = doc.productId ? await models.products.findOne({ _id: doc.productId, companyId }).lean() : null;
      const value = Math.abs(Number(doc.qty) || 0) * (Number(product ? product.cost : 0) || 0);
      if (value > 0) {
        const increase = (doc.qty || 0) > 0;
        specs.push({
          date: doc.date, sourceType: "stockMovements", sourceId: id, sourceRef: doc.ref || "",
          description: "تسوية مخزون — " + (product ? product.name : "") + " (" + (doc.note || "") + ")",
          lines: increase
            ? [["1040", value, 0, "زيادة مخزون بالتسوية"], ["5060", 0, value, "مقابل تسوية مخزون"]]
            : [["5060", value, 0, "مقابل تسوية مخزون"], ["1040", 0, value, "نقص مخزون بالتسوية"]]
        });
      }
    }
  }
  if (collection === "progressBillings") {
    const contract = doc.contractId ? await models.contracts.findOne({ _id: doc.contractId, companyId }).lean() : null;
    const amount = Number(doc.amount) || 0;
    const retention = Number(doc.retention) || 0;
    const net = Number(doc.net !== undefined ? doc.net : amount - retention) || 0;
    const paid = doc.status === "paid";
    specs.push({
      date: doc.date, sourceType: "progressBillings", sourceId: id, sourceRef: doc.number || "",
      description: "مستخلص أعمال " + (doc.number || "") + (contract ? " — عقد: " + contract.name : "") + (paid ? " (محصّل)" : " (مستحق)"),
      lines: [
        [paid ? "1010" : "1030", net, 0, paid ? "تحصيل صافي المستخلص" : "صافي مستخلص مستحق على العميل"],
        ["2050", retention, 0, "احتجاز ضمان أعمال"],
        ["4070", 0, amount, "إيراد مقاولات عن أعمال منفذة"]
      ]
    });
  }
  if (collection === "siteExpenses") {
    const contract = doc.contractId ? await models.contracts.findOne({ _id: doc.contractId, companyId }).lean() : null;
    specs.push({
      date: doc.date, sourceType: "siteExpenses", sourceId: id, sourceRef: doc.category || "",
      description: "مصروف موقع: " + (doc.title || "") + (contract ? " — عقد: " + contract.name : ""),
      lines: [
        ["5070", doc.amount || 0, 0, doc.title || "تكلفة موقع"],
        [paymentAccountCode(doc.paymentMethod), 0, doc.amount || 0, "سداد مصروف الموقع"]
      ]
    });
  }
  if (collection === "rePayments") {
    const paidAmount = Number(doc.paidAmount) || 0;
    if (paidAmount > 0) {
      specs.push({
        date: doc.date || doc.dueDate, sourceType: "rePayments", sourceId: id, sourceRef: doc.customerName || "",
        description: "تحصيل قسط وحدة عقارية" + (doc.customerName ? " — " + doc.customerName : ""),
        lines: [
          [paymentAccountCode(doc.method), paidAmount, 0, "تحصيل قسط"],
          ["4080", 0, paidAmount, "إيراد تطوير عقاري محصّل"]
        ]
      });
    }
  }
  if (collection === "reReservations") {
    const down = Number(doc.downPayment) || 0;
    if (down > 0) {
      specs.push({
        date: doc.date, sourceType: "reReservations", sourceId: id, sourceRef: doc.customerName || "",
        description: "مقدم حجز وحدة عقارية" + (doc.customerName ? " — " + doc.customerName : ""),
        lines: [
          ["1010", down, 0, "تحصيل مقدم حجز"],
          ["2060", 0, down, "دفعة مقدمة من العميل"]
        ]
      });
    }
  }
  return specs;
}

const JOURNAL_SOURCE_COLLECTIONS = ["sales", "purchases", "expenses", "revenues", "payroll", "students", "fees", "stockMovements", "progressBillings", "siteExpenses", "rePayments", "reReservations"];

let entrySeq = 0;
function newEntryId() {
  entrySeq += 1;
  return "je-" + Date.now().toString(36) + entrySeq.toString(36) + Math.floor(Math.random() * 99999);
}

async function nextEntryNumber(companyId) {
  const count = await models.journalEntries.countDocuments({ companyId });
  return "JE-" + String(count + 1).padStart(5, "0");
}

async function syncJournalForSource(collection, doc, companyId, user) {
  if (!companyId || !JOURNAL_SOURCE_COLLECTIONS.includes(collection)) return [];
  const chart = await ensureChart(companyId);
  const chartByCode = Object.fromEntries(chart.map((a) => [a.code, a]));
  const sourceId = doc._id || doc.id;
  await models.journalEntries.deleteMany({ companyId, sourceType: collection, sourceId, manual: { $ne: true } });
  const specs = await entrySpecsFor(collection, { ...doc, _id: sourceId }, companyId);
  const created = [];
  for (const spec of specs) {
    const entry = buildEntry(spec, chartByCode);
    if (!entry) continue;
    const row = await models.journalEntries.create({
      _id: newEntryId(),
      companyId,
      number: await nextEntryNumber(companyId),
      createdBy: user ? (user.email || user.name || "") : "system",
      ...entry
    });
    created.push(row);
  }
  return created;
}

async function removeJournalForSource(collection, sourceId, companyId) {
  if (!companyId) return;
  await models.journalEntries.deleteMany({ companyId, sourceType: collection, sourceId, manual: { $ne: true } });
}

async function migrateAccounting(companyId) {
  if (!companyId) return { entries: 0 };
  await ensureChart(companyId);
  let created = 0;
  for (const collection of JOURNAL_SOURCE_COLLECTIONS) {
    const docs = await models[collection].find({ companyId }).lean();
    for (const doc of docs) {
      const existing = await models.journalEntries.countDocuments({
        companyId, sourceType: collection, sourceId: doc._id, manual: { $ne: true }
      });
      if (existing) continue;
      const rows = await syncJournalForSource(collection, doc, companyId, null);
      created += rows.length;
    }
  }
  return { entries: created };
}

async function accountBalances(companyId, from, to) {
  const chart = await ensureChart(companyId);
  const entries = await models.journalEntries.find({ companyId }).lean();
  const inRange = (e) => (!from || (e.date || "") >= from) && (!to || (e.date || "") <= to);
  const map = {};
  chart.forEach((a) => {
    map[a.code] = { ...a, debit: 0, credit: 0, balance: 0 };
  });
  entries.filter(inRange).forEach((entry) => {
    (entry.lines || []).forEach((line) => {
      if (!map[line.accountCode]) {
        map[line.accountCode] = {
          code: line.accountCode, nameAr: line.accountNameAr, nameEn: line.accountNameEn,
          name: line.accountNameAr, type: "other", normalBalance: "debit", debit: 0, credit: 0, balance: 0
        };
      }
      map[line.accountCode].debit = round2(map[line.accountCode].debit + (line.debit || 0));
      map[line.accountCode].credit = round2(map[line.accountCode].credit + (line.credit || 0));
    });
  });
  Object.values(map).forEach((a) => {
    a.balance = a.normalBalance === "credit" ? round2(a.credit - a.debit) : round2(a.debit - a.credit);
  });
  return Object.values(map).sort((a, b) => String(a.code).localeCompare(String(b.code)));
}

module.exports = {
  DEFAULT_ACCOUNTS, ACCOUNT_BY_CODE, JOURNAL_SOURCE_COLLECTIONS,
  ensureChart, syncJournalForSource, removeJournalForSource, migrateAccounting,
  accountBalances, buildEntry, directionText, expenseAccountCode, revenueAccountCode,
  paymentAccountCode, nextEntryNumber, newEntryId, round2
};
