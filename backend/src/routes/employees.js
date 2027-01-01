const { createCrudRouter } = require('../utils/crudRouter');

module.exports = createCrudRouter({
  model: "employee",
  requiredFields: ["name", "jobTitle"],
  fields: ["name", "email", "phone", "jobTitle", "departmentId", "salary", "hireDate", "status", "address"],
  numericFields: ["departmentId", "salary"],
  enumFields: ["status"],
  searchFields: ["name", "email", "phone", "jobTitle"],
  filterFields: ["departmentId", "status"],
  include: { department: true },
});
