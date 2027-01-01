const { createCrudRouter } = require('../utils/crudRouter');

module.exports = createCrudRouter({
  model: "payroll",
  requiredFields: ["employeeId", "month", "year", "basicSalary"],
  fields: ["employeeId", "month", "year", "basicSalary", "allowances", "deductions", "bonus", "netSalary", "status", "paidAt"],
  numericFields: ["employeeId", "month", "year", "basicSalary", "allowances", "deductions", "bonus", "netSalary"],
  enumFields: ["status"],
  filterFields: ["employeeId", "month", "year", "status"],
  include: { employee: true },
  beforeCreate: (data) => { if (data.netSalary === undefined) data.netSalary = (data.basicSalary || 0) + (data.allowances || 0) + (data.bonus || 0) - (data.deductions || 0); return data; },
  beforeUpdate: (data, body, existing) => { const merged = { ...existing, ...data }; if (body.netSalary === undefined) data.netSalary = (merged.basicSalary || 0) + (merged.allowances || 0) + (merged.bonus || 0) - (merged.deductions || 0); return data; },
});
