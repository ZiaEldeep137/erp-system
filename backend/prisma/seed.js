const path = require('path');

try {
  if (typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(path.join(__dirname, '..', '.env'));
  }
} catch (error) {
  void error;
}

const bcrypt = require('bcryptjs');
const prisma = require('../src/prisma');

function daysAgo(days) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date;
}

function today() {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
}

async function seedUsers() {
  const users = [
    { name: 'مدير النظام', email: 'admin@erp.local', password: 'admin123', role: 'ADMIN' },
    { name: 'مدير العمليات', email: 'manager@erp.local', password: 'manager123', role: 'MANAGER' },
    { name: 'موظف المبيعات', email: 'employee@erp.local', password: 'employee123', role: 'EMPLOYEE' }
  ];
  const created = {};
  for (const user of users) {
    const hashed = await bcrypt.hash(user.password, 10);
    created[user.role] = await prisma.user.upsert({
      where: { email: user.email },
      update: { name: user.name, password: hashed, role: user.role, isActive: true },
      create: { name: user.name, email: user.email, password: hashed, role: user.role }
    });
  }
  return created;
}

async function seedSettings() {
  const settings = [
    { key: 'company_name', value: 'شركة النور للتجارة والتعليم', group: 'company' },
    { key: 'currency', value: 'EGP', group: 'company' },
    { key: 'tax_rate', value: '14', group: 'finance' },
    { key: 'language', value: 'ar', group: 'general' },
    { key: 'low_stock_threshold', value: '5', group: 'inventory' }
  ];
  for (const setting of settings) {
    await prisma.setting.upsert({
      where: { key: setting.key },
      update: { value: setting.value, group: setting.group },
      create: setting
    });
  }
}

async function seedDemoData(admin) {
  const electronics = await prisma.category.create({ data: { name: 'إلكترونيات', description: 'أجهزة كمبيوتر وملحقاتها' } });
  const furniture = await prisma.category.create({ data: { name: 'أثاث مكتبي', description: 'مكاتب وكراسي' } });
  const stationery = await prisma.category.create({ data: { name: 'قرطاسية', description: 'أدوات مكتبية ومدرسية' } });

  const mainWarehouse = await prisma.warehouse.create({
    data: { name: 'المخزن الرئيسي', location: 'القاهرة', capacity: 5000, manager: 'أحمد سامي' }
  });
  const branchWarehouse = await prisma.warehouse.create({
    data: { name: 'مخزن فرع الإسكندرية', location: 'الإسكندرية', capacity: 2000, manager: 'سارة محمود' }
  });

  const productData = [
    { name: 'لابتوب HP ProBook', sku: 'LAP-001', barcode: '622100100001', categoryId: electronics.id, warehouseId: mainWarehouse.id, price: 32000, cost: 26000, stock: 25, minStock: 5, unit: 'piece', description: 'لابتوب للأعمال بمعالج حديث وذاكرة 16 جيجا' },
    { name: 'ماوس لاسلكي', sku: 'MOU-002', barcode: '622100100002', categoryId: electronics.id, warehouseId: mainWarehouse.id, price: 450, cost: 280, stock: 120, minStock: 20, unit: 'piece', description: 'ماوس لاسلكي ببطارية قابلة للشحن' },
    { name: 'كيبورد ميكانيكي', sku: 'KEY-003', barcode: '622100100003', categoryId: electronics.id, warehouseId: mainWarehouse.id, price: 1800, cost: 1200, stock: 4, minStock: 10, unit: 'piece', description: 'كيبورد ميكانيكي بإضاءة خلفية' },
    { name: 'شاشة 24 بوصة', sku: 'MON-004', barcode: '622100100004', categoryId: electronics.id, warehouseId: branchWarehouse.id, price: 6500, cost: 5000, stock: 18, minStock: 5, unit: 'piece', description: 'شاشة Full HD مقاس 24 بوصة' },
    { name: 'طابعة ليزر', sku: 'PRN-005', barcode: '622100100005', categoryId: electronics.id, warehouseId: mainWarehouse.id, price: 9800, cost: 7500, stock: 9, minStock: 3, unit: 'piece', description: 'طابعة ليزر أبيض وأسود' },
    { name: 'كرسي مكتبي', sku: 'CHR-006', barcode: '622100100006', categoryId: furniture.id, warehouseId: branchWarehouse.id, price: 4200, cost: 3000, stock: 30, minStock: 5, unit: 'piece', description: 'كرسي مكتبي مريح قابل للتعديل' },
    { name: 'مكتب خشبي', sku: 'DSK-007', barcode: '622100100007', categoryId: furniture.id, warehouseId: mainWarehouse.id, price: 7500, cost: 5200, stock: 12, minStock: 3, unit: 'piece', description: 'مكتب خشبي بثلاثة أدراج' },
    { name: 'دفتر A4', sku: 'NBK-008', barcode: '622100100008', categoryId: stationery.id, warehouseId: mainWarehouse.id, price: 85, cost: 50, stock: 500, minStock: 50, unit: 'piece', description: 'دفتر مسطر 100 ورقة' },
    { name: 'قلم جاف أزرق', sku: 'PEN-009', barcode: '622100100009', categoryId: stationery.id, warehouseId: branchWarehouse.id, price: 25, cost: 12, stock: 3, minStock: 100, unit: 'piece', description: 'قلم جاف أزرق' }
  ];
  const products = [];
  for (const item of productData) {
    products.push(await prisma.product.create({ data: item }));
  }

  const customers = [];
  const customerData = [
    { name: 'محمد عبد الرحمن', email: 'mohamed@example.com', phone: '01001234567', address: 'مدينة نصر، القاهرة', company: 'شركة الأفق للتقنية', balance: 0 },
    { name: 'فاطمة الزهراء علي', email: 'fatma@example.com', phone: '01112345678', address: 'المعادي، القاهرة', company: 'مدرسة النور الدولية', balance: 12500 },
    { name: 'خالد حسن إبراهيم', email: 'khaled@example.com', phone: '01223456789', address: 'سموحة، الإسكندرية', company: 'مكتبة المعرفة', balance: 0 },
    { name: 'نور الدين سامي', email: 'nour@example.com', phone: '01534567890', address: 'الدقي، الجيزة', company: 'شركة البناء الحديث', balance: 3400 }
  ];
  for (const item of customerData) customers.push(await prisma.customer.create({ data: item }));

  const suppliers = [];
  const supplierData = [
    { name: 'شركة التوريدات الحديثة', email: 'sales@modern-supplies.example.com', phone: '0223456789', address: 'المنطقة الصناعية، العاشر من رمضان', company: 'التوريدات الحديثة', balance: 0 },
    { name: 'مؤسسة الخليج للإلكترونيات', email: 'orders@gulf-electronics.example.com', phone: '0234567890', address: 'العبور، القاهرة', company: 'الخليج للإلكترونيات', balance: 26000 },
    { name: 'دار القرطاسية العربية', email: 'info@arab-stationery.example.com', phone: '0245678901', address: 'وسط البلد، القاهرة', company: 'القرطاسية العربية', balance: 0 }
  ];
  for (const item of supplierData) suppliers.push(await prisma.supplier.create({ data: item }));

  const salesDept = await prisma.department.create({ data: { name: 'المبيعات', description: 'فريق المبيعات وخدمة العملاء', manager: 'أحمد سامي' } });
  const hrDept = await prisma.department.create({ data: { name: 'الموارد البشرية', description: 'التوظيف وشؤون الموظفين', manager: 'سارة محمود' } });
  const itDept = await prisma.department.create({ data: { name: 'تقنية المعلومات', description: 'الدعم الفني وتطوير الأنظمة', manager: 'عمر فاروق' } });
  const accountingDept = await prisma.department.create({ data: { name: 'المحاسبة', description: 'الحسابات والتقارير المالية', manager: 'هبة وليد' } });
  const educationDept = await prisma.department.create({ data: { name: 'الشؤون التعليمية', description: 'إدارة الطلاب والمعلمين', manager: 'كريم ناصر' } });

  const employeeData = [
    { name: 'أحمد سامي', email: 'ahmed.samy@erp.local', phone: '01011111111', jobTitle: 'مدير المبيعات', departmentId: salesDept.id, salary: 25000, hireDate: daysAgo(720), status: 'ACTIVE', address: 'القاهرة' },
    { name: 'سارة محمود', email: 'sara.mahmoud@erp.local', phone: '01022222222', jobTitle: 'أخصائية موارد بشرية', departmentId: hrDept.id, salary: 15000, hireDate: daysAgo(540), status: 'ACTIVE', address: 'الجيزة' },
    { name: 'عمر فاروق', email: 'omar.farouk@erp.local', phone: '01033333333', jobTitle: 'مهندس برمجيات', departmentId: itDept.id, salary: 30000, hireDate: daysAgo(400), status: 'ACTIVE', address: 'القاهرة' },
    { name: 'هبة وليد', email: 'heba.walid@erp.local', phone: '01044444444', jobTitle: 'محاسبة أولى', departmentId: accountingDept.id, salary: 18000, hireDate: daysAgo(650), status: 'ACTIVE', address: 'الإسكندرية' },
    { name: 'كريم ناصر', email: 'karim.nasser@erp.local', phone: '01055555555', jobTitle: 'منسق الشؤون التعليمية', departmentId: educationDept.id, salary: 16000, hireDate: daysAgo(300), status: 'ACTIVE', address: 'القاهرة' },
    { name: 'منى عبد الله', email: 'mona.abdullah@erp.local', phone: '01066666666', jobTitle: 'ممثلة خدمة عملاء', departmentId: salesDept.id, salary: 11000, hireDate: daysAgo(180), status: 'ON_LEAVE', address: 'المنصورة' }
  ];
  const employees = [];
  for (const item of employeeData) employees.push(await prisma.employee.create({ data: item }));

  const attendanceStatuses = ['PRESENT', 'PRESENT', 'LATE', 'PRESENT', 'PRESENT', 'LEAVE'];
  for (let index = 0; index < employees.length; index += 1) {
    await prisma.attendance.create({
      data: {
        employeeId: employees[index].id,
        date: today(),
        checkIn: attendanceStatuses[index] === 'LEAVE' ? null : '09:00',
        checkOut: attendanceStatuses[index] === 'LEAVE' ? null : '17:00',
        status: attendanceStatuses[index]
      }
    });
  }

  const now = new Date();
  for (let index = 0; index < employees.length; index += 1) {
    const employee = employees[index];
    const allowances = 1500;
    const deductions = index === 2 ? 300 : 0;
    const bonus = index === 0 ? 2000 : 0;
    await prisma.payroll.create({
      data: {
        employeeId: employee.id,
        month: now.getMonth() + 1,
        year: now.getFullYear(),
        basicSalary: employee.salary,
        allowances,
        deductions,
        bonus,
        netSalary: employee.salary + allowances + bonus - deductions,
        status: index < 4 ? 'PAID' : 'PENDING',
        paidAt: index < 4 ? now : null
      }
    });
  }

  const project1 = await prisma.project.create({
    data: { name: 'تطوير متجر إلكتروني', description: 'بناء متجر إلكتروني للشركة', departmentId: itDept.id, managerId: employees[2].id, status: 'IN_PROGRESS', startDate: daysAgo(45), endDate: daysAgo(-45), budget: 250000 }
  });
  const project2 = await prisma.project.create({
    data: { name: 'حملة تسويق العودة للمدارس', description: 'حملة تسويقية لموسم المدارس', departmentId: salesDept.id, managerId: employees[0].id, status: 'PLANNING', startDate: daysAgo(-7), endDate: daysAgo(-60), budget: 80000 }
  });
  const project3 = await prisma.project.create({
    data: { name: 'أرشفة ملفات الطلاب', description: 'رقمنة ملفات الطلاب الورقية', departmentId: educationDept.id, managerId: employees[4].id, status: 'COMPLETED', startDate: daysAgo(120), endDate: daysAgo(10), budget: 40000 }
  });

  await prisma.task.createMany({
    data: [
      { title: 'تصميم صفحة المنتجات', description: 'تصميم واجهة عرض المنتجات في المتجر', projectId: project1.id, assigneeId: employees[2].id, status: 'IN_PROGRESS', priority: 'HIGH', dueDate: daysAgo(-5) },
      { title: 'ربط بوابة الدفع', description: 'دمج وسائل الدفع الإلكتروني', projectId: project1.id, assigneeId: employees[2].id, status: 'TODO', priority: 'URGENT', dueDate: daysAgo(-14) },
      { title: 'إعداد عروض الأسعار', description: 'تجهيز عروض موسم المدارس', projectId: project2.id, assigneeId: employees[0].id, status: 'TODO', priority: 'MEDIUM', dueDate: daysAgo(-10) },
      { title: 'مراجعة كشف الرواتب', description: 'مراجعة رواتب الشهر الحالي قبل الصرف', assigneeId: employees[3].id, status: 'REVIEW', priority: 'HIGH', dueDate: daysAgo(-2) },
      { title: 'جدولة مقابلات التوظيف', description: 'تنسيق مقابلات مرشحي خدمة العملاء', assigneeId: employees[1].id, status: 'DONE', priority: 'LOW', dueDate: daysAgo(1) },
      { title: 'متابعة مصروفات الطلاب المتأخرة', description: 'التواصل مع أولياء الأمور بشأن الرسوم', projectId: project3.id, assigneeId: employees[4].id, status: 'IN_PROGRESS', priority: 'MEDIUM', dueDate: daysAgo(-3) }
    ]
  });

  const teacherData = [
    { name: 'أستاذ محمود الشريف', email: 'mahmoud.teacher@erp.local', phone: '01111111111', subject: 'رياضيات', salary: 14000, hireDate: daysAgo(900), status: 'active' },
    { name: 'أستاذة رنا حسام', email: 'rana.teacher@erp.local', phone: '01122222222', subject: 'فيزياء', salary: 14500, hireDate: daysAgo(800), status: 'active' },
    { name: 'أستاذ يوسف إبراهيم', email: 'youssef.teacher@erp.local', phone: '01133333333', subject: 'حاسب آلي', salary: 16000, hireDate: daysAgo(500), status: 'active' },
    { name: 'أستاذة دينا كامل', email: 'dina.teacher@erp.local', phone: '01144444444', subject: 'لغة إنجليزية', salary: 13500, hireDate: daysAgo(600), status: 'active' }
  ];
  const teachers = [];
  for (const item of teacherData) teachers.push(await prisma.teacher.create({ data: item }));

  const class10 = await prisma.classRoom.create({ data: { name: 'الصف العاشر - أ', gradeLevel: 'Grade 10', capacity: 30, room: '101', teacherId: teachers[0].id } });
  const class11 = await prisma.classRoom.create({ data: { name: 'الصف الحادي عشر - أ', gradeLevel: 'Grade 11', capacity: 28, room: '102', teacherId: teachers[2].id } });
  const class12 = await prisma.classRoom.create({ data: { name: 'الصف الثاني عشر - علمي', gradeLevel: 'Grade 12', capacity: 25, room: '201', teacherId: teachers[1].id } });

  const studentData = [
    { name: 'زياد أحمد محمود', email: 'ziad.student@example.com', phone: '01211111111', classId: class11.id, parentName: 'أحمد محمود', parentPhone: '01077777777', gender: 'male', status: 'active', address: 'القاهرة' },
    { name: 'مريم خالد سامي', email: 'mariam.student@example.com', phone: '01222222222', classId: class11.id, parentName: 'خالد سامي', parentPhone: '01088888888', gender: 'female', status: 'active', address: 'الجيزة' },
    { name: 'عبد الرحمن وليد', email: 'abdelrahman.student@example.com', phone: '01233333333', classId: class12.id, parentName: 'وليد حسن', parentPhone: '01099999999', gender: 'male', status: 'active', address: 'القاهرة' },
    { name: 'سلمى طارق عمر', email: 'salma.student@example.com', phone: '01244444444', classId: class10.id, parentName: 'طارق عمر', parentPhone: '01177777777', gender: 'female', status: 'active', address: 'الإسكندرية' },
    { name: 'ياسين محمد علي', email: 'yassin.student@example.com', phone: '01255555555', classId: class10.id, parentName: 'محمد علي', parentPhone: '01188888888', gender: 'male', status: 'active', address: 'القاهرة' },
    { name: 'حبيبة سامح رضا', email: 'habiba.student@example.com', phone: '01266666666', classId: class12.id, parentName: 'سامح رضا', parentPhone: '01199999999', gender: 'female', status: 'active', address: 'المنصورة' }
  ];
  const students = [];
  for (const item of studentData) students.push(await prisma.student.create({ data: item }));

  const gradeRows = [];
  const subjects = [
    { subject: 'رياضيات', teacherId: teachers[0].id },
    { subject: 'فيزياء', teacherId: teachers[1].id },
    { subject: 'حاسب آلي', teacherId: teachers[2].id },
    { subject: 'لغة إنجليزية', teacherId: teachers[3].id }
  ];
  const scores = [92, 85, 97, 88, 78, 95];
  for (let index = 0; index < students.length; index += 1) {
    for (const subject of subjects) {
      gradeRows.push({
        studentId: students[index].id,
        teacherId: subject.teacherId,
        classId: students[index].classId,
        subject: subject.subject,
        score: Math.max(55, Math.min(100, scores[index] + ((index + subject.subject.length) % 7) - 3)),
        maxScore: 100,
        term: 'الفصل الدراسي الأول',
        date: daysAgo(7)
      });
    }
  }
  await prisma.grade.createMany({ data: gradeRows });

  await prisma.feePayment.createMany({
    data: [
      { studentId: students[0].id, amount: 15000, type: 'tuition', status: 'PAID', dueDate: daysAgo(20), paidAt: daysAgo(18), method: 'bank_transfer' },
      { studentId: students[1].id, amount: 15000, type: 'tuition', status: 'PAID', dueDate: daysAgo(20), paidAt: daysAgo(15), method: 'card' },
      { studentId: students[2].id, amount: 18000, type: 'tuition', status: 'PENDING', dueDate: daysAgo(-10), method: null },
      { studentId: students[3].id, amount: 12000, type: 'tuition', status: 'OVERDUE', dueDate: daysAgo(5), method: null },
      { studentId: students[4].id, amount: 12000, type: 'tuition', status: 'PARTIAL', dueDate: daysAgo(-5), paidAt: daysAgo(3), method: 'cash' },
      { studentId: students[5].id, amount: 18000, type: 'tuition', status: 'PAID', dueDate: daysAgo(20), paidAt: daysAgo(19), method: 'bank_transfer' },
      { studentId: students[0].id, amount: 2000, type: 'transport', status: 'PAID', dueDate: daysAgo(20), paidAt: daysAgo(18), method: 'cash' }
    ]
  });

  await prisma.expense.createMany({
    data: [
      { title: 'إيجار المقر الرئيسي', category: 'rent', amount: 45000, date: daysAgo(15), description: 'إيجار شهري', departmentId: accountingDept.id, status: 'approved' },
      { title: 'فواتير كهرباء ومياه', category: 'utilities', amount: 6800, date: daysAgo(10), description: 'مرافق الشهر الحالي', departmentId: accountingDept.id, status: 'approved' },
      { title: 'حملة إعلانية رقمية', category: 'marketing', amount: 12000, date: daysAgo(6), description: 'إعلانات منصات التواصل', departmentId: salesDept.id, status: 'approved' },
      { title: 'صيانة أجهزة المعمل', category: 'maintenance', amount: 4500, date: daysAgo(3), description: 'صيانة دورية لأجهزة معمل الحاسب', departmentId: itDept.id, status: 'approved' }
    ]
  });

  await prisma.revenue.createMany({
    data: [
      { title: 'رسوم دورات تدريبية', category: 'courses', amount: 28000, date: daysAgo(12), description: 'دورات برمجة للطلاب', status: 'received' },
      { title: 'تأجير قاعة تدريب', category: 'rental', amount: 9000, date: daysAgo(8), description: 'تأجير قاعة لمدة يومين', status: 'received' },
      { title: 'خدمات استشارية تقنية', category: 'services', amount: 35000, date: daysAgo(4), description: 'استشارات تطوير أنظمة لعميل خارجي', status: 'received' }
    ]
  });

  const sale1Items = [
    { productId: products[0].id, quantity: 2, unitPrice: products[0].price, total: 2 * products[0].price },
    { productId: products[1].id, quantity: 10, unitPrice: products[1].price, total: 10 * products[1].price }
  ];
  const sale1Subtotal = sale1Items.reduce((sum, item) => sum + item.total, 0);
  const sale1 = await prisma.saleInvoice.create({
    data: {
      invoiceNumber: 'INV-1001',
      customerId: customers[0].id,
      userId: admin.id,
      warehouseId: mainWarehouse.id,
      subtotal: sale1Subtotal,
      tax: 0,
      discount: 1000,
      total: sale1Subtotal - 1000,
      paid: sale1Subtotal - 1000,
      status: 'PAID',
      date: daysAgo(5),
      items: { create: sale1Items }
    }
  });

  const sale2Items = [
    { productId: products[5].id, quantity: 5, unitPrice: products[5].price, total: 5 * products[5].price },
    { productId: products[6].id, quantity: 2, unitPrice: products[6].price, total: 2 * products[6].price }
  ];
  const sale2Subtotal = sale2Items.reduce((sum, item) => sum + item.total, 0);
  const sale2 = await prisma.saleInvoice.create({
    data: {
      invoiceNumber: 'INV-1002',
      customerId: customers[1].id,
      userId: admin.id,
      warehouseId: mainWarehouse.id,
      subtotal: sale2Subtotal,
      tax: 0,
      discount: 0,
      total: sale2Subtotal,
      paid: sale2Subtotal - 12500,
      status: 'PARTIAL',
      date: daysAgo(2),
      items: { create: sale2Items }
    }
  });

  const purchaseItems = [
    { productId: products[0].id, quantity: 10, unitCost: products[0].cost, total: 10 * products[0].cost },
    { productId: products[3].id, quantity: 8, unitCost: products[3].cost, total: 8 * products[3].cost }
  ];
  const purchaseSubtotal = purchaseItems.reduce((sum, item) => sum + item.total, 0);
  const purchase1 = await prisma.purchaseInvoice.create({
    data: {
      invoiceNumber: 'PUR-1001',
      supplierId: suppliers[1].id,
      userId: admin.id,
      warehouseId: mainWarehouse.id,
      subtotal: purchaseSubtotal,
      tax: 0,
      discount: 0,
      total: purchaseSubtotal,
      paid: purchaseSubtotal - 26000,
      status: 'PARTIAL',
      date: daysAgo(9),
      items: { create: purchaseItems }
    }
  });

  await prisma.stockMovement.createMany({
    data: [
      { productId: products[0].id, warehouseId: mainWarehouse.id, type: 'OUT', quantity: 2, reason: 'Sale invoice', reference: sale1.invoiceNumber },
      { productId: products[1].id, warehouseId: mainWarehouse.id, type: 'OUT', quantity: 10, reason: 'Sale invoice', reference: sale1.invoiceNumber },
      { productId: products[5].id, warehouseId: mainWarehouse.id, type: 'OUT', quantity: 5, reason: 'Sale invoice', reference: sale2.invoiceNumber },
      { productId: products[6].id, warehouseId: mainWarehouse.id, type: 'OUT', quantity: 2, reason: 'Sale invoice', reference: sale2.invoiceNumber },
      { productId: products[0].id, warehouseId: mainWarehouse.id, type: 'IN', quantity: 10, reason: 'Purchase invoice', reference: purchase1.invoiceNumber },
      { productId: products[3].id, warehouseId: mainWarehouse.id, type: 'IN', quantity: 8, reason: 'Purchase invoice', reference: purchase1.invoiceNumber }
    ]
  });

  await prisma.activityLog.create({
    data: { userId: admin.id, action: 'seed', entity: 'System', details: 'Demo data seeded' }
  });
}

async function main() {
  const users = await seedUsers();
  await seedSettings();
  const existing = await prisma.category.count();
  if (existing > 0) {
    console.log('Demo data already exists, users and settings refreshed. Skipping demo data.');
    return;
  }
  await seedDemoData(users.ADMIN);
  console.log('Seed completed successfully.');
  console.log('Demo users: admin@erp.local/admin123, manager@erp.local/manager123, employee@erp.local/employee123');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
