const { createCrudRouter } = require('../utils/crudRouter');

module.exports = createCrudRouter({
  model: "product",
  requiredFields: ["name", "sku", "categoryId", "price"],
  fields: ["name", "sku", "barcode", "categoryId", "warehouseId", "price", "cost", "stock", "minStock", "unit", "status", "description"],
  numericFields: ["categoryId", "warehouseId", "price", "cost", "stock", "minStock"],
  searchFields: ["name", "sku", "barcode"],
  filterFields: ["categoryId", "warehouseId", "status"],
  include: { category: true, warehouse: true },
});
