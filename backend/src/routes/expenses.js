const { createCrudRouter } = require('../utils/crudRouter');

module.exports = createCrudRouter({
  model: "expense",
  requiredFields: ["title", "category", "amount"],
  fields: ["title", "category", "amount", "date", "description", "departmentId", "status"],
  numericFields: ["amount", "departmentId"],
  searchFields: ["title", "category", "description"],
  filterFields: ["category", "departmentId", "status"],
  include: { department: true },
  orderBy: { date: 'desc' },
});
