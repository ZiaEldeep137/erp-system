const { createCrudRouter } = require('../utils/crudRouter');

module.exports = createCrudRouter({
  model: "warehouse",
  requiredFields: ["name"],
  fields: ["name", "location", "capacity", "manager"],
  numericFields: ["capacity"],
  searchFields: ["name", "location", "manager"],
  include: { _count: { select: { products: true } } },
});
