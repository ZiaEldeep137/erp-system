const { createCrudRouter } = require('../utils/crudRouter');

module.exports = createCrudRouter({
  model: "project",
  requiredFields: ["name"],
  fields: ["name", "description", "departmentId", "managerId", "status", "startDate", "endDate", "budget"],
  numericFields: ["departmentId", "managerId", "budget"],
  enumFields: ["status"],
  searchFields: ["name"],
  filterFields: ["status", "departmentId", "managerId"],
  include: { department: true, manager: true, tasks: true },
});
