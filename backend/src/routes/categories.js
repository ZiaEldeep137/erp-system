const { createCrudRouter } = require('../utils/crudRouter');

module.exports = createCrudRouter({
  model: "category",
  requiredFields: ["name"],
  fields: ["name", "description"],
  searchFields: ["name"],
  include: { _count: { select: { products: true } } },
});
