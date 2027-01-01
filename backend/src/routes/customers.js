const { createCrudRouter } = require('../utils/crudRouter');

module.exports = createCrudRouter({
  model: "customer",
  requiredFields: ["name"],
  fields: ["name", "email", "phone", "address", "company", "balance", "status"],
  numericFields: ["balance"],
  searchFields: ["name", "email", "phone", "company"],
  filterFields: ["status"],
});
