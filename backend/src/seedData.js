function buildTradeSeed() {
  var seq = 1000;
  function id(p) { seq += 1; return p + "-" + seq; }
  function dAgo(n) { var d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); }
  function dAhead(n) { var d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
  function monthStr(offset) { var d = new Date(); d.setMonth(d.getMonth() + (offset || 0)); return d.toISOString().slice(0, 7); }
  var categories = ["إلكترونيات", "أجهزة مكتبية", "أثاث", "مواد غذائية", "ملابس", "أدوات مدرسية"].map(function (n) { return { id: id("cat"), name: n }; });
  var warehouses = [
    { id: id("wh"), name: "المخزن الرئيسي - القاهرة", location: "مدينة نصر، القاهرة", manager: "أحمد الشاذلي" },
    { id: id("wh"), name: "مخزن طرابلس", location: "حي الأندلس، طرابلس", manager: "محمد الفيتوري" }
  ];
  var prodData = [
    ["لابتوب HP Pavilion 15", "LAP-001", 0, 28500, 24000, 18, 0],
    ["شاشة سامسونج 24 بوصة", "MON-002", 0, 7200, 5900, 26, 0],
    ["كيبورد ميكانيكي RGB", "KEY-003", 0, 1450, 950, 42, 1],
    ["ماوس لوجيتك لاسلكي", "MOU-004", 0, 650, 420, 7, 0],
    ["طابعة كانون ليزر", "PRN-005", 1, 9800, 8100, 9, 0],
    ["كرسي مكتب جلد", "CHR-006", 2, 5400, 3900, 14, 1],
    ["مكتب خشب زان 160سم", "DSK-007", 2, 8900, 6400, 6, 0],
    ["زيت زيتون ليبي 1 لتر", "OIL-008", 3, 320, 230, 120, 1],
    ["تمر سكري فاخر 1كجم", "DAT-009", 3, 280, 190, 85, 1],
    ["قهوة عربية مطحونة 500جم", "COF-010", 3, 410, 290, 4, 0],
    ["قميص قطن مصري", "SHR-011", 4, 780, 480, 63, 0],
    ["حقيبة ظهر مدرسية", "BAG-012", 5, 520, 340, 38, 1],
    ["دفتر A4 مسطر 200 ورقة", "NTB-013", 5, 95, 55, 240, 0],
    ["سماعات بلوتوث Sony", "HDP-014", 0, 3200, 2400, 3, 1]
  ];
  var products = prodData.map(function (p) {
    return { id: id("prd"), name: p[0], sku: p[1], barcode: "622" + String(1000000000 + seq), categoryId: categories[p[2]].id, price: p[3], cost: p[4], stock: p[5], warehouseId: warehouses[p[6]].id };
  });
  var custData = [
    ["محمود عبد الرحمن", "شركة النيل للتجارة", "01001234567", "mahmoud@nile-trade.com", "الجيزة"],
    ["سارة خليل", "مكتبة الأمل", "01112345678", "sara@alamal.com", "المنصورة"],
    ["يوسف بن عمر", "مدرسة النور الدولية", "0912345678", "yousef@alnoor.edu", "طرابلس"],
    ["هبة مصطفى", "كافيه روز", "01223456789", "heba@rosecafe.com", "الإسكندرية"],
    ["خالد النجار", "النجار للأثاث", "01098765432", "khaled@elnaggar.com", "طنطا"],
    ["مريم الزنتاني", "بوتيك مريم", "0923456789", "mariam@boutique.ly", "بنغازي"],
    ["عمر فاروق", "فاروق للإلكترونيات", "01555667788", "omar@farouk-elec.com", "القاهرة"],
    ["نورهان سامي", "حضانة الشمس", "01066778899", "nourhan@sun-nursery.com", "حلوان"]
  ];
  var customers = custData.map(function (c) { return { id: id("cus"), name: c[0], company: c[1], phone: c[2], email: c[3], city: c[4] }; });
  var suppData = [
    ["شركة الأهرام للتوزيع", "حسام الدين علي", "01001112223", "sales@alahram-dist.com", "القاهرة"],
    ["مجموعة المتوسط التجارية", "عبد السلام الحداد", "0911112223", "info@med-group.ly", "مصراتة"],
    ["الدلتا للإلكترونيات", "رامي شوقي", "01221112223", "orders@delta-elec.com", "بنها"],
    ["مزارع الجبل الأخضر", "فاطمة البرعصي", "0922111223", "farm@greenmountain.ly", "البيضاء"],
    ["النسيج المصري الحديث", "دينا عادل", "01131112223", "dina@egytextile.com", "المحلة الكبرى"]
  ];
  var suppliers = suppData.map(function (s) { return { id: id("sup"), name: s[0], contact: s[1], phone: s[2], email: s[3], city: s[4] }; });
  function makeItems(specs) {
    return specs.map(function (s) {
      var p = products[s[0]];
      return { productId: p.id, name: p.name, qty: s[1], price: s[2] !== undefined ? s[2] : p.price };
    });
  }
  function totals(items, discount, taxRate) {
    var sub = items.reduce(function (a, i) { return a + i.qty * i.price; }, 0);
    var after = sub - (discount || 0);
    var tax = Math.round(after * (taxRate || 0) / 100);
    return { subtotal: sub, tax: tax, total: after + tax };
  }
  var salesSpecs = [
    [0, 28, [[0, 2], [3, 4]], 500, 14, "paid"],
    [2, 25, [[12, 60], [11, 25]], 0, 14, "paid"],
    [6, 21, [[1, 5], [2, 5]], 1000, 14, "paid"],
    [1, 18, [[12, 40], [13, 3]], 200, 14, "pending"],
    [4, 15, [[5, 4], [6, 2]], 800, 14, "paid"],
    [5, 12, [[10, 20]], 0, 14, "paid"],
    [3, 9, [[9, 15], [8, 10]], 150, 14, "pending"],
    [7, 6, [[11, 15], [12, 30]], 0, 14, "paid"],
    [0, 4, [[4, 2], [1, 3]], 600, 14, "paid"],
    [2, 2, [[0, 3], [2, 8]], 0, 14, "pending"],
    [6, 1, [[13, 5], [3, 6]], 300, 14, "paid"],
    [1, 0, [[12, 25], [9, 8]], 0, 14, "paid"]
  ];
  var sales = salesSpecs.map(function (s, idx) {
    var items = makeItems(s[2]);
    var t = totals(items, s[3], s[4]);
    return { id: id("sal"), number: "INV-" + (1001 + idx), customerId: customers[s[0]].id, date: dAgo(s[1]), items: items, discount: s[3], taxRate: s[4], subtotal: t.subtotal, tax: t.tax, total: t.total, status: s[5] };
  });
  var purchSpecs = [
    [2, 26, [[0, 10, 24000], [1, 15, 5900]], "paid"],
    [3, 20, [[7, 80, 230], [8, 60, 190]], "paid"],
    [0, 14, [[4, 6, 8100], [5, 8, 3900]], "pending"],
    [4, 8, [[10, 50, 480]], "paid"],
    [1, 3, [[13, 12, 2400], [2, 20, 950]], "pending"]
  ];
  var purchases = purchSpecs.map(function (s, idx) {
    var items = makeItems(s[2]);
    var t = totals(items, 0, 0);
    return { id: id("pur"), number: "PUR-" + (2001 + idx), supplierId: suppliers[s[0]].id, date: dAgo(s[1]), items: items, discount: 0, taxRate: 0, subtotal: t.subtotal, tax: 0, total: t.total, status: s[3] };
  });
  var stockMovements = [];
  sales.forEach(function (inv) {
    inv.items.forEach(function (i) {
      stockMovements.push({ id: id("mov"), productId: i.productId, type: "بيع", qty: -i.qty, date: inv.date, ref: inv.number, note: "فاتورة بيع " + inv.number });
    });
  });
  purchases.forEach(function (inv) {
    inv.items.forEach(function (i) {
      stockMovements.push({ id: id("mov"), productId: i.productId, type: "شراء", qty: i.qty, date: inv.date, ref: inv.number, note: "فاتورة شراء " + inv.number });
    });
  });
  stockMovements.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  var departments = ["الإدارة", "المبيعات", "المحاسبة", "تقنية المعلومات", "المخازن", "الموارد البشرية"].map(function (n) { return { id: id("dep"), name: n }; });
  var empData = [
    ["أحمد الشاذلي", 0, "مدير عام", 35000, "2021-03-01", "active", "01010020030", "ahmed@erp.local"],
    ["منى عبد العزيز", 2, "محاسبة أولى", 18000, "2022-01-15", "active", "01110020030", "mona@erp.local"],
    ["كريم وليد", 1, "مندوب مبيعات", 12000, "2022-06-01", "active", "01210020030", "karim@erp.local"],
    ["ليلى حسن", 3, "مطورة برمجيات", 22000, "2021-09-20", "active", "01510020030", "laila@erp.local"],
    ["طارق بن سالم", 4, "أمين مخزن", 9000, "2023-02-10", "active", "0911002003", "tarek@erp.local"],
    ["ريم الشريف", 5, "أخصائية موارد بشرية", 14000, "2022-11-05", "active", "01020030040", "reem@erp.local"],
    ["حسام مراد", 1, "مشرف مبيعات", 16000, "2020-08-17", "active", "01120030040", "hossam@erp.local"],
    ["دعاء إبراهيم", 2, "محاسبة", 13000, "2023-05-02", "active", "01220030040", "doaa@erp.local"],
    ["وليد القذافي", 3, "مهندس دعم فني", 15000, "2022-04-11", "onleave", "0922003004", "walid@erp.local"],
    ["إسراء محمد", 0, "سكرتيرة تنفيذية", 11000, "2023-09-01", "active", "01030040050", "esraa@erp.local"]
  ];
  var employees = empData.map(function (e) {
    return { id: id("emp"), name: e[0], departmentId: departments[e[1]].id, position: e[2], salary: e[3], hireDate: e[4], status: e[5], phone: e[6], email: e[7] };
  });
  var attendance = [];
  for (var day = 4; day >= 0; day--) {
    employees.slice(0, 8).forEach(function (emp, i) {
      var st = "present";
      if ((i + day) % 11 === 0) st = "absent";
      else if ((i + day) % 5 === 0) st = "late";
      attendance.push({
        id: id("att"), employeeId: emp.id, date: dAgo(day),
        checkIn: st === "absent" ? "" : (st === "late" ? "09:35" : "08:55"),
        checkOut: st === "absent" ? "" : "17:05", status: st
      });
    });
  }
  var payroll = employees.map(function (emp, i) {
    var bonus = i % 3 === 0 ? 1500 : (i % 3 === 1 ? 500 : 0);
    var deductions = i % 4 === 0 ? 300 : 0;
    return { id: id("pay"), employeeId: emp.id, month: monthStr(0), base: emp.salary, bonus: bonus, deductions: deductions, net: emp.salary + bonus - deductions };
  });
  var projects = [
    { id: id("prj"), name: "تطوير متجر إلكتروني", client: "شركة النيل للتجارة", status: "doing", startDate: dAgo(20), endDate: dAhead(25) },
    { id: id("prj"), name: "نظام إدارة مدرسة النور", client: "مدرسة النور الدولية", status: "doing", startDate: dAgo(35), endDate: dAhead(10) },
    { id: id("prj"), name: "هوية بصرية لبوتيك مريم", client: "بوتيك مريم", status: "done", startDate: dAgo(60), endDate: dAgo(12) },
    { id: id("prj"), name: "تطبيق توصيل كافيه روز", client: "كافيه روز", status: "todo", startDate: dAhead(3), endDate: dAhead(45) }
  ];
  var taskData = [
    ["تصميم صفحة المنتجات", 3, 0, "doing", 4],
    ["ربط بوابة الدفع", 3, 0, "todo", 9],
    ["مراجعة كشف حساب العميل", 1, 1, "doing", 2],
    ["جرد المخزن الرئيسي", 4, -1, "todo", 3],
    ["إرسال عروض أسعار جديدة", 2, -1, "done", -1],
    ["تدريب فريق المدرسة على النظام", 8, 1, "todo", 6],
    ["إعداد تقرير المبيعات الشهري", 6, -1, "doing", 1],
    ["تسليم الهوية البصرية النهائية", 5, 2, "done", -3]
  ];
  var tasks = taskData.map(function (t) {
    return { id: id("tsk"), title: t[0], assigneeId: employees[t[1]].id, projectId: t[2] >= 0 ? projects[t[2]].id : "", status: t[3], dueDate: t[4] >= 0 ? dAhead(t[4]) : dAgo(-t[4]) };
  });
  var classes = [
    { id: id("cls"), name: "الصف الأول أ", grade: "الأول الابتدائي", capacity: 30 },
    { id: id("cls"), name: "الصف الثالث ب", grade: "الثالث الابتدائي", capacity: 28 },
    { id: id("cls"), name: "الصف السادس أ", grade: "السادس الابتدائي", capacity: 32 },
    { id: id("cls"), name: "الصف التاسع أ", grade: "التاسع", capacity: 30 }
  ];
  var studentData = [
    ["آدم محمود عبد الرحمن", 0, "محمود عبد الرحمن", "01001234567", 18000, 18000],
    ["ليان سامح خليل", 0, "سامح خليل", "01112223334", 18000, 12000],
    ["ياسين عمر فاروق", 1, "عمر فاروق", "01555667788", 20000, 20000],
    ["مريم أحمد الشاذلي", 1, "أحمد الشاذلي", "01010020030", 20000, 10000],
    ["حمزة يوسف بن عمر", 2, "يوسف بن عمر", "0912345678", 24000, 24000],
    ["نور الدين خالد النجار", 2, "خالد النجار", "01098765432", 24000, 16000],
    ["فريدة حسام مراد", 2, "حسام مراد", "01120030040", 24000, 8000],
    ["سليم طارق بن سالم", 3, "طارق بن سالم", "0911002003", 28000, 28000],
    ["جنى وليد القذافي", 3, "وليد القذافي", "0922003004", 28000, 14000],
    ["علي رضا حسن", 3, "رضا حسن", "01099887766", 28000, 0],
    ["تالا كريم وليد", 0, "كريم وليد", "01210020030", 18000, 9000],
    ["زياد أمين السيد", 3, "أمين السيد", "01066778899", 28000, 21000]
  ];
  var students = studentData.map(function (s) {
    return {
      id: id("stu"), name: s[0], classId: classes[s[1]].id, guardian: s[2], phone: s[3],
      feesTotal: s[4], feesPaid: s[5], feesStatus: s[5] >= s[4] ? "paid" : (s[5] > 0 ? "partial" : "unpaid")
    };
  });
  var teachers = [
    { id: id("tea"), name: "أستاذ سامي عبد النور", subject: "رياضيات", salary: 16000, phone: "01011223344" },
    { id: id("tea"), name: "أستاذة هالة منصور", subject: "لغة عربية", salary: 14500, phone: "01111223344" },
    { id: id("tea"), name: "أستاذ جورج ميلاد", subject: "فيزياء", salary: 17000, phone: "01211223344" },
    { id: id("tea"), name: "أستاذة رانيا الزيات", subject: "لغة إنجليزية", salary: 15000, phone: "01511223344" },
    { id: id("tea"), name: "أستاذ بلال الحسيني", subject: "حاسب آلي", salary: 15500, phone: "01021223344" },
    { id: id("tea"), name: "أستاذة سحر عبد الله", subject: "علوم", salary: 14200, phone: "01121223344" }
  ];
  var subjects = ["رياضيات", "لغة عربية", "لغة إنجليزية", "علوم", "حاسب آلي"];
  var grades = [];
  students.forEach(function (stu, si) {
    subjects.forEach(function (sub, subi) {
      grades.push({
        id: id("grd"), studentId: stu.id, subject: sub,
        score: 62 + ((si * 7 + subi * 11) % 38), maxScore: 100, term: "الفصل الأول"
      });
    });
  });
  var fees = [];
  students.forEach(function (stu, i) {
    if (stu.feesPaid > 0) {
      fees.push({ id: id("fee"), studentId: stu.id, amount: Math.round(stu.feesPaid / 2), date: dAgo(40 - i), method: "تحويل بنكي" });
      fees.push({ id: id("fee"), studentId: stu.id, amount: stu.feesPaid - Math.round(stu.feesPaid / 2), date: dAgo(10 - (i % 9)), method: i % 2 ? "نقدي" : "بطاقة" });
    }
  });
  var expenses = [
    { id: id("exp"), title: "إيجار المكتب الرئيسي", category: "إيجارات", amount: 25000, date: dAgo(5) },
    { id: id("exp"), title: "فاتورة كهرباء ومياه", category: "مرافق", amount: 4200, date: dAgo(8) },
    { id: id("exp"), title: "حملة إعلانات فيسبوك", category: "تسويق", amount: 8000, date: dAgo(12) },
    { id: id("exp"), title: "اشتراك إنترنت فايبر", category: "مرافق", amount: 1800, date: dAgo(15) },
    { id: id("exp"), title: "صيانة أجهزة الحاسب", category: "صيانة", amount: 3500, date: dAgo(19) },
    { id: id("exp"), title: "مستلزمات مكتبية", category: "مستلزمات", amount: 2600, date: dAgo(23) }
  ];
  var revenues = [
    { id: id("rev"), title: "دفعة مشروع المتجر الإلكتروني", source: "مشاريع", amount: 45000, date: dAgo(7) },
    { id: id("rev"), title: "اشتراكات صيانة شهرية", source: "خدمات", amount: 12000, date: dAgo(11) },
    { id: id("rev"), title: "دورة تدريب برمجة", source: "تدريب", amount: 18000, date: dAgo(16) },
    { id: id("rev"), title: "دفعة نظام مدرسة النور", source: "مشاريع", amount: 60000, date: dAgo(22) }
  ];
  var activity = [
    { id: id("act"), text: "تم إنشاء فاتورة بيع " + sales[sales.length - 1].number, date: dAgo(0), user: "أحمد الشاذلي" },
    { id: id("act"), text: "تم استلام فاتورة شراء " + purchases[purchases.length - 1].number, date: dAgo(3), user: "طارق بن سالم" },
    { id: id("act"), text: "تمت إضافة طالب جديد: زياد أمين السيد", date: dAgo(4), user: "إسراء محمد" },
    { id: id("act"), text: "تم صرف رواتب شهر " + monthStr(0), date: dAgo(5), user: "منى عبد العزيز" },
    { id: id("act"), text: "تنبيه: مخزون سماعات بلوتوث Sony منخفض", date: dAgo(6), user: "النظام" },
    { id: id("act"), text: "تم إكمال مشروع هوية بصرية لبوتيك مريم", date: dAgo(12), user: "ريم الشريف" }
  ];
  return {
    settings: { companyName: "شركة النور التجارية", currency: "EGP", taxRate: 14, theme: "dark", whatsapp: "" },
    users: [
      { id: "u-admin", name: "أحمد الشاذلي", email: "admin@erp.local", password: "admin123", role: "admin", phone: "", avatar: "", title: "مدير النظام", department: "الإدارة" },
      { id: "u-manager", name: "منى عبد العزيز", email: "manager@erp.local", password: "manager123", role: "manager", phone: "", avatar: "", title: "مدير العمليات", department: "الإدارة" },
      { id: "u-employee", name: "كريم وليد", email: "employee@erp.local", password: "employee123", role: "employee", phone: "", avatar: "", title: "موظف مبيعات", department: "المبيعات" },
      { id: "u-teacher", name: "أستاذ سامي عبد النور", email: "teacher@erp.local", password: "teacher123", role: "teacher", phone: "", avatar: "", title: "معلم رياضيات", department: "التعليم" },
      { id: "u-hr", name: "ريم الشريف", email: "hr@erp.local", password: "hr123", role: "hr", phone: "", avatar: "", title: "مديرة الموارد البشرية", department: "الموارد البشرية" },
      { id: "u-accountant", name: "منى عبد العزيز", email: "accountant@erp.local", password: "account123", role: "accountant", phone: "", avatar: "", title: "محاسبة أولى", department: "المحاسبة" },
      { id: "u-sales", name: "كريم وليد", email: "sales@erp.local", password: "sales123", role: "sales", phone: "", avatar: "", title: "مندوب مبيعات", department: "المبيعات" },
      { id: "u-warehouse", name: "طارق بن سالم", email: "warehouse@erp.local", password: "warehouse123", role: "warehouse", phone: "", avatar: "", title: "أمين مخزن", department: "المخازن" }
    ],
    categories: categories, warehouses: warehouses, products: products, stockMovements: stockMovements,
    customers: customers, sales: sales, suppliers: suppliers, purchases: purchases,
    departments: departments, employees: employees, attendance: attendance, payroll: payroll,
    projects: projects, tasks: tasks, classes: classes, students: students, teachers: teachers,
    grades: grades, fees: fees, expenses: expenses, revenues: revenues, activity: activity
  };
}
function tagRows(rows, companyId, prefix) {
  return (rows || []).map(function (row) {
    var copy = JSON.parse(JSON.stringify(row));
    copy.companyId = companyId;
    if (prefix && copy.id && copy.id.indexOf(prefix) !== 0) copy.id = prefix + copy.id;
    return copy;
  });
}
function remapIds(data, prefix) {
  var map = {};
  Object.keys(data).forEach(function (key) {
    if (!Array.isArray(data[key])) return;
    data[key].forEach(function (row) { if (row.id) map[row.id] = prefix + row.id; });
  });
  function walk(value) {
    if (typeof value === "string" && map[value]) return map[value];
    if (Array.isArray(value)) return value.map(walk);
    if (value && typeof value === "object") {
      Object.keys(value).forEach(function (key) { value[key] = walk(value[key]); });
    }
    return value;
  }
  return walk(JSON.parse(JSON.stringify(data)));
}
function buildServicesSeed() {
  var base = buildTradeSeed();
  var data = remapIds(base, "svc-");
  data.settings = { companyName: "شركة الأفق للخدمات البرمجية", currency: "EGP", taxRate: 14, theme: "dark", whatsapp: "" };
  data.users = [
    { id: "svc-u-admin", name: "ليلى حسن", email: "services@erp.local", password: "services123", role: "admin", phone: "", avatar: "", title: "مديرة الشركة", department: "الإدارة" },
    { id: "svc-u-hr", name: "سارة محمود", email: "hr@services.erp.local", password: "hr123", role: "hr", phone: "", avatar: "", title: "موارد بشرية", department: "الموارد البشرية" },
    { id: "svc-u-accountant", name: "عمر الشريف", email: "accountant@services.erp.local", password: "account123", role: "accountant", phone: "", avatar: "", title: "محاسب", department: "المحاسبة" },
    { id: "svc-u-manager", name: "حسام مراد", email: "manager@services.erp.local", password: "manager123", role: "manager", phone: "", avatar: "", title: "مدير مشاريع", department: "الإدارة" }
  ];
  ["categories", "warehouses", "products", "stockMovements", "suppliers", "purchases", "classes", "students", "teachers", "grades", "fees"].forEach(function (key) { data[key] = []; });
  data.customers = data.customers.slice(0, 5);
  data.sales = data.sales.slice(0, 5).map(function (inv, i) { inv.number = "SVC-INV-" + (3001 + i); inv.items = [{ productId: "", name: "خدمة تطوير برمجيات", qty: 1, price: inv.total }]; return inv; });
  data.employees = data.employees.slice(0, 8);
  data.attendance = data.attendance.filter(function (a) { return data.employees.some(function (e) { return e.id === a.employeeId; }); });
  data.payroll = data.payroll.filter(function (a) { return data.employees.some(function (e) { return e.id === a.employeeId; }); });
  data.activity = [{ id: "svc-act-1", text: "تم إنشاء شركة الخدمات التجريبية", date: new Date().toISOString().slice(0, 10), user: "النظام" }];
  return data;
}
function buildSchoolSeed() {
  var base = buildTradeSeed();
  var data = remapIds(base, "sch-");
  data.settings = { companyName: "مدرسة النور الدولية", currency: "EGP", taxRate: 0, theme: "dark", whatsapp: "" };
  data.users = [
    { id: "sch-u-admin", name: "يوسف بن عمر", email: "school@erp.local", password: "school123", role: "admin", phone: "", avatar: "", title: "مدير المدرسة", department: "الإدارة" },
    { id: "sch-u-hr", name: "هالة منصور", email: "hr@school.erp.local", password: "hr123", role: "hr", phone: "", avatar: "", title: "موارد بشرية", department: "الموارد البشرية" },
    { id: "sch-u-accountant", name: "دعاء إبراهيم", email: "accountant@school.erp.local", password: "account123", role: "accountant", phone: "", avatar: "", title: "محاسبة المدرسة", department: "المحاسبة" },
    { id: "sch-u-teacher", name: "أستاذة رانيا الزيات", email: "teacher@school.erp.local", password: "teacher123", role: "teacher", phone: "", avatar: "", title: "معلمة لغة إنجليزية", department: "التعليم" }
  ];
  ["categories", "warehouses", "products", "stockMovements", "customers", "sales", "suppliers", "purchases", "projects"].forEach(function (key) { data[key] = []; });
  data.employees = data.employees.slice(0, 6);
  data.attendance = data.attendance.filter(function (a) { return data.employees.some(function (e) { return e.id === a.employeeId; }); });
  data.payroll = data.payroll.filter(function (a) { return data.employees.some(function (e) { return e.id === a.employeeId; }); });
  data.tasks = data.tasks.slice(0, 4);
  data.activity = [{ id: "sch-act-1", text: "تم إنشاء مدرسة النور التجريبية", date: new Date().toISOString().slice(0, 10), user: "النظام" }];
  return data;
}

function buildConstructionSeed() {
  var base = buildTradeSeed();
  var data = remapIds(base, "con-");
  function dAgo(n) { var d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); }
  function dAhead(n) { var d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
  data.settings = { companyName: "شركة الأفق للمقاولات والتطوير العقاري", currency: "EGP", taxRate: 14, theme: "dark", whatsapp: "", vatNumber: "300123456700003", commercialRegister: "1010123456", zatcaEnabled: true, defaultInvoiceType: "standard" };
  data.users = [
    { id: "con-u-admin", name: "مهندس كريم سامي", email: "construction@erp.local", password: "construction123", role: "admin", phone: "", avatar: "", title: "مدير الشركة", department: "الإدارة" },
    { id: "con-u-accountant", name: "أستاذة نجلاء حسن", email: "accountant@construction.erp.local", password: "account123", role: "accountant", phone: "", avatar: "", title: "محاسبة مشاريع", department: "المحاسبة" },
    { id: "con-u-hr", name: "أستاذ وليد عمر", email: "hr@construction.erp.local", password: "hr123", role: "hr", phone: "", avatar: "", title: "موارد بشرية", department: "الموارد البشرية" }
  ];
  ["classes", "students", "teachers", "grades", "fees"].forEach(function (key) { data[key] = []; });
  data.employees = data.employees.slice(0, 8).map(function (e, i) { e.fingerprintId = String(1001 + i); return e; });
  data.attendance = data.attendance.filter(function (a) { return data.employees.some(function (e) { return e.id === a.employeeId; }); });
  data.payroll = data.payroll.filter(function (a) { return data.employees.some(function (e) { return e.id === a.employeeId; }); });
  data.contracts = [
    { id: "con-contract-1", name: "برج سكني — التجمع الخامس", client: "شركة النيل للتطوير", contractValue: 48000000, retentionRate: 5, status: "active", startDate: dAgo(180), endDate: dAhead(240), progress: 42,
      boq: [
        { item: "أعمال حفر وردم", qty: 12000, unit: "م3", price: 450 },
        { item: "خرسانة مسلحة قواعد وأعمدة", qty: 8500, unit: "م3", price: 3200 },
        { item: "مباني طوب", qty: 26000, unit: "م2", price: 380 },
        { item: "تشطيبات داخلية", qty: 14000, unit: "م2", price: 950 }
      ] },
    { id: "con-contract-2", name: "مستشفى خاص — العاصمة الإدارية", client: "مجموعة الشفاء الطبية", contractValue: 96000000, retentionRate: 10, status: "active", startDate: dAgo(90), endDate: dAhead(420), progress: 18,
      boq: [
        { item: "هيكل خرساني", qty: 16000, unit: "م3", price: 3400 },
        { item: "أنظمة MEP", qty: 1, unit: "مقطوعية", price: 18000000 }
      ] }
  ];
  data.progressBillings = [
    { id: "con-bill-1", contractId: "con-contract-1", number: "مستخلص 1", date: dAgo(60), percent: 15, amount: 7200000, retention: 360000, net: 6840000, status: "paid" },
    { id: "con-bill-2", contractId: "con-contract-1", number: "مستخلص 2", date: dAgo(20), percent: 27, amount: 5760000, retention: 288000, net: 5472000, status: "pending" },
    { id: "con-bill-3", contractId: "con-contract-2", number: "مستخلص 1", date: dAgo(10), percent: 18, amount: 17280000, retention: 1728000, net: 15552000, status: "pending" }
  ];
  data.subcontractors = [
    { id: "con-sub-1", name: "المتحدة لأعمال الحدادة", contractId: "con-contract-1", work: "حديد تسليح", amount: 6500000, paid: 4200000, phone: "01001112223", status: "active" },
    { id: "con-sub-2", name: "النور للتشطيبات", contractId: "con-contract-1", work: "محارة ودهانات", amount: 4800000, paid: 1500000, phone: "01112223334", status: "active" }
  ];
  data.siteExpenses = [
    { id: "con-site-1", contractId: "con-contract-1", title: "خرسانة جاهزة — دفعة مارس", category: "مواد بناء", amount: 2850000, date: dAgo(25), paymentMethod: "bank" },
    { id: "con-site-2", contractId: "con-contract-1", title: "إيجار ونش برجي", category: "معدات", amount: 420000, date: dAgo(12), paymentMethod: "cash" },
    { id: "con-site-3", contractId: "con-contract-2", title: "حديد تسليح", category: "مواد بناء", amount: 5100000, date: dAgo(8), paymentMethod: "bank" }
  ];
  data.reProjects = [
    { id: "con-proj-1", name: "كمبوند الأفق ريزيدنس", location: "التجمع الخامس، القاهرة", status: "active", totalUnits: 6, startDate: dAgo(200), endDate: dAhead(300) }
  ];
  data.reUnits = [
    { id: "con-unit-1", projectId: "con-proj-1", code: "A-101", type: "شقة", area: 145, price: 4350000, status: "sold", floor: "1" },
    { id: "con-unit-2", projectId: "con-proj-1", code: "A-102", type: "شقة", area: 160, price: 4960000, status: "reserved", floor: "1" },
    { id: "con-unit-3", projectId: "con-proj-1", code: "B-201", type: "شقة", area: 180, price: 5760000, status: "available", floor: "2" },
    { id: "con-unit-4", projectId: "con-proj-1", code: "B-202", type: "دوبلكس", area: 260, price: 9100000, status: "available", floor: "2-3" },
    { id: "con-unit-5", projectId: "con-proj-1", code: "C-301", type: "بنتهاوس", area: 320, price: 12800000, status: "available", floor: "3" },
    { id: "con-unit-6", projectId: "con-proj-1", code: "S-01", type: "محل تجاري", area: 90, price: 7200000, status: "reserved", floor: "أرضي" }
  ];
  data.reReservations = [
    { id: "con-res-1", unitId: "con-unit-1", customerName: "محمود عبد الرحمن", date: dAgo(90), downPayment: 870000, totalPrice: 4350000, installmentCount: 12, installmentValue: 290000, status: "sold" },
    { id: "con-res-2", unitId: "con-unit-2", customerName: "سارة خليل", date: dAgo(30), downPayment: 496000, totalPrice: 4960000, installmentCount: 16, installmentValue: 279000, status: "reserved" }
  ];
  data.rePayments = [
    { id: "con-pay-1", reservationId: "con-res-1", unitId: "con-unit-1", customerName: "محمود عبد الرحمن", dueDate: dAgo(60), amount: 290000, paidAmount: 290000, date: dAgo(59), status: "paid", method: "bank" },
    { id: "con-pay-2", reservationId: "con-res-1", unitId: "con-unit-1", customerName: "محمود عبد الرحمن", dueDate: dAgo(30), amount: 290000, paidAmount: 290000, date: dAgo(28), status: "paid", method: "bank" },
    { id: "con-pay-3", reservationId: "con-res-1", unitId: "con-unit-1", customerName: "محمود عبد الرحمن", dueDate: dAgo(2), amount: 290000, paidAmount: 0, date: "", status: "pending", method: "" },
    { id: "con-pay-4", reservationId: "con-res-2", unitId: "con-unit-2", customerName: "سارة خليل", dueDate: dAhead(15), amount: 279000, paidAmount: 0, date: "", status: "pending", method: "" }
  ];
  data.reInvestors = [
    { id: "con-inv-1", name: "مجموعة الأفق الاستثمارية", projectId: "con-proj-1", sharePercent: 60, invested: 30000000, returns: 4500000, phone: "" },
    { id: "con-inv-2", name: "صندوق النيل العقاري", projectId: "con-proj-1", sharePercent: 40, invested: 20000000, returns: 3000000, phone: "" }
  ];
  data.fpDevices = [
    { id: "con-fp-1", name: "جهاز بصمة الموقع الرئيسي", ip: "192.168.1.201", port: 4370, serial: "ZK-DEMO-001", location: "بوابة الموقع", status: "active" }
  ];
  data.posShifts = [];
  data.activity = [{ id: "con-act-1", text: "تم إنشاء شركة المقاولات والتطوير العقاري التجريبية", date: dAgo(0), user: "النظام" }];
  return data;
}

function buildMultiSeed() {
  var trade = buildTradeSeed();
  var services = buildServicesSeed();
  var school = buildSchoolSeed();
  var construction = buildConstructionSeed();
  var ends = new Date(); ends.setFullYear(ends.getFullYear() + 1);
  var companies = [
    { id: "comp-trade", name: "شركة النور التجارية", slug: "alnoor-trade", logo: "", primaryColor: "#14b8a6", activity: "trade", plan: "pro", seatLimit: 25, subscriptionStatus: "active", subscriptionEndsAt: ends.toISOString().slice(0, 10), currency: "EGP", phone: "", email: "admin@erp.local", address: "القاهرة", createdBy: "superadmin@erp.local" },
    { id: "comp-services", name: "شركة الأفق للخدمات البرمجية", slug: "ofoq-services", logo: "", primaryColor: "#8b5cf6", activity: "services", plan: "basic", seatLimit: 15, subscriptionStatus: "trial", subscriptionEndsAt: ends.toISOString().slice(0, 10), currency: "EGP", phone: "", email: "services@erp.local", address: "القاهرة", createdBy: "superadmin@erp.local" },
    { id: "comp-school", name: "مدرسة النور الدولية", slug: "alnoor-school", logo: "", primaryColor: "#f59e0b", activity: "school", plan: "pro", seatLimit: 30, subscriptionStatus: "active", subscriptionEndsAt: ends.toISOString().slice(0, 10), currency: "EGP", phone: "", email: "school@erp.local", address: "طرابلس", createdBy: "superadmin@erp.local" },
    { id: "comp-construction", name: "شركة الأفق للمقاولات والتطوير العقاري", slug: "ofoq-construction", logo: "", primaryColor: "#f97316", activity: "construction", plan: "pro", seatLimit: 25, subscriptionStatus: "active", subscriptionEndsAt: ends.toISOString().slice(0, 10), currency: "EGP", phone: "", email: "construction@erp.local", address: "القاهرة", createdBy: "superadmin@erp.local" }
  ];
  var datasets = { "comp-trade": trade, "comp-services": services, "comp-school": school, "comp-construction": construction };
  Object.keys(datasets).forEach(function (companyId) {
    var data = datasets[companyId];
    Object.keys(data).forEach(function (key) {
      if (Array.isArray(data[key])) data[key] = tagRows(data[key], companyId, "");
    });
    data.settings.companyId = companyId;
  });
  return {
    companies: companies,
    datasets: datasets,
    superadmin: { id: "u-superadmin", companyId: "", name: "مالك المنصة", email: "superadmin@erp.local", password: "super123", role: "superadmin", phone: "", avatar: "", title: "Super Admin", department: "المنصة" }
  };
}
module.exports = buildTradeSeed;
module.exports.buildMultiSeed = buildMultiSeed;
module.exports.buildServicesSeed = buildServicesSeed;
module.exports.buildSchoolSeed = buildSchoolSeed;
module.exports.buildConstructionSeed = buildConstructionSeed;
