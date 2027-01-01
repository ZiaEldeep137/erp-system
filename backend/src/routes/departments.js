const { createCrudRouter } = require('../utils/crudRouter');

module.exports = createCrudRouter({
  model: "department",
  requiredFields: ["name"],
  fields: ["name", "description", "manager"],
  searchFields: ["name", "manager"],
  include: { _count: { select: { employees: true } } },
});
