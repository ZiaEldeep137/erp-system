const { createCrudRouter } = require('../utils/crudRouter');

module.exports = createCrudRouter({
  model: "grade",
  requiredFields: ["studentId", "subject", "score"],
  fields: ["studentId", "teacherId", "classId", "subject", "score", "maxScore", "term", "notes", "date"],
  numericFields: ["studentId", "teacherId", "classId", "score", "maxScore"],
  searchFields: ["subject", "term"],
  filterFields: ["studentId", "teacherId", "classId", "subject", "term"],
  include: { student: true, teacher: true, classRoom: true },
});
