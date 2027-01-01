const { createCrudRouter } = require('../utils/crudRouter');

module.exports = createCrudRouter({
  model: "teacher",
  requiredFields: ["name", "subject"],
  fields: ["name", "email", "phone", "subject", "salary", "hireDate", "status", "address"],
  numericFields: ["salary"],
  searchFields: ["name", "email", "phone", "subject"],
  filterFields: ["status"],
});
