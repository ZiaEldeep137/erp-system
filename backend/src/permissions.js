const MODULES = [
  "dashboard", "products", "categories", "warehouses", "stockMovements", "customers", "sales",
  "suppliers", "purchases", "employees", "departments", "attendance", "payroll", "tasks",
  "projects", "students", "teachers", "classes", "grades", "fees", "expenses", "revenues", "accounts", "journal",
  "pos", "assistant", "fingerprint",
  "contracts", "progressBillings", "subcontractors", "siteExpenses",
  "reProjects", "reUnits", "reReservations", "rePayments", "reInvestors",
  "reports", "users", "settings", "activity", "platform"
];

const ACTIONS = ["view", "create", "edit", "delete"];

const MODULE_GROUPS = {
  overview: ["dashboard", "activity"],
  inventory: ["products", "categories", "warehouses", "stockMovements"],
  sales: ["customers", "sales", "pos"],
  purchases: ["suppliers", "purchases"],
  hr: ["employees", "departments", "attendance", "payroll", "tasks", "projects"],
  school: ["students", "teachers", "classes", "grades", "fees"],
  accounting: ["expenses", "revenues", "accounts", "journal"],
  reports: ["reports"],
  contracting: ["contracts", "progressBillings", "subcontractors", "siteExpenses"],
  realestate: ["reProjects", "reUnits", "reReservations", "rePayments", "reInvestors"],
  smart: ["assistant", "fingerprint"],
  admin: ["users", "settings"]
};

const CORE = ["dashboard", "employees", "departments", "attendance", "payroll", "tasks", "expenses", "revenues", "accounts", "journal", "reports", "users", "settings", "activity", "assistant", "fingerprint"];
const POS = ["pos"];
const CONTRACTING = ["contracts", "progressBillings", "subcontractors", "siteExpenses"];
const REALESTATE = ["reProjects", "reUnits", "reReservations", "rePayments", "reInvestors"];
const INVENTORY = ["products", "categories", "warehouses", "stockMovements"];
const SALES = ["customers", "sales"];
const PURCHASES = ["suppliers", "purchases"];
const SCHOOL = ["students", "teachers", "classes", "grades", "fees"];
const ALL_MODULES = MODULES.filter((m) => m !== "platform");

function preset() {
  const set = [];
  for (const group of arguments) {
    for (const m of group) if (!set.includes(m)) set.push(m);
  }
  return MODULES.filter((m) => set.includes(m));
}

const ACTIVITIES = {
  trade: { labelAr: "تجارة عامة", labelEn: "General Trade", icon: "🏬", modules: preset(CORE, INVENTORY, SALES, PURCHASES, POS, ["projects"]), suggestedRoles: ["admin", "manager", "accountant", "sales", "warehouse", "hr", "employee"] },
  retail: { labelAr: "تجارة تجزئة / محل", labelEn: "Retail / Shop", icon: "🛍️", modules: preset(CORE, INVENTORY, SALES, PURCHASES, POS), suggestedRoles: ["admin", "manager", "sales", "warehouse", "accountant", "employee"] },
  wholesale: { labelAr: "تجارة جملة وتوزيع", labelEn: "Wholesale & Distribution", icon: "🚚", modules: preset(CORE, INVENTORY, SALES, PURCHASES, POS, ["projects"]), suggestedRoles: ["admin", "manager", "sales", "warehouse", "accountant", "hr"] },
  services: { labelAr: "خدمات", labelEn: "Services", icon: "🧰", modules: preset(CORE, SALES, ["projects"]), suggestedRoles: ["admin", "manager", "accountant", "hr", "employee"] },
  software: { labelAr: "برمجيات وتقنية", labelEn: "Software & IT", icon: "💻", modules: preset(CORE, SALES, ["projects"]), suggestedRoles: ["admin", "manager", "accountant", "hr", "employee"] },
  school: { labelAr: "مدرسة", labelEn: "School", icon: "🏫", modules: preset(CORE, SCHOOL), suggestedRoles: ["admin", "manager", "teacher", "accountant", "hr", "employee"] },
  training_center: { labelAr: "مركز تدريب / أكاديمية", labelEn: "Training Center", icon: "🎓", modules: preset(CORE, SCHOOL, SALES), suggestedRoles: ["admin", "manager", "teacher", "sales", "accountant", "hr"] },
  clinic: { labelAr: "عيادة / مركز طبي", labelEn: "Clinic / Medical Center", icon: "🩺", modules: preset(CORE, INVENTORY, SALES, PURCHASES, ["projects"]), suggestedRoles: ["admin", "manager", "accountant", "hr", "sales", "warehouse", "employee"] },
  restaurant: { labelAr: "مطعم", labelEn: "Restaurant", icon: "🍽️", modules: preset(CORE, INVENTORY, SALES, PURCHASES, POS), suggestedRoles: ["admin", "manager", "sales", "warehouse", "accountant", "hr", "employee"] },
  cafe: { labelAr: "كافيه", labelEn: "Cafe", icon: "☕", modules: preset(CORE, INVENTORY, SALES, PURCHASES, POS), suggestedRoles: ["admin", "manager", "sales", "warehouse", "accountant", "employee"] },
  factory: { labelAr: "مصنع / تصنيع", labelEn: "Factory / Manufacturing", icon: "🏭", modules: preset(CORE, INVENTORY, SALES, PURCHASES, ["projects"]), suggestedRoles: ["admin", "manager", "warehouse", "accountant", "hr", "sales", "employee"] },
  construction: { labelAr: "مقاولات وإنشاءات", labelEn: "Construction", icon: "🏗️", modules: preset(CORE, ["products", "categories", "warehouses", "stockMovements"], SALES, PURCHASES, CONTRACTING, REALESTATE, ["projects"]), suggestedRoles: ["admin", "manager", "accountant", "hr", "warehouse", "employee"] },
  real_estate: { labelAr: "عقارات وتطوير عقاري", labelEn: "Real Estate Development", icon: "🏠", modules: preset(CORE, SALES, REALESTATE, CONTRACTING, ["projects"]), suggestedRoles: ["admin", "manager", "sales", "accountant", "hr", "employee"] },
  logistics: { labelAr: "لوجستيات وشحن", labelEn: "Logistics & Shipping", icon: "📦", modules: preset(CORE, INVENTORY, SALES, PURCHASES, ["projects"]), suggestedRoles: ["admin", "manager", "warehouse", "sales", "accountant", "hr", "employee"] },
  agriculture: { labelAr: "زراعة", labelEn: "Agriculture", icon: "🌾", modules: preset(CORE, INVENTORY, SALES, PURCHASES, ["projects"]), suggestedRoles: ["admin", "manager", "warehouse", "sales", "accountant", "hr", "employee"] },
  pharmacy: { labelAr: "صيدلية", labelEn: "Pharmacy", icon: "💊", modules: preset(CORE, INVENTORY, SALES, PURCHASES, POS), suggestedRoles: ["admin", "manager", "sales", "warehouse", "accountant", "employee"] },
  hotel: { labelAr: "فندق / ضيافة", labelEn: "Hotel / Hospitality", icon: "🏨", modules: preset(CORE, INVENTORY, SALES, PURCHASES, ["projects"]), suggestedRoles: ["admin", "manager", "sales", "accountant", "hr", "warehouse", "employee"] },
  gym: { labelAr: "جيم / نادي رياضي", labelEn: "Gym / Sports Club", icon: "🏋️", modules: preset(CORE, SALES, ["students", "teachers", "classes", "fees"]), suggestedRoles: ["admin", "manager", "sales", "teacher", "accountant", "hr", "employee"] },
  salon: { labelAr: "صالون تجميل", labelEn: "Beauty Salon", icon: "💇", modules: preset(CORE, ["products", "categories"], SALES, PURCHASES), suggestedRoles: ["admin", "manager", "sales", "accountant", "employee"] },
  law_office: { labelAr: "مكتب محاماة", labelEn: "Law Office", icon: "⚖️", modules: preset(CORE, SALES, ["projects"]), suggestedRoles: ["admin", "manager", "accountant", "hr", "employee"] },
  accounting_office: { labelAr: "مكتب محاسبة", labelEn: "Accounting Office", icon: "🧮", modules: preset(CORE, SALES, ["projects"]), suggestedRoles: ["admin", "manager", "accountant", "hr", "employee"] },
  ecommerce: { labelAr: "تجارة إلكترونية", labelEn: "E-commerce", icon: "🛒", modules: preset(CORE, INVENTORY, SALES, PURCHASES, POS, ["projects"]), suggestedRoles: ["admin", "manager", "sales", "warehouse", "accountant", "hr", "employee"] },
  general: { labelAr: "نشاط عام / كل الموديولات", labelEn: "General / All Modules", icon: "🌐", modules: ALL_MODULES.slice(), suggestedRoles: ["admin", "manager", "hr", "accountant", "sales", "warehouse", "teacher", "employee"] },
  all: { labelAr: "كل الأنشطة", labelEn: "All Activities", icon: "🌐", modules: ALL_MODULES.slice(), suggestedRoles: ["admin", "manager", "hr", "accountant", "sales", "warehouse", "teacher", "employee"] }
};

const ACTIVITY_MODULES = {};
for (const [key, activity] of Object.entries(ACTIVITIES)) ACTIVITY_MODULES[key] = activity.modules;

function grant(map, modules, actions) {
  modules.forEach((m) => { map[m] = actions.slice(); });
  return map;
}

const PERMISSIONS = {
  superadmin: grant({}, ["platform", "dashboard"], ACTIONS),
  admin: grant({}, ALL_MODULES, ACTIONS),
  manager: grant(
    grant({}, MODULES.filter((m) => !["platform", "users", "settings"].includes(m)), ACTIONS),
    ["users"],
    ["view", "create", "edit"]
  ),
  hr: grant(
    grant({}, ["dashboard", "projects", "assistant"], ["view"]),
    ["employees", "departments", "attendance", "payroll", "tasks", "activity", "fingerprint"],
    ACTIONS
  ),
  accountant: grant(
    grant({}, ["dashboard", "products", "categories", "warehouses", "stockMovements", "fees", "assistant", "pos"], ["view"]),
    ["customers", "sales", "suppliers", "purchases", "expenses", "revenues", "accounts", "journal", "reports", "activity", "contracts", "progressBillings", "subcontractors", "siteExpenses", "reProjects", "reUnits", "reReservations", "rePayments", "reInvestors"],
    ACTIONS
  ),
  sales: grant(
    grant({}, ["dashboard", "products", "categories", "warehouses", "assistant", "reUnits", "reProjects"], ["view"]),
    ["customers", "sales", "tasks", "activity", "pos", "reReservations", "rePayments"],
    ["view", "create", "edit"]
  ),
  warehouse: grant(
    grant({}, ["dashboard", "suppliers", "purchases", "sales", "assistant", "pos"], ["view"]),
    ["products", "categories", "warehouses", "stockMovements", "tasks", "activity"],
    ACTIONS
  ),
  teacher: grant(
    grant({}, ["dashboard", "students", "teachers", "classes", "assistant"], ["view"]),
    ["grades", "fees", "attendance", "tasks", "activity"],
    ["view", "create", "edit"]
  ),
  employee: grant(
    grant({}, ["dashboard", "products", "customers", "sales", "attendance", "assistant"], ["view"]),
    ["tasks", "activity"],
    ["view", "create", "edit"]
  )
};

const CAPABILITIES = {
  "reports.export": { module: "reports", labelAr: "تصدير التقارير CSV", labelEn: "Export reports (CSV)" },
  "reports.print": { module: "reports", labelAr: "طباعة التقارير والفواتير", labelEn: "Print reports & invoices" },
  "sales.discount": { module: "sales", labelAr: "منح خصم في فواتير البيع", labelEn: "Give sales invoice discounts" },
  "sales.delete_invoice": { module: "sales", labelAr: "حذف فواتير البيع", labelEn: "Delete sales invoices" },
  "sales.view_cost": { module: "products", labelAr: "رؤية أسعار التكلفة", labelEn: "View cost prices" },
  "purchases.approve": { module: "purchases", labelAr: "اعتماد / دفع فواتير الشراء", labelEn: "Approve / pay purchase invoices" },
  "inventory.adjust_stock": { module: "stockMovements", labelAr: "تسوية المخزون يدوياً", labelEn: "Manual stock adjustment" },
  "payroll.view_salaries": { module: "payroll", labelAr: "رؤية الرواتب وصافي المرتبات", labelEn: "View salaries & net payroll" },
  "employees.view_salary": { module: "employees", labelAr: "رؤية راتب الموظف في ملفه", labelEn: "View employee salary" },
  "attendance.approve": { module: "attendance", labelAr: "اعتماد / تعديل الحضور", labelEn: "Approve / edit attendance" },
  "fees.discount": { module: "fees", labelAr: "خصم رسوم الطلاب", labelEn: "Discount student fees" },
  "users.manage": { module: "users", labelAr: "إدارة حسابات المستخدمين وصلاحياتهم", labelEn: "Manage user accounts & permissions" },
  "users.reset_password": { module: "users", labelAr: "إعادة تعيين كلمات مرور المستخدمين", labelEn: "Reset user passwords" },
  "settings.branding": { module: "settings", labelAr: "تعديل الشعار واللون والاسم", labelEn: "Edit logo, color & name" },
  "settings.company": { module: "settings", labelAr: "تعديل إعدادات الشركة والعملة والضريبة", labelEn: "Edit company settings, currency & tax" },
  "data.export": { module: "settings", labelAr: "تصدير نسخة احتياطية JSON", labelEn: "Export JSON backup" },
  "data.import": { module: "settings", labelAr: "استيراد نسخة احتياطية", labelEn: "Import backup" },
  "data.reset": { module: "settings", labelAr: "إعادة تعيين بيانات الشركة", labelEn: "Reset company data" },
  "accounting.manual_journal": { module: "journal", labelAr: "إنشاء قيود يومية يدوية", labelEn: "Create manual journal entries" },
  "accounting.manage_accounts": { module: "accounts", labelAr: "إدارة دليل الحسابات", labelEn: "Manage chart of accounts" },
  "pos.shift_close": { module: "pos", labelAr: "فتح وإغلاق ورديات نقطة البيع", labelEn: "Open/close POS shifts" },
  "pos.discount": { module: "pos", labelAr: "خصم في نقطة البيع", labelEn: "POS discounts" },
  "fingerprint.import": { module: "fingerprint", labelAr: "استيراد بصمات الحضور", labelEn: "Import fingerprint attendance" },
  "fingerprint.devices": { module: "fingerprint", labelAr: "إدارة أجهزة البصمة ومفتاح الربط", labelEn: "Manage fingerprint devices & API key" },
  "contracts.billing": { module: "progressBillings", labelAr: "اعتماد المستخلصات", labelEn: "Approve progress billings" },
  "realestate.reserve": { module: "reReservations", labelAr: "حجز وبيع الوحدات", labelEn: "Reserve/sell units" },
  "platform.companies": { module: "platform", labelAr: "إدارة شركات المنصة (مالك المنصة فقط)", labelEn: "Manage platform companies (owner only)" }
};

const CAPABILITY_DEFAULTS = {
  superadmin: ["platform.companies"],
  admin: Object.keys(CAPABILITIES).filter((c) => c !== "platform.companies"),
  manager: ["pos.shift_close", "pos.discount", "fingerprint.import", "fingerprint.devices", "contracts.billing", "realestate.reserve", "accounting.manual_journal", "accounting.manage_accounts", "reports.export", "reports.print", "sales.discount", "sales.delete_invoice", "sales.view_cost", "purchases.approve", "inventory.adjust_stock", "payroll.view_salaries", "employees.view_salary", "attendance.approve", "fees.discount", "users.manage", "users.reset_password", "data.export"],
  hr: ["reports.export", "reports.print", "payroll.view_salaries", "employees.view_salary", "attendance.approve", "fingerprint.import"],
  accountant: ["accounting.manual_journal", "accounting.manage_accounts", "reports.export", "reports.print", "sales.discount", "sales.view_cost", "purchases.approve", "payroll.view_salaries", "employees.view_salary", "fees.discount", "data.export"],
  sales: ["reports.print", "sales.discount", "pos.discount", "realestate.reserve"],
  warehouse: ["reports.print", "inventory.adjust_stock", "sales.view_cost"],
  teacher: ["reports.print"],
  employee: []
};


const REPORT_CATEGORIES = {
  sales: { labelAr: "مبيعات", labelEn: "Sales" },
  inventory: { labelAr: "مخزون", labelEn: "Inventory" },
  accounting: { labelAr: "حسابات", labelEn: "Accounting" },
  hr: { labelAr: "موارد بشرية", labelEn: "Human Resources" },
  school: { labelAr: "مدرسة", labelEn: "School" },
  contracting: { labelAr: "مقاولات", labelEn: "Contracting" },
  realestate: { labelAr: "تطوير عقاري", labelEn: "Real Estate" }
};

const REPORT_TYPES = {
  sales: { category: "sales", labelAr: "تقرير المبيعات", labelEn: "Sales Report", icon: "🧾", primaryModule: "sales", requires: { modules: { sales: "edit" } } },
  top_products: { category: "sales", labelAr: "أفضل المنتجات مبيعاً", labelEn: "Top Selling Products", icon: "🏆", primaryModule: "sales", requires: { modules: { sales: "edit" } } },
  customers: { category: "sales", labelAr: "أرصدة العملاء", labelEn: "Customer Balances", icon: "👥", primaryModule: "customers", requires: { modules: { customers: "edit" } } },
  purchases: { category: "accounting", labelAr: "تقرير المشتريات", labelEn: "Purchases Report", icon: "🛒", primaryModule: "purchases", requires: { modules: { purchases: "edit" } } },
  suppliers: { category: "accounting", labelAr: "أرصدة الموردين", labelEn: "Supplier Balances", icon: "🚚", primaryModule: "suppliers", requires: { modules: { suppliers: "edit" } } },
  profit: { category: "accounting", labelAr: "ملخص الأرباح", labelEn: "Profit Summary", icon: "💰", primaryModule: "reports", requires: { modules: { reports: "view", expenses: "view", revenues: "view" } } },
  expenses: { category: "accounting", labelAr: "المصروفات حسب التصنيف", labelEn: "Expenses by Category", icon: "📉", primaryModule: "expenses", requires: { modules: { expenses: "edit" } } },
  revenues: { category: "accounting", labelAr: "الإيرادات حسب المصدر", labelEn: "Revenues by Source", icon: "📈", primaryModule: "revenues", requires: { modules: { revenues: "edit" } } },
  inventory: { category: "inventory", labelAr: "تقرير المخزون", labelEn: "Inventory Report", icon: "📦", primaryModule: "stockMovements", requires: { modules: { stockMovements: "edit", products: "view" } } },
  low_stock: { category: "inventory", labelAr: "المنتجات منخفضة المخزون", labelEn: "Low Stock Report", icon: "⚠️", primaryModule: "stockMovements", requires: { modules: { stockMovements: "edit", products: "view" } } },
  stock_movements: { category: "inventory", labelAr: "حركات المخزون", labelEn: "Stock Movements Report", icon: "🔄", primaryModule: "stockMovements", requires: { modules: { stockMovements: "edit" } } },
  warehouse_value: { category: "inventory", labelAr: "قيمة المخازن", labelEn: "Warehouse Value Report", icon: "🏭", primaryModule: "warehouses", requires: { modules: { warehouses: "edit" }, capabilities: ["sales.view_cost"] } },
  attendance: { category: "hr", labelAr: "تقرير الحضور", labelEn: "Attendance Report", icon: "🕐", primaryModule: "attendance", requires: { modules: { attendance: "view" } } },
  payroll: { category: "hr", labelAr: "تقرير الرواتب", labelEn: "Payroll Report", icon: "💵", primaryModule: "payroll", requires: { modules: { payroll: "view" }, capabilities: ["payroll.view_salaries"] } },
  employees: { category: "hr", labelAr: "تقرير الموظفين", labelEn: "Employees Report", icon: "🧑‍💼", primaryModule: "employees", requires: { modules: { employees: "view" } } },
  tasks: { category: "hr", labelAr: "تقرير المهام", labelEn: "Tasks Report", icon: "✅", primaryModule: "tasks", requires: { modules: { tasks: "view" } } },
  grades: { category: "school", labelAr: "درجات الطلاب ومتوسط المواد", labelEn: "Grades & Subject Averages", icon: "📊", primaryModule: "grades", requires: { modules: { grades: "view" } } },
  fees: { category: "school", labelAr: "رسوم الطلاب والتحصيل", labelEn: "Student Fees & Collection", icon: "💳", primaryModule: "fees", requires: { modules: { fees: "view" } } },
  students: { category: "school", labelAr: "الطلاب حسب الفصل", labelEn: "Students by Class", icon: "🎓", primaryModule: "students", requires: { modules: { students: "view" } } },
  journal: { category: "accounting", labelAr: "دفتر اليومية", labelEn: "Journal", icon: "📒", primaryModule: "journal", requires: { modules: { journal: "view" } } },
  ledger: { category: "accounting", labelAr: "دفتر الأستاذ", labelEn: "General Ledger", icon: "📚", primaryModule: "journal", requires: { modules: { journal: "view", accounts: "view" } } },
  trial_balance: { category: "accounting", labelAr: "ميزان المراجعة", labelEn: "Trial Balance", icon: "⚖️", primaryModule: "accounts", requires: { modules: { accounts: "view", journal: "view" } } },
  income_statement: { category: "accounting", labelAr: "قائمة الدخل", labelEn: "Income Statement", icon: "🧮", primaryModule: "journal", requires: { modules: { journal: "view", accounts: "view" } } },
  balance_sheet: { category: "accounting", labelAr: "الميزانية العمومية", labelEn: "Balance Sheet", icon: "🏦", primaryModule: "accounts", requires: { modules: { accounts: "view", journal: "view" } } },
  pos_sales: { category: "sales", labelAr: "مبيعات نقاط البيع والورديات", labelEn: "POS Sales & Shifts", icon: "🛎️", primaryModule: "pos", requires: { modules: { pos: "view", sales: "view" } } },
  contracting: { category: "contracting", labelAr: "المقاولات: قيمة العقود والمستخلصات والتكاليف", labelEn: "Contracting: Value, Billings & Costs", icon: "🏗️", primaryModule: "contracts", requires: { modules: { contracts: "view" } } },
  realestate: { category: "realestate", labelAr: "التطوير العقاري: الوحدات والأقساط", labelEn: "Real Estate: Units & Installments", icon: "🏠", primaryModule: "reUnits", requires: { modules: { reUnits: "view" } } },
  account_statement: { category: "accounting", labelAr: "كشف حساب", labelEn: "Account Statement", icon: "🧾", primaryModule: "accounts", requires: { modules: { accounts: "view", journal: "view" } } }
};

const COMPANY_ROLES = ["admin", "manager", "hr", "accountant", "sales", "warehouse", "teacher", "employee"];

function sanitizeCustomPermissions(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const moduleSource = input.modules && typeof input.modules === "object" ? input.modules : input;
  const modules = {};
  for (const [module, actions] of Object.entries(moduleSource)) {
    if (!MODULES.includes(module) || module === "platform") continue;
    if (!actions || typeof actions !== "object" || Array.isArray(actions)) continue;
    const clean = {};
    for (const action of ACTIONS) {
      if (typeof actions[action] === "boolean") clean[action] = actions[action];
    }
    if (Object.keys(clean).length) modules[module] = clean;
  }
  const capabilities = {};
  const capSource = input.capabilities && typeof input.capabilities === "object" ? input.capabilities : {};
  for (const [cap, value] of Object.entries(capSource)) {
    if (CAPABILITIES[cap] && cap !== "platform.companies" && typeof value === "boolean") {
      capabilities[cap] = value;
    }
  }
  const reports = {};
  const reportSource = input.reports && typeof input.reports === "object" ? input.reports : {};
  for (const [type, value] of Object.entries(reportSource)) {
    if (REPORT_TYPES[type] && typeof value === "boolean") reports[type] = value;
  }
  if (!Object.keys(modules).length && !Object.keys(capabilities).length && !Object.keys(reports).length) return null;
  return { modules, capabilities, reports };
}

function enabledSet(company) {
  if (!company) return null;
  const enabled = company.enabledModules && company.enabledModules.length
    ? company.enabledModules
    : (ACTIVITY_MODULES[company.activity] || ACTIVITY_MODULES.all);
  return new Set(enabled);
}

function effectivePermissions(user, company) {
  const role = typeof user === "string" ? user : (user && user.role) || "employee";
  const custom = typeof user === "object" && user ? sanitizeCustomPermissions(user.customPermissions) : null;
  const enabled = enabledSet(company);
  const modules = {};
  for (const module of MODULES) {
    const base = (PERMISSIONS[role] || {})[module] || [];
    const actions = ACTIONS.filter((action) => {
      const override = custom && custom.modules[module] ? custom.modules[module][action] : undefined;
      const allowed = typeof override === "boolean" ? override : base.includes(action);
      if (!allowed) return false;
      if (role === "superadmin") return module === "platform" || module === "dashboard";
      if (enabled && !enabled.has(module)) return false;
      return true;
    });
    if (actions.length) modules[module] = actions;
  }
  const capabilities = {};
  for (const cap of Object.keys(CAPABILITIES)) {
    const override = custom ? custom.capabilities[cap] : undefined;
    let allowed = typeof override === "boolean" ? override : (CAPABILITY_DEFAULTS[role] || []).includes(cap);
    if (cap === "platform.companies") allowed = role === "superadmin";
    if (allowed && role !== "superadmin" && enabled && !enabled.has(CAPABILITIES[cap].module)) allowed = false;
    capabilities[cap] = !!allowed;
  }
  const reports = {};
  for (const [type, def] of Object.entries(REPORT_TYPES)) {
    if (role === "superadmin") { reports[type] = false; continue; }
    if (enabled && !enabled.has(def.primaryModule)) { reports[type] = false; continue; }
    const override = custom && custom.reports ? custom.reports[type] : undefined;
    if (typeof override === "boolean") { reports[type] = override; continue; }
    const moduleOk = Object.entries(def.requires.modules || {}).every(([module, action]) =>
      (modules[module] || []).includes(action));
    const capOk = (def.requires.capabilities || []).every((cap) => capabilities[cap]);
    reports[type] = moduleOk && capOk;
  }
  return { modules, capabilities, reports };
}

function canReport(user, type, company) {
  return !!effectivePermissions(user, company).reports[type];
}

function allowedReports(user, company) {
  const effective = effectivePermissions(user, company);
  return Object.keys(REPORT_TYPES).filter((type) => effective.reports[type])
    .map((type) => ({ type, ...REPORT_TYPES[type], categoryLabelAr: REPORT_CATEGORIES[REPORT_TYPES[type].category].labelAr, categoryLabelEn: REPORT_CATEGORIES[REPORT_TYPES[type].category].labelEn }));
}

function can(user, module, action, company) {
  const role = typeof user === "string" ? user : (user && user.role) || "";
  if (typeof user === "string" && !company) {
    return ((PERMISSIONS[role] || {})[module] || []).includes(action || "view");
  }
  const effective = effectivePermissions(user, company);
  return (effective.modules[module] || []).includes(action || "view");
}

function canCapability(user, capability, company) {
  return !!effectivePermissions(user, company).capabilities[capability];
}

function permissionsFor(role) {
  return PERMISSIONS[role] || {};
}

function catalog() {
  return {
    activities: ACTIVITIES,
    modules: MODULES,
    moduleGroups: MODULE_GROUPS,
    actions: ACTIONS,
    capabilities: CAPABILITIES,
    capabilityDefaults: CAPABILITY_DEFAULTS,
    rolePermissions: PERMISSIONS,
    companyRoles: COMPANY_ROLES,
    reportTypes: REPORT_TYPES,
    reportCategories: REPORT_CATEGORIES
  };
}

module.exports = {
  MODULES, ACTIONS, MODULE_GROUPS, ACTIVITIES, ACTIVITY_MODULES, PERMISSIONS, CAPABILITIES,
  CAPABILITY_DEFAULTS, COMPANY_ROLES, REPORT_TYPES, REPORT_CATEGORIES, can, canCapability, canReport, allowedReports, permissionsFor,
  sanitizeCustomPermissions, effectivePermissions, catalog
};
