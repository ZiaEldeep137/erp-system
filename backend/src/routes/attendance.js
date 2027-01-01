const { createCrudRouter } = require('../utils/crudRouter');

module.exports = createCrudRouter({
  model: "attendance",
  requiredFields: ["employeeId", "date"],
  fields: ["employeeId", "date", "checkIn", "checkOut", "status", "notes"],
  numericFields: ["employeeId"],
  enumFields: ["status"],
  filterFields: ["employeeId", "status"],
  include: { employee: true },
  orderBy: { date: 'desc' },
});
