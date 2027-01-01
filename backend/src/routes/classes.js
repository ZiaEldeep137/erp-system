const { createCrudRouter } = require('../utils/crudRouter');

module.exports = createCrudRouter({
  model: "classRoom",
  requiredFields: ["name"],
  fields: ["name", "gradeLevel", "capacity", "room", "teacherId"],
  numericFields: ["capacity", "teacherId"],
  searchFields: ["name", "gradeLevel", "room"],
  filterFields: ["teacherId"],
  include: { teacher: true, _count: { select: { students: true } } },
});
