const { createCrudRouter } = require('../utils/crudRouter');

module.exports = createCrudRouter({
  model: "supplier",
  requiredFields: ["name"],
  fields: ["name", "email", "phone", "address", "company", "balance", "status"],
  numericFields: ["balance"],
  searchFields: ["name", "email", "phone", "company"],
  filterFields: ["status"],
});
