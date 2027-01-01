const { createCrudRouter } = require('../utils/crudRouter');

module.exports = createCrudRouter({
  model: "task",
  requiredFields: ["title"],
  fields: ["title", "description", "projectId", "assigneeId", "status", "priority", "dueDate"],
  numericFields: ["projectId", "assigneeId"],
  enumFields: ["status", "priority"],
  searchFields: ["title", "description"],
  filterFields: ["projectId", "assigneeId", "status", "priority"],
  include: { project: true, assignee: true },
});
