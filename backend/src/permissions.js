const MODULES = [
  "dashboard", "products", "categories", "warehouses", "stockMovements", "customers", "sales",
  "suppliers", "purchases", "employees", "departments", "attendance", "payroll", "tasks",
  "projects", "students", "teachers", "classes", "grades", "fees", "expenses", "revenues",
  "reports", "users", "settings", "activity", "platform"
];

const ACTIVITY_MODULES = {
  trade: ["dashboard", "products", "categories", "warehouses", "stockMovements", "customers", "sales", "suppliers", "purchases", "employees", "departments", "attendance", "payroll", "tasks", "projects", "expenses", "revenues", "reports", "users", "settings", "activity"],
  services: ["dashboard", "customers", "sales", "employees", "departments", "attendance", "payroll", "tasks", "projects", "expenses", "revenues", "reports", "users", "settings", "activity"],
  school: ["dashboard", "students", "teachers", "classes", "grades", "fees", "employees", "departments", "attendance", "payroll", "tasks", "expenses", "revenues", "reports", "users", "settings", "activity"],
  all: MODULES.filter((m) => m !== "platform")
};

function grant(map, modules, actions) {
  modules.forEach((m) => { map[m] = actions.slice(); });
  return map;
}

const PERMISSIONS = {
  superadmin: grant({}, ["platform", "dashboard"], ["view", "create", "edit", "delete"]),
  admin: grant({}, MODULES.filter((m) => m !== "platform"), ["view", "create", "edit", "delete"]),
  manager: grant({}, MODULES.filter((m) => !["platform", "users", "settings"].includes(m)), ["view", "create", "edit", "delete"]),
  hr: grant(
    grant({}, ["dashboard", "projects"], ["view"]),
    ["employees", "departments", "attendance", "payroll", "tasks", "activity"],
    ["view", "create", "edit", "delete"]
  ),
  accountant: grant(
    grant({}, ["dashboard", "products", "categories", "warehouses", "stockMovements", "fees"], ["view"]),
    ["customers", "sales", "suppliers", "purchases", "expenses", "revenues", "reports", "activity"],
    ["view", "create", "edit", "delete"]
  ),
  sales: grant(
    grant({}, ["dashboard", "products", "categories", "warehouses"], ["view"]),
    ["customers", "sales", "tasks", "activity"],
    ["view", "create", "edit"]
  ),
  warehouse: grant(
    grant({}, ["dashboard", "suppliers", "purchases", "sales"], ["view"]),
    ["products", "categories", "warehouses", "stockMovements", "tasks", "activity"],
    ["view", "create", "edit", "delete"]
  ),
  teacher: grant(
    grant({}, ["dashboard", "students", "teachers", "classes"], ["view"]),
    ["grades", "fees", "attendance", "tasks", "activity"],
    ["view", "create", "edit"]
  ),
  employee: grant(
    grant({}, ["dashboard", "products", "customers", "sales", "attendance"], ["view"]),
    ["tasks", "activity"],
    ["view", "create", "edit"]
  )
};

const COMPANY_ROLES = ["admin", "manager", "hr", "accountant", "sales", "warehouse", "teacher", "employee"];

function can(role, module, action) {
  const actions = (PERMISSIONS[role] || {})[module] || [];
  return actions.includes(action || "view");
}

function permissionsFor(role) {
  return PERMISSIONS[role] || {};
}

module.exports = { MODULES, ACTIVITY_MODULES, PERMISSIONS, COMPANY_ROLES, can, permissionsFor };
