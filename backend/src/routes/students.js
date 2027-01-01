const { createCrudRouter } = require('../utils/crudRouter');

module.exports = createCrudRouter({
  model: "student",
  requiredFields: ["name"],
  fields: ["name", "email", "phone", "classId", "parentName", "parentPhone", "birthDate", "gender", "status", "address"],
  numericFields: ["classId"],
  searchFields: ["name", "email", "phone", "parentName"],
  filterFields: ["classId", "status"],
  include: { classRoom: true },
});
