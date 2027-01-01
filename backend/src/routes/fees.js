const { createCrudRouter } = require('../utils/crudRouter');

module.exports = createCrudRouter({
  model: "feePayment",
  requiredFields: ["studentId", "amount"],
  fields: ["studentId", "amount", "type", "status", "dueDate", "paidAt", "method", "notes"],
  numericFields: ["studentId", "amount"],
  enumFields: ["status"],
  searchFields: ["type", "method"],
  filterFields: ["studentId", "status", "type"],
  include: { student: true },
});
