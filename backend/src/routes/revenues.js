const { createCrudRouter } = require('../utils/crudRouter');

module.exports = createCrudRouter({
  model: "revenue",
  requiredFields: ["title", "category", "amount"],
  fields: ["title", "category", "amount", "date", "description", "status"],
  numericFields: ["amount"],
  searchFields: ["title", "category", "description"],
  filterFields: ["category", "status"],
  orderBy: { date: 'desc' },
});
