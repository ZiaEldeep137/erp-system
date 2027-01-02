// POS / ZATCA Phase-1 QR / AI assistant / fingerprint helpers.
// Honest scope: ZATCA Phase 2 clearance needs onboarding certificates from
// ZATCA (CSID) per company; this module generates Phase-1 compliant QR TLV
// and stores the fields Phase 2 will need. Fingerprint devices on a LAN
// cannot be pulled from the cloud directly; punches arrive via CSV import
// or a local agent POSTing to /api/fingerprint/device-punch with an API key.

function tlv(tag, value) {
  let v = Buffer.from(String(value || ""), "utf8");
  if (v.length > 255) {
    v = v.subarray(0, 255);
    while (v.length && v.toString("utf8").endsWith("�")) v = v.subarray(0, v.length - 1);
  }
  return Buffer.concat([Buffer.from([tag, v.length]), v]);
}

// ZATCA Phase 1 QR: TLV tags 1..5, base64 encoded.
function zatcaQrBase64({ sellerName, vatNumber, timestamp, total, vatAmount }) {
  const buf = Buffer.concat([
    tlv(1, sellerName),
    tlv(2, vatNumber),
    tlv(3, timestamp),
    tlv(4, Number(total || 0).toFixed(2)),
    tlv(5, Number(vatAmount || 0).toFixed(2))
  ]);
  return buf.toString("base64");
}

function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
function sum(rows, key) { return round2(rows.reduce((a, r) => a + (Number(r[key]) || 0), 0)); }
function todayStr() { return new Date().toISOString().slice(0, 10); }
function monthStr() { return todayStr().slice(0, 7); }

const HELP_AR = [
  "أقدر أساعدك من بيانات شركتك نفسها. جرّب تسألني:",
  "• مبيعات النهاردة كام؟ / مبيعات الشهر",
  "• إيه المنتجات اللي قربت تخلص؟",
  "• مين أفضل العملاء؟ / أفضل المنتجات مبيعاً",
  "• صافي الربح كام؟",
  "• مين حضر النهاردة؟",
  "• الفواتير المعلقة كام؟",
  "• مبيعات نقطة البيع النهاردة",
  "• حالة عقود المقاولات والمستخلصات",
  "• الوحدات المتاحة والأقساط المستحقة",
  "واسألني «إزاي أعمل فاتورة؟» أو «إزاي أفتح وردية؟» وأشرحلك الخطوات."
].join("\n");
const HELP_EN = [
  "I answer from your own company data. Try asking:",
  "• What are today's sales? / this month's sales",
  "• Which products are running low?",
  "• Who are the top customers / top products?",
  "• What is the net profit?",
  "• Who attended today?",
  "• How many pending invoices?",
  "• POS sales today",
  "• Contracting contracts and progress billings status",
  "• Available units and due installments",
  "Ask “how do I create an invoice?” and I will walk you through it."
].join("\n");

const HOWTO = [
  { keys: ["فاتورة", "invoice"], ar: "لإنشاء فاتورة بيع: من القائمة «فواتير البيع» ← «فاتورة بيع جديدة»، اختر العميل والأصناف والكمية، راجع الخصم والضريبة ثم «حفظ الفاتورة». المخزون والقيود المحاسبية تتحدث تلقائياً. لو عندك رقم ضريبي في الإعدادات هيظهر QR هيئة الزكاة على الفاتورة.", en: "To create a sales invoice: Sales Invoices → New Sales Invoice, pick the customer and items, review discount/tax, then Save. Stock and journal entries update automatically. With a VAT number in Settings, the ZATCA QR appears on the invoice." },
  { keys: ["وردية", "shift", "نقطة البيع", "pos", "كاشير"], ar: "نقطة البيع: افتح «نقاط البيع» ← «فتح وردية» واكتب الكاش الافتتاحي، ابحث بالاسم أو الباركود أو SKU واضغط المنتج لإضافته للسلة، عدّل الكميات والخصم، اختر كاش أو بطاقة واكتب المدفوع ليتحسب الباقي، ثم «إتمام البيع» واطبع الإيصال. آخر اليوم «إغلاق الوردية» واكتب الكاش الفعلي ليظهر الفرق.", en: "POS: open Point of Sale → Open Shift with opening cash, search by name/barcode/SKU and tap products into the cart, adjust quantities/discount, choose cash/card and enter paid amount for change, then Complete Sale and print the receipt. At day end, Close Shift with actual cash to see the difference." },
  { keys: ["بصمة", "fingerprint", "حضور"], ar: "البصمة: من «البصمة والحضور» تقدر تستورد ملف CSV من جهاز البصمة (ZKTeco وغيره) وسيتم مطابقة الموظفين برقم البصمة أو الاسم، أو تولّد مفتاح ربط API لبرنامج وسيط على شبكتك يبعت البصمات مباشرة. السحب المباشر من الجهاز يحتاج البرنامج الوسيط ده لأنه على شبكة محلية.", en: "Fingerprint: from Fingerprint & Attendance, import a CSV export from your device (ZKTeco etc.) matched by fingerprint ID or name, or generate an API key for a local agent on your network to post punches. Direct device pull needs that local agent because the device sits on a LAN." },
  { keys: ["زكاة", "هيئة", "zatca", "qr", "ضريبي"], ar: "الربط مع الهيئة: من الإعدادات اكتب الرقم الضريبي والسجل التجاري وفعّل ZATCA، وكل فاتورة بيع هيتولد لها QR متوافق مع المرحلة الأولى (TLV) ويظهر في الطباعة. المرحلة الثانية (الربط والاعتماد) تحتاج شهادات تأهيل من الهيئة لكل شركة، والنظام مهيأ لها بالحقول اللازمة.", en: "ZATCA: enter VAT number and CR in Settings and enable ZATCA; every sales invoice gets a Phase-1 compliant TLV QR shown when printing. Phase 2 clearance needs ZATCA onboarding certificates per company; the system already stores the fields it needs." },
  { keys: ["مستخلص", "مقاول", "contract"], ar: "المقاولات: أنشئ العقد بقيمته ونسبة الاحتجاز وبنود BOQ، ثم سجّل المستخلصات بنسبة الإنجاز وسيتحسب الاحتجاز والصافي، وسجّل مقاولي الباطن ومصروفات الموقع لتعرف تكلفة كل مشروع مقابل قيمة العقد من تقرير المقاولات.", en: "Contracting: create the contract with value, retention rate and BOQ items, record progress billings by completion percent (retention and net auto-calculated), and log subcontractors and site expenses to see project cost vs contract value in the contracting report." },
  { keys: ["وحدة", "عقار", "قسط", "real estate", "unit"], ar: "التطوير العقاري: أنشئ المشروع ثم الوحدات وحالتها، احجز وحدة لعميل بالمقدم وعدد الأقساط، وسجّل دفعات الأقساط وتابع المتأخر والمستحق من تقرير التطوير العقاري، مع حصص المستثمرين لكل مشروع.", en: "Real estate: create the project and its units with status, reserve a unit with down payment and installment count, record installment payments and track due/overdue in the real-estate report, plus investor shares per project." },
  { keys: ["صلاحيات", "permission", "حساب"], ar: "الصلاحيات: المدير ينشئ حسابات لفريقه من «المستخدمون والصلاحيات» ثم يضغط «الصلاحيات» جنب أي حساب ليحدد الموديولات والتقارير والقدرات الدقيقة لكل حساب لوحده.", en: "Permissions: the manager creates accounts from Users & Permissions, then clicks Permissions next to any account to set modules, reports and fine-grained capabilities per account." },
  { keys: ["تقرير", "report"], ar: "التقارير: من «مركز التقارير» كل حساب يشوف تقاريره حسب صلاحياته، وكل تقرير له عرض وحفظ CSV وطباعة PDF.", en: "Reports: in the Reports Center each account sees only its reports by permission; every report can be viewed, saved as CSV, or printed to PDF." }
];

async function assistantAnswer(ctx) {
  const { models, companyId, user, company, question, lang, can, settings } = ctx;
  const q = String(question || "").toLowerCase();
  const ar = lang !== "en";
  const cur = (settings && settings.currency) || "EGP";
  const money = (n) => round2(n).toLocaleString(ar ? "ar-EG" : "en-US") + " " + cur;
  const denied = (module) => ({
    answer: ar
      ? "المعلومة دي بره صلاحيات حسابك (" + module + "). اطلب من مدير الشركة يفعّلها لك من صلاحيات حسابك."
      : "That data is outside your account permissions (" + module + "). Ask your company manager to enable it for your account.",
    intent: "denied", data: null
  });
  const has = (...words) => words.some((w) => q.includes(w));
  const load = async (c) => models[c].find({ companyId }).lean();

  if (has("ازاي", "إزاي", "كيف", "how", "طريقة", "شرح", "علمني")) {
    const hit = HOWTO.find((h) => h.keys.some((k) => q.includes(k)));
    if (hit) return { answer: ar ? hit.ar : hit.en, intent: "howto", data: null };
    return { answer: ar ? HELP_AR : HELP_EN, intent: "help", data: null };
  }
  if (has("مساعدة", "help", "تقدر تعمل", "what can you", "اوامر", "أوامر") || q.trim().length < 3) {
    return { answer: ar ? HELP_AR : HELP_EN, intent: "help", data: null };
  }

  if (has("نقطة البيع", "نقاط البيع", "pos", "كاشير", "وردية", "shift")) {
    if (!can(user, "pos", "view", company)) return denied("pos");
    const sales = (await load("sales")).filter((s) => s.source === "pos");
    const today = sales.filter((s) => s.date === todayStr());
    const shifts = await load("posShifts");
    const open = shifts.filter((s) => s.status === "open");
    return {
      intent: "pos",
      answer: ar
        ? "مبيعات نقطة البيع النهاردة: " + money(sum(today, "total")) + " من " + today.length + " عملية. إجمالي مبيعات POS المسجلة: " + money(sum(sales, "total")) + ". الورديات المفتوحة دلوقتي: " + open.length + "."
        : "POS sales today: " + money(sum(today, "total")) + " from " + today.length + " transactions. Total recorded POS sales: " + money(sum(sales, "total")) + ". Open shifts now: " + open.length + ".",
      data: { todayTotal: sum(today, "total"), todayCount: today.length, openShifts: open.length }
    };
  }

  if (has("مستخلص", "مقاول", "عقود", "contract", "billing")) {
    if (!can(user, "contracts", "view", company)) return denied("contracts");
    const contracts = await load("contracts");
    const billings = can(user, "progressBillings", "view", company) ? await load("progressBillings") : [];
    const costs = can(user, "siteExpenses", "view", company) ? await load("siteExpenses") : [];
    const lines = contracts.slice(0, 8).map((c) => {
      const billed = sum(billings.filter((b) => b.contractId === c._id), "amount");
      const cost = sum(costs.filter((e) => e.contractId === c._id), "amount");
      return "• " + c.name + ": قيمة العقد " + money(c.contractValue) + "، مستخلصات " + money(billed) +
        " (" + (c.contractValue ? Math.round(billed / c.contractValue * 100) : 0) + "%)، تكاليف موقع " + money(cost);
    });
    return {
      intent: "contracting",
      answer: contracts.length
        ? (ar ? "حالة عقود المقاولات:\n" : "Contracting status:\n") + lines.join("\n")
        : (ar ? "لسه مفيش عقود مقاولات مسجلة. أنشئ أول عقد من موديول «عقود المقاولات»." : "No contracting contracts yet. Create the first from Contracts."),
      data: { contracts: contracts.length, contractValue: sum(contracts, "contractValue"), billed: sum(billings, "amount") }
    };
  }

  if (has("وحدات", "وحدة", "عقار", "اقساط", "أقساط", "قسط", "units", "installment", "real estate")) {
    if (!can(user, "reUnits", "view", company)) return denied("reUnits");
    const units = await load("reUnits");
    const payments = can(user, "rePayments", "view", company) ? await load("rePayments") : [];
    const available = units.filter((u) => u.status === "available");
    const sold = units.filter((u) => u.status === "sold");
    const reserved = units.filter((u) => u.status === "reserved");
    const due = payments.filter((p) => (p.paidAmount || 0) < (p.amount || 0) && (p.dueDate || "") <= todayStr());
    return {
      intent: "realestate",
      answer: ar
        ? "الوحدات: " + units.length + " إجمالي، متاح " + available.length + "، محجوز " + reserved.length + "، مباع " + sold.length +
          ". أقساط مستحقة ومتأخرة: " + due.length + " بقيمة متبقية " + money(due.reduce((a, p) => a + ((p.amount || 0) - (p.paidAmount || 0)), 0)) + "."
        : "Units: " + units.length + " total, available " + available.length + ", reserved " + reserved.length + ", sold " + sold.length +
          ". Due/overdue installments: " + due.length + " with remaining " + money(due.reduce((a, p) => a + ((p.amount || 0) - (p.paidAmount || 0)), 0)) + ".",
      data: { units: units.length, available: available.length, sold: sold.length, dueCount: due.length }
    };
  }

  if (has("حضر", "حضور", "غياب", "attendance", "present")) {
    if (!can(user, "attendance", "view", company)) return denied("attendance");
    const rows = (await load("attendance")).filter((a) => a.date === todayStr());
    const present = rows.filter((a) => a.status === "present" || a.checkIn);
    const late = rows.filter((a) => a.status === "late");
    const absent = rows.filter((a) => a.status === "absent");
    return {
      intent: "attendance",
      answer: ar
        ? "حضور النهاردة: حاضر " + present.length + "، متأخر " + late.length + "، غائب " + absent.length + " (من " + rows.length + " سجل)."
        : "Attendance today: present " + present.length + ", late " + late.length + ", absent " + absent.length + " (of " + rows.length + " records).",
      data: { present: present.length, late: late.length, absent: absent.length }
    };
  }

  if (has("قربت تخلص", "منخفض", "نواقص", "low stock", "running low", "المخزون")) {
    if (!can(user, "products", "view", company)) return denied("products");
    const products = await load("products");
    const low = products.filter((p) => (p.stock || 0) <= 5).sort((a, b) => (a.stock || 0) - (b.stock || 0));
    return {
      intent: "low_stock",
      answer: low.length
        ? (ar ? "منتجات قربت تخلص (5 أو أقل):\n" : "Products running low (5 or less):\n") +
          low.slice(0, 10).map((p) => "• " + p.name + ": " + (p.stock || 0)).join("\n")
        : (ar ? "المخزون بحالة جيدة، مفيش منتجات منخفضة." : "Stock is healthy, nothing is running low."),
      data: { lowCount: low.length }
    };
  }

  if (has("افضل العملاء", "أفضل العملاء", "top customer", "اكبر عميل", "أكبر عميل")) {
    if (!can(user, "sales", "view", company) || !can(user, "customers", "view", company)) return denied("customers/sales");
    const [sales, customers] = await Promise.all([load("sales"), load("customers")]);
    const byCustomer = {};
    sales.forEach((s) => { byCustomer[s.customerId] = (byCustomer[s.customerId] || 0) + (s.total || 0); });
    const top = Object.entries(byCustomer).sort((a, b) => b[1] - a[1]).slice(0, 5)
      .map(([id, total]) => {
        const c = customers.find((x) => x._id === id);
        return "• " + (c ? c.name : id) + ": " + money(total);
      });
    return { intent: "top_customers", answer: top.length ? (ar ? "أفضل العملاء بمبيعاتهم:\n" : "Top customers by sales:\n") + top.join("\n") : (ar ? "لسه مفيش مبيعات مسجلة." : "No sales recorded yet."), data: null };
  }

  if (has("افضل المنتجات", "أفضل المنتجات", "top product", "اكثر مبيعا", "الأكثر مبيع")) {
    if (!can(user, "sales", "view", company)) return denied("sales");
    const sales = await load("sales");
    const byProduct = {};
    sales.forEach((s) => (s.items || []).forEach((i) => {
      const k = i.name || i.productId;
      byProduct[k] = byProduct[k] || { qty: 0, revenue: 0 };
      byProduct[k].qty += i.qty || 0;
      byProduct[k].revenue += (i.qty || 0) * (i.price || 0);
    }));
    const top = Object.entries(byProduct).sort((a, b) => b[1].revenue - a[1].revenue).slice(0, 5)
      .map(([name, v]) => "• " + name + ": " + v.qty + (ar ? " قطعة، " : " pcs, ") + money(v.revenue));
    return { intent: "top_products", answer: top.length ? (ar ? "أفضل المنتجات مبيعاً:\n" : "Top selling products:\n") + top.join("\n") : (ar ? "لسه مفيش مبيعات مسجلة." : "No sales recorded yet."), data: null };
  }

  if (has("معلقة", "معلق", "pending", "غير مدفوعة")) {
    if (!can(user, "sales", "view", company)) return denied("sales");
    const sales = await load("sales");
    const pending = sales.filter((s) => s.status === "pending");
    return {
      intent: "pending",
      answer: ar
        ? "الفواتير المعلقة: " + pending.length + " فاتورة بقيمة " + money(sum(pending, "total")) + "."
        : "Pending invoices: " + pending.length + " worth " + money(sum(pending, "total")) + ".",
      data: { count: pending.length, total: sum(pending, "total") }
    };
  }

  if (has("ربح", "profit", "صافي")) {
    if (!can(user, "sales", "view", company) || !can(user, "expenses", "view", company)) return denied("sales/expenses");
    const [sales, purchases, expenses, revenues, fees] = await Promise.all(
      ["sales", "purchases", "expenses", "revenues", "fees"].map((c) =>
        can(user, c, "view", company) ? load(c) : Promise.resolve([])));
    const income = sum(sales, "total") + sum(revenues, "amount") + sum(fees, "amount");
    const outgo = sum(purchases, "total") + sum(expenses, "amount");
    return {
      intent: "profit",
      answer: ar
        ? "الدخل الإجمالي " + money(income) + "، المصروفات والمشتريات " + money(outgo) + "، وصافي الربح " + money(income - outgo) + "."
        : "Total income " + money(income) + ", purchases/expenses " + money(outgo) + ", net profit " + money(income - outgo) + ".",
      data: { income, outgo, net: round2(income - outgo) }
    };
  }

  if (has("مبيعات", "sales", "بيعنا", "بعنا")) {
    if (!can(user, "sales", "view", company)) return denied("sales");
    const sales = await load("sales");
    const today = sales.filter((s) => s.date === todayStr());
    const month = sales.filter((s) => String(s.date || "").startsWith(monthStr()));
    if (has("النهاردة", "اليوم", "today")) {
      return { intent: "sales_today", answer: ar ? "مبيعات النهاردة: " + money(sum(today, "total")) + " من " + today.length + " فاتورة." : "Today's sales: " + money(sum(today, "total")) + " from " + today.length + " invoices.", data: { total: sum(today, "total"), count: today.length } };
    }
    if (has("الشهر", "month")) {
      return { intent: "sales_month", answer: ar ? "مبيعات الشهر الحالي: " + money(sum(month, "total")) + " من " + month.length + " فاتورة." : "This month's sales: " + money(sum(month, "total")) + " from " + month.length + " invoices.", data: { total: sum(month, "total"), count: month.length } };
    }
    return {
      intent: "sales",
      answer: ar
        ? "إجمالي المبيعات " + money(sum(sales, "total")) + " من " + sales.length + " فاتورة. النهاردة: " + money(sum(today, "total")) + "، والشهر الحالي: " + money(sum(month, "total")) + "."
        : "Total sales " + money(sum(sales, "total")) + " from " + sales.length + " invoices. Today: " + money(sum(today, "total")) + ", this month: " + money(sum(month, "total")) + ".",
      data: { total: sum(sales, "total"), today: sum(today, "total"), month: sum(month, "total") }
    };
  }

  if (has("مصروفات", "expenses", "صرفنا")) {
    if (!can(user, "expenses", "view", company)) return denied("expenses");
    const expenses = await load("expenses");
    const byCat = {};
    expenses.forEach((e) => { byCat[e.category || "—"] = (byCat[e.category || "—"] || 0) + (e.amount || 0); });
    const top = Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => "• " + k + ": " + money(v));
    return { intent: "expenses", answer: (ar ? "إجمالي المصروفات " + money(sum(expenses, "amount")) + ".\n" : "Total expenses " + money(sum(expenses, "amount")) + ".\n") + top.join("\n"), data: { total: sum(expenses, "amount") } };
  }

  if (has("موظفين", "موظف", "employees", "عددنا")) {
    if (!can(user, "employees", "view", company)) return denied("employees");
    const employees = await load("employees");
    return { intent: "employees", answer: ar ? "عدد الموظفين المسجلين: " + employees.length + "، النشطين منهم " + employees.filter((e) => e.status === "active").length + "." : "Registered employees: " + employees.length + ", active: " + employees.filter((e) => e.status === "active").length + ".", data: { count: employees.length } };
  }

  if (has("سلام", "اهلا", "أهلا", "hello", "hi", "مرحبا")) {
    return { answer: (ar ? "أهلاً بيك 👋\n" : "Hello 👋\n") + (ar ? HELP_AR : HELP_EN), intent: "greeting", data: null };
  }

  return {
    intent: "fallback",
    answer: ar
      ? "مش متأكد فهمت قصدك. أنا بجاوب من بيانات شركتك، جرّب سؤال من دول:\n" + HELP_AR
      : "I am not sure I understood. I answer from your company data; try one of these:\n" + HELP_EN,
    data: null
  };
}

// Normalize punch rows from CSV import or a local agent.
// Row shapes accepted: {employeeCode|fingerprintId|code, employeeName|name,
// datetime|timestamp|date+time, type|direction}
function normalizePunch(row) {
  const code = String(row.employeeCode || row.fingerprintId || row.code || row.userId || row.id || "").trim();
  const name = String(row.employeeName || row.name || "").trim();
  let dt = String(row.datetime || row.timestamp || row.dateTime || "").trim();
  if (!dt && row.date) dt = String(row.date).trim() + " " + String(row.time || "00:00").trim();
  dt = dt.replace("T", " ").trim();
  const pad = (n) => String(n).padStart(2, "0");
  let date = "";
  let time = "";
  let m = dt.match(/(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})[ ]+(\d{1,2}):(\d{2})/);
  if (m) {
    date = m[1] + "-" + pad(m[2]) + "-" + pad(m[3]);
    time = pad(m[4]) + ":" + m[5];
  } else {
    m = dt.match(/(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})[ ]+(\d{1,2}):(\d{2})/);
    if (!m) return null;
    let day = Number(m[1]);
    let month = Number(m[2]);
    if (day <= 12 && month > 12) { const swap = day; day = month; month = swap; }
    date = m[3] + "-" + pad(month) + "-" + pad(day);
    time = pad(m[4]) + ":" + m[5];
  }
  const rawType = String(row.type || row.direction || row.state || "").toLowerCase();
  const type = /(^|[^a-z])out([^a-z]|$)|c\/out|انصراف|خروج|^1$/.test(rawType) ? "out" : "in";
  return { code, name, date, time, type, hasType: !!rawType };
}

module.exports = { zatcaQrBase64, assistantAnswer, normalizePunch, round2 };
