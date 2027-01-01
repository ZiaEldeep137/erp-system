(function () {
  var COLLECTIONS = ["users", "categories", "warehouses", "products", "stockMovements", "customers", "sales", "suppliers", "purchases", "departments", "employees", "attendance", "payroll", "projects", "tasks", "classes", "students", "teachers", "grades", "fees", "expenses", "revenues", "activity"];
  var db = emptyDb();
  var session = null;
  var company = null;
  var companies = [];
  var permissions = {};
  var ROLE_LABELS = { superadmin: "مالك المنصة", admin: "مدير الشركة", manager: "مدير", hr: "موارد بشرية", accountant: "محاسب", sales: "مندوب مبيعات", warehouse: "أمين مخزن", teacher: "معلم", employee: "موظف" };
  function roleLabel(role) { return ROLE_LABELS[role] || role; }
  var booting = true;
  var state = { page: "dashboard", search: "", filter: "", sidebarOpen: false, profileOpen: false, authView: "login", resetToken: "" };
  var LANG_KEY = "erp_lang_v1";
  var lang = localStorage.getItem(LANG_KEY) === "en" ? "en" : "ar";
  var I18N = {
    "نظام إدارة الأعمال ERP": "Business Management ERP", "نظام إدارة الأعمال": "Business Management System",
    "جاري الاتصال بالسيرفر وتحميل البيانات...": "Connecting to the server and loading data...",
    "نظام متكامل لإدارة المبيعات والمخزون والموظفين والمدرسة والمحاسبة": "An integrated system for sales, inventory, employees, school and accounting",
    "البريد الإلكتروني": "Email", "كلمة المرور": "Password", "تسجيل الدخول": "Sign in",
    "حسابات تجريبية — اضغط للدخول مباشرة": "Demo accounts — click to sign in directly", "دخول": "Enter",
    "نسيت كلمة المرور؟": "Forgot password?", "استعادة كلمة المرور": "Reset password",
    "أدخل بريدك الإلكتروني وسنرسل لك رابط إعادة تعيين كلمة المرور إذا كان مسجلاً.": "Enter your email and we will send a password reset link if it is registered.",
    "إرسال رابط الاستعادة": "Send reset link", "العودة لتسجيل الدخول": "Back to sign in",
    "كلمة المرور الجديدة": "New password", "تأكيد كلمة المرور الجديدة": "Confirm new password",
    "تعيين كلمة المرور": "Set password", "تم تغيير كلمة المرور بنجاح، سجل الدخول الآن": "Password changed successfully, sign in now",
    "كلمتا المرور غير متطابقتين": "Passwords do not match", "كلمة المرور يجب أن تكون 6 أحرف على الأقل": "Password must be at least 6 characters",
    "إذا كان هذا البريد مسجلاً، تم إرسال رابط إعادة التعيين إليه.": "If this email is registered, a password reset link has been sent.",
    "رابط إعادة التعيين غير صالح أو منتهي": "Reset link is invalid or expired",
    "جاري تسجيل الدخول...": "Signing in...", "بيانات الدخول غير صحيحة، جرّب أحد الحسابات التجريبية بالأسفل": "Invalid credentials, try one of the demo accounts below",
    "أهلاً بك يا ": "Welcome, ", "تم تسجيل الخروج": "Signed out", "تسجيل الخروج": "Logout",
    "الرئيسية": "Home", "لوحة التحكم": "Dashboard", "المخزون والمبيعات": "Inventory & Sales",
    "المنتجات": "Products", "التصنيفات": "Categories", "المخازن": "Warehouses", "حركات المخزون": "Stock Movements",
    "العملاء": "Customers", "فواتير البيع": "Sales Invoices", "الموردون": "Suppliers", "فواتير الشراء": "Purchase Invoices",
    "الموارد البشرية": "Human Resources", "الموظفون": "Employees", "الأقسام": "Departments", "الحضور": "Attendance",
    "الحضور والانصراف": "Attendance", "الرواتب": "Payroll", "المهام": "Tasks", "المشاريع": "Projects",
    "التعليم": "Education", "الطلاب": "Students", "المعلمون": "Teachers", "الفصول": "Classes", "الدرجات": "Grades",
    "مدفوعات الرسوم": "Fee Payments", "المحاسبة": "Accounting", "المصروفات": "Expenses", "الإيرادات": "Revenues",
    "التقارير": "Reports", "النظام": "System", "المستخدمون": "Users", "الإعدادات": "Settings",
    "🔍 بحث سريع...": "🔍 Quick search...", "تبديل المظهر": "Toggle theme", "بحث سريع": "Quick search",
    "مدير النظام": "System Admin", "مدير": "Manager", "موظف": "Employee", "معلم": "Teacher",
    "ملفي الشخصي": "My Profile", "تعديل الحساب": "Edit Account", "تغيير كلمة المرور": "Change Password",
    "تواصل واتساب": "WhatsApp Contact", "واتساب": "WhatsApp",
    "إجمالي المبيعات": "Total Sales", "إجمالي المشتريات": "Total Purchases", "عدد المنتجات": "Products",
    "منتجات منخفضة المخزون": "Low Stock Products", "صافي الربح": "Net Profit",
    "📈 مبيعات آخر 7 أيام": "📈 Sales — Last 7 Days", "📊 المبيعات والمشتريات شهرياً": "📊 Monthly Sales & Purchases",
    "🧾 أحدث فواتير البيع": "🧾 Recent Sales Invoices", "الرقم": "Number", "العميل": "Customer", "التاريخ": "Date",
    "الإجمالي": "Total", "الحالة": "Status", "لا توجد فواتير بعد": "No invoices yet",
    "⚠️ تنبيهات انخفاض المخزون": "⚠️ Low Stock Alerts", "المتبقي ": "Remaining ", "المخزون بحالة جيدة": "Stock levels are healthy",
    "🕘 آخر الأنشطة": "🕘 Recent Activity", "مبيعات": "Sales", "مشتريات": "Purchases",
    "مدفوعة": "Paid", "معلقة": "Pending", "مدفوعة جزئياً": "Partially Paid", "غير مدفوعة": "Unpaid",
    "نشط": "Active", "في إجازة": "On Leave", "غير نشط": "Inactive", "حاضر": "Present", "غائب": "Absent",
    "متأخر": "Late", "قيد الانتظار": "To Do", "قيد التنفيذ": "In Progress", "مكتملة": "Done",
    "منتج": "Product", "تصنيف": "Category", "مخزن": "Warehouse", "حركة مخزون": "Stock Movement",
    "عميل": "Customer", "مورد": "Supplier", "قسم": "Department", "سجل حضور": "Attendance Record",
    "راتب": "Payroll Record", "مشروع": "Project", "مهمة": "Task", "طالب": "Student", "فصل": "Class",
    "درجة": "Grade", "دفعة رسوم": "Fee Payment", "مصروف": "Expense", "إيراد": "Revenue", "مستخدم": "User",
    "اسم المنتج": "Product Name", "كود SKU": "SKU Code", "التصنيف": "Category", "سعر البيع": "Selling Price",
    "سعر التكلفة": "Cost Price", "المخزون": "Stock", "المخزن": "Warehouse", "المنتج": "Product",
    "التكلفة": "Cost", "منخفض": "Low", "اسم التصنيف": "Category Name", "عدد المنتجات": "Product Count",
    "اسم المخزن": "Warehouse Name", "الموقع": "Location", "المسؤول": "Manager", "إجمالي القطع": "Total Units",
    "تسوية مخزون يدوية": "Manual Stock Adjustment", "كل الأنواع": "All Types", "بيع": "Sale", "شراء": "Purchase",
    "تسوية": "Adjustment", "النوع": "Type", "الكمية (+ إضافة / - خصم)": "Quantity (+ add / - deduct)",
    "ملاحظة": "Note", "الكمية": "Quantity", "المرجع": "Reference",
    "الاسم": "Name", "الشركة / الجهة": "Company / Organization", "الهاتف": "Phone", "المدينة": "City",
    "الشركة": "Company", "البريد": "Email", "الفواتير": "Invoices", "إجمالي المشتريات": "Total Purchases",
    "اسم المورد": "Supplier Name", "مسؤول التواصل": "Contact Person", "المورد": "Supplier",
    "كل الأقسام": "All Departments", "القسم": "Department", "المسمى الوظيفي": "Job Title",
    "الراتب الشهري": "Monthly Salary", "تاريخ التعيين": "Hire Date", "الموظف": "Employee", "المسمى": "Title",
    "الراتب": "Salary", "اسم القسم": "Department Name", "عدد الموظفين": "Employees", "إجمالي الرواتب": "Total Salaries",
    "كل الحالات": "All Statuses", "وقت الحضور": "Check In", "وقت الانصراف": "Check Out", "الانصراف": "Check Out",
    "الشهر": "Month", "الراتب الأساسي": "Base Salary", "المكافآت": "Bonuses", "الخصومات": "Deductions",
    "الأساسي": "Base", "الصافي": "Net", "اسم المشروع": "Project Name", "تاريخ البدء": "Start Date",
    "تاريخ الانتهاء": "End Date", "المشروع": "Project", "البدء": "Start", "الانتهاء": "End",
    "عنوان المهمة": "Task Title", "تاريخ الاستحقاق": "Due Date", "المهمة": "Task", "الاستحقاق": "Due Date",
    "كل الفصول": "All Classes", "اسم الطالب": "Student Name", "الفصل": "Class", "ولي الأمر": "Guardian",
    "هاتف ولي الأمر": "Guardian Phone", "إجمالي الرسوم": "Total Fees", "المدفوع": "Paid", "الطالب": "Student",
    "الرسوم": "Fees", "المتبقي": "Remaining", "حالة السداد": "Payment Status", "المادة": "Subject", "المعلم": "Teacher",
    "اسم الفصل": "Class Name", "الصف الدراسي": "Grade Level", "السعة": "Capacity", "الصف": "Grade Level",
    "الطلاب المسجلون": "Enrolled Students", "كل الفصول الدراسية": "All Terms", "الفصل الأول": "First Term",
    "الفصل الثاني": "Second Term", "الدرجة القصوى": "Max Score", "الفصل الدراسي": "Term", "النسبة": "Percentage",
    "الدرجة لا يمكن أن تتجاوز الدرجة القصوى": "Score cannot exceed the maximum score",
    "المبلغ": "Amount", "طريقة الدفع": "Payment Method", "نقدي": "Cash", "تحويل بنكي": "Bank Transfer", "بطاقة": "Card",
    "البيان": "Description", "المصدر": "Source", "كلمة المرور (اتركها فارغة عند التعديل للإبقاء عليها)": "Password (leave blank when editing to keep it)",
    "الدور": "Role", "المستخدم": "User", "هذا البريد مسجل بالفعل": "This email is already registered",
    "كلمة المرور مطلوبة للمستخدم الجديد": "Password is required for a new user",
    "إجمالي الدخل (مبيعات + إيرادات + رسوم)": "Total Income (Sales + Revenues + Fees)",
    "إجمالي المصروفات (مشتريات + مصروفات)": "Total Outgo (Purchases + Expenses)",
    "إجمالي صافي الرواتب المعروضة": "Total Net Payroll Shown", "المحصّل": "Collected",
    "🔍 ابحث في ": "🔍 Search in ", "إضافة ": "Add ", "تعديل ": "Edit ",
    "لا توجد بيانات مطابقة — أضف أول ": "No matching data — add the first ",
    "إجراءات": "Actions", "✏️ تعديل": "✏️ Edit", "🗑️ حذف": "🗑️ Delete", "عدد السجلات: ": "Records: ",
    "— بدون —": "— None —", "اختر...": "Choose...", "💾 حفظ": "💾 Save", "إلغاء": "Cancel",
    "الحقل «": "Field “", "» مطلوب": "” is required", "» يجب أن يكون رقماً": "” must be a number",
    "» لا يمكن أن يكون أقل من ": "” cannot be less than ", "البريد الإلكتروني غير صحيح": "Invalid email address",
    "تم حفظ ": "Saved ", " بنجاح ✅": " successfully ✅", "تأكيد الحذف": "Confirm Delete",
    "هل أنت متأكد من حذف هذا الـ": "Are you sure you want to delete this ",
    "؟ لا يمكن التراجع عن هذا الإجراء.": "? This action cannot be undone.",
    "🗑️ نعم، احذف": "🗑️ Yes, delete", "لا يمكنك حذف حسابك الحالي": "You cannot delete your current account",
    "تم الحذف بنجاح": "Deleted successfully",
    "إجمالي الفواتير المعروضة": "Total Invoices Shown", "المعلق": "Pending",
    "🔍 ابحث برقم الفاتورة أو ": "🔍 Search by invoice number or ", "فاتورة بيع جديدة": "New Sales Invoice",
    "فاتورة شراء جديدة": "New Purchase Invoice", "لا توجد فواتير مطابقة": "No matching invoices",
    "الأصناف": "Items", "👁️ عرض": "👁️ View", "اختر منتجاً...": "Choose a product...",
    " (مخزون: ": " (stock: ", "سعر الشراء": "Purchase Price", "إنشاء ": "Create ",
    "فاتورة بيع": "Sales Invoice", "فاتورة شراء": "Purchase Invoice", "الأصناف": "Items",
    "➕ إضافة صنف": "➕ Add Item", "الخصم": "Discount", "الضريبة %": "Tax %",
    "💾 حفظ الفاتورة": "💾 Save Invoice", "المجموع الفرعي": "Subtotal", "الضريبة (": "Tax (",
    "اختر العميل": "Choose the customer", "اختر المورد": "Choose the supplier", "اختر التاريخ": "Choose the date",
    "كل صنف يحتاج منتجاً وكمية أكبر من صفر": "Every item needs a product and a quantity above zero",
    "أضف صنفاً واحداً على الأقل": "Add at least one item", "يجب وجود صنف واحد على الأقل": "At least one item is required",
    "تم حفظ الفاتورة ": "Saved invoice ", " وتحديث المخزون ✅": " and updated stock ✅",
    " رقم ": " No. ", "التاريخ: ": "Date: ", "الحالة: ": "Status: ", "السعر": "Price",
    "🖨️ طباعة الفاتورة": "🖨️ Print Invoice", "إغلاق": "Close",
    "تم تصدير ": "Exported ", "⬇️ تصدير CSV": "⬇️ Export CSV", "لا توجد بيانات في الفترة المحددة": "No data in the selected period",
    "📑 فلترة التقارير بالفترة": "📑 Filter Reports by Period", "من تاريخ": "From", "إلى تاريخ": "To",
    "تطبيق الفلتر": "Apply Filter", "عرض الكل": "Show All", "🖨️ طباعة التقرير": "🖨️ Print Report",
    "الفترة: ": "Period: ", "البداية": "the beginning", "اليوم": "today",
    "يتم عرض كل البيانات بدون فلترة تاريخ": "Showing all data without a date filter",
    "📑 تقرير ": "📑 Report — ", "💰 ملخص الأرباح": "💰 Profit Summary",
    "إيرادات ورسوم مدرسية": "Revenues & School Fees", "صافي الربح (هامش ": "Net Profit (margin ",
    "🧾 تقرير المبيعات": "🧾 Sales Report", "عدد الفواتير: ": "Invoices: ",
    " • المدفوع: ": " • Paid: ", " • المعلق: ": " • Pending: ",
    "🏆 أفضل المنتجات مبيعاً": "🏆 Top Selling Products", "الكمية المباعة": "Quantity Sold", "الإيراد": "Revenue",
    "🛒 تقرير المشتريات": "🛒 Purchases Report", "📦 تقرير المخزون والمنخفض": "📦 Inventory & Low Stock Report",
    "قيمة المخزون بسعر التكلفة: ": "Inventory value at cost: ", "منتجات منخفضة (5 أو أقل): ": "Low products (5 or less): ",
    "قيمة المخزون": "Inventory Value", "منخفض — يحتاج طلب": "Low — reorder", "متوفر": "In Stock",
    "🕐 ملخص الحضور والرواتب": "🕐 Attendance & Payroll Summary", "حضور": "Present", "تأخير": "Late", "غياب": "Absent",
    "إجمالي صافي الرواتب": "Total Net Payroll", "إجمالي صافي الرواتب": "Total Net Payroll",
    "🎓 ملخص رسوم ودرجات المدرسة": "🎓 School Fees & Grades Summary", "نسبة التحصيل": "Collection Rate",
    "متوسط الدرجات حسب المادة": "Average Grades by Subject", "المتوسط": "Average", "أوائل الطلاب": "Top Students",
    "📉 المصروفات حسب التصنيف": "📉 Expenses by Category", "📈 الإيرادات حسب المصدر": "📈 Revenues by Source",
    "🗂️ إجماليات الوحدات وتصدير البيانات": "🗂️ Module Totals & Data Export",
    "⬇️ منتجات CSV": "⬇️ Products CSV", "⬇️ عملاء CSV": "⬇️ Customers CSV", "⬇️ فواتير بيع CSV": "⬇️ Sales Invoices CSV",
    "⬇️ موظفون CSV": "⬇️ Employees CSV", "⬇️ طلاب CSV": "⬇️ Students CSV",
    "تاريخ البداية يجب أن يكون قبل تاريخ النهاية": "Start date must be before end date",
    "تم تطبيق فلتر الفترة": "Period filter applied",
    "البند": "Item", "القيمة": "Value", "إيرادات": "Revenues", "رسوم مدرسية محصلة": "Collected School Fees",
    "الوحدة": "Module", "العدد": "Count", "النوع": "Type", "الاسم/الشهر": "Name/Month", "الحالة/الصافي": "Status/Net",
    "⚙️ إعدادات الشركة": "⚙️ Company Settings", "اسم الشركة": "Company Name", "العملة": "Currency",
    "نسبة الضريبة الافتراضية %": "Default Tax Rate %", "المظهر": "Theme", "داكن 🌙": "Dark 🌙", "فاتح ☀️": "Light ☀️",
    "💾 حفظ الإعدادات": "💾 Save Settings", "🗄️ البيانات والنسخ الاحتياطي": "🗄️ Data & Backup",
    "تصدير نسخة احتياطية JSON": "Export JSON Backup", "كل بيانات النظام في ملف واحد": "All system data in one file",
    "⬇️ تصدير": "⬇️ Export", "استيراد نسخة احتياطية": "Import Backup",
    "استبدال البيانات الحالية بملف JSON": "Replace current data with a JSON file", "⬆️ استيراد": "⬆️ Import",
    "إعادة تعيين البيانات التجريبية": "Reset Demo Data", "حذف كل التعديلات والعودة للبيانات الافتراضية": "Delete all changes and restore default data",
    "🔄 إعادة تعيين": "🔄 Reset", "تم حفظ الإعدادات ✅": "Settings saved ✅",
    "تم تصدير النسخة الاحتياطية": "Backup exported", "ملف غير صالح — تأكد أنه نسخة احتياطية من النظام": "Invalid file — make sure it is a system backup",
    "تم استيراد البيانات بنجاح ✅": "Data imported successfully ✅", "إعادة تعيين البيانات": "Reset Data",
    "سيتم حذف كل البيانات الحالية والعودة للبيانات التجريبية الافتراضية. هل أنت متأكد؟": "All current data will be deleted and demo data restored. Are you sure?",
    "🔄 نعم، إعادة تعيين": "🔄 Yes, reset", "تمت إعادة تعيين البيانات التجريبية": "Demo data has been reset",
    "رقم واتساب الشركة": "Company WhatsApp Number", "رقم الهاتف (واتساب)": "Phone (WhatsApp)",
    "المسمى الوظيفي": "Job Title", "القسم": "Department", "الصورة الشخصية": "Profile Photo",
    "اختيار صورة": "Choose Photo", "إزالة الصورة": "Remove Photo", "حفظ الحساب": "Save Account",
    "تم حفظ الحساب بنجاح ✅": "Account saved successfully ✅",
    "كلمة المرور الحالية": "Current Password", "تأكيد كلمة المرور": "Confirm Password",
    "تم تغيير كلمة المرور بنجاح ✅": "Password changed successfully ✅",
    "كلمة المرور الحالية غير صحيحة": "Current password is incorrect",
    "الصورة كبيرة جداً، اختر صورة أصغر": "Image is too large, choose a smaller image",
    "مرحباً": "Hello", "أريد الاستفسار عن": "I would like to ask about",
    "النظام": "System", "تسجيل دخول: ": "Login: ", "المبيعات": "Sales", "المشتريات": "Purchases", "الدرجة": "Score", "كل التصنيفات": "All Categories", "كل ": "All ", "تمت إضافة ": "Added ", "تم تعديل ": "Edited ",
    "تم حذف ": "Deleted ", "تم إنشاء ": "Created ", " بقيمة ": " worth ",
    "مالك المنصة": "Platform Owner", "مدير الشركة": "Company Admin", "موارد بشرية": "HR",
    "محاسب": "Accountant", "مندوب مبيعات": "Sales Rep", "أمين مخزن": "Warehouse Keeper",
    "المنصة": "Platform", "الشركات": "Companies", "إدارة الشركات": "Company Management",
    "إضافة شركة": "Add Company", "تعديل شركة": "Edit Company", "اسم الشركة": "Company Name",
    "رابط الشركة (slug)": "Company Slug", "النشاط": "Activity", "تجارة": "Trade", "خدمات": "Services",
    "مدرسة": "School", "كل الأنشطة": "All Activities", "الباقة": "Plan", "مجانية": "Free",
    "أساسية": "Basic", "احترافية": "Pro", "مؤسسات": "Enterprise", "حد المقاعد": "Seat Limit",
    "حالة الاشتراك": "Subscription Status", "تجريبي": "Trial", "موقوف": "Suspended", "منتهي": "Expired",
    "انتهاء الاشتراك": "Subscription Ends", "اللون الأساسي": "Primary Color", "شعار الشركة": "Company Logo",
    "اختيار شعار": "Choose Logo", "إزالة الشعار": "Remove Logo", "العنوان": "Address",
    "بريد الشركة": "Company Email", "هاتف الشركة": "Company Phone", "الموديولات المفعلة": "Enabled Modules",
    "اسم مدير الشركة": "Company Admin Name", "بريد مدير الشركة": "Company Admin Email",
    "كلمة مرور مدير الشركة": "Company Admin Password", "إيقاف": "Suspend", "تفعيل": "Activate",
    "إجمالي الشركات": "Total Companies", "شركات نشطة": "Active Companies", "شركات تجريبية": "Trial Companies",
    "شركات موقوفة": "Suspended Companies", "إجمالي المستخدمين": "Total Users", "المقاعد": "Seats",
    "المستخدمون / المقاعد": "Users / Seats", "حذف الشركة": "Delete Company",
    "سيتم حذف الشركة وكل بياناتها ومستخدميها نهائياً. هل أنت متأكد؟": "The company and all its data and users will be permanently deleted. Are you sure?",
    "تم حفظ الشركة بنجاح ✅": "Company saved successfully ✅", "تم حذف الشركة بنجاح": "Company deleted successfully",
    "تم إيقاف الشركة": "Company suspended", "تم تفعيل الشركة": "Company activated",
    "شركة تجارة — النور": "Trade Company — Alnoor", "شركة خدمات — الأفق": "Services Company — Ofoq",
    "مدرسة — النور الدولية": "School — Alnoor International", "منصة ERP — مالك النظام": "ERP Platform — System Owner",
    "منصة ERP لإدارة الشركات": "ERP Platform for Company Management",
    "نظام ERP متعدد الشركات: كل شركة ببياناتها وصلاحياتها وبراندها": "Multi-company ERP: every company has its own data, permissions and branding",
    "بيانات الشركة والبراند": "Company Data & Branding", "النشاط والباقة والاشتراك يديرها مالك المنصة": "Activity, plan and subscription are managed by the platform owner",
    "تم إيقاف اشتراك شركتك مؤقتاً، تواصل مع إدارة المنصة": "Your company subscription is suspended, contact the platform admin",
    "انتهى اشتراك شركتك، تواصل مع إدارة المنصة للتجديد": "Your company subscription has expired, contact the platform admin to renew"
  };
  var I18N_KEYS = Object.keys(I18N).sort(function (a, b) { return b.length - a.length; });
  function t(text) {
    var out = String(text === undefined || text === null ? "" : text);
    if (lang !== "en") return out;
    I18N_KEYS.forEach(function (key) { out = out.split(key).join(I18N[key]); });
    return out;
  }
  var escStore = [];
  function trHtml(html) {
    var out = t(html);
    escStore.forEach(function (value, i) {
      out = out.split("\uE000" + i + "\uE001").join(value);
    });
    escStore = [];
    return out;
  }
  function applyLang() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "en" ? "ltr" : "rtl";
    document.title = t("نظام إدارة الأعمال ERP");
  }
  function setLang(next) {
    lang = next === "en" ? "en" : "ar";
    localStorage.setItem(LANG_KEY, lang);
    applyLang();
    render();
  }
  function langBtnHtml() {
    return '<button class="btn btn-sm lang-btn" data-lang-btn type="button" title="Language / اللغة">🌐 ' +
      (lang === "en" ? "العربية" : "English") + "</button>";
  }
  function bindLangButtons(root) {
    (root || document).querySelectorAll("[data-lang-btn]").forEach(function (b) {
      b.addEventListener("click", function () { setLang(lang === "en" ? "ar" : "en"); });
    });
  }
  function locale() { return lang === "en" ? "en-US" : "ar-EG"; }
  function avatarHtml(u, cls) {
    if (u && u.avatar) return '<div class="avatar ' + (cls || "") + '"><img src="' + u.avatar + '" alt=""></div>';
    return '<div class="avatar ' + (cls || "") + '">' + esc(u && u.name ? u.name.charAt(0) : "?") + "</div>";
  }
  function waNumber(phone) { return String(phone || "").replace(/[^0-9]/g, ""); }
  function waLink(phone, name) {
    var msg = lang === "en"
      ? "Hello" + (name ? " " + name : "") + ", I would like to ask about your account."
      : "مرحباً" + (name ? " " + name : "") + "، أريد الاستفسار عن حسابكم.";
    return "https://wa.me/" + waNumber(phone) + "?text=" + encodeURIComponent(msg);
  }
  function waBtnHtml(phone, name) {
    if (!waNumber(phone)) return "";
    return '<a class="btn btn-sm btn-wa" target="_blank" rel="noopener" href="' + waLink(phone, name) + '">💬 ' + t("واتساب") + "</a>";
  }

  function emptyDb() {
    var data = { settings: { companyName: "منصة ERP لإدارة الشركات", currency: "EGP", taxRate: 14, theme: "dark", whatsapp: "", logo: "", primaryColor: "#14b8a6" } };
    COLLECTIONS.forEach(function (c) { data[c] = []; });
    return data;
  }
  function applyBootstrap(data) {
    var theme = db.settings.theme;
    db = emptyDb();
    COLLECTIONS.forEach(function (c) { if (Array.isArray(data[c])) db[c] = data[c]; });
    if (data.settings) db.settings = data.settings;
    if (theme && session && session.user && session.user.role !== "admin") db.settings.theme = theme;
    company = data.company || null;
    companies = Array.isArray(data.companies) ? data.companies : (company ? [company] : []);
    permissions = data.permissions || {};
    if (data.user && session) session.user = data.user;
    applyBrand();
  }
  function applyBrand() {
    var color = (company && company.primaryColor) || db.settings.primaryColor || "#14b8a6";
    document.documentElement.style.setProperty("--brand", color);
  }
  function reloadDb() {
    return window.ERP_API.bootstrap().then(function (data) { applyBootstrap(data); return data; });
  }
  function currentUser() {
    if (!session || !session.user) return null;
    return db.users.find(function (u) { return u.id === session.user.id; }) || session.user;
  }
  function uid(p) { return p + "-" + Date.now().toString(36) + Math.floor(Math.random() * 99999); }
  function esc(s) {
    var safe = String(s === undefined || s === null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
    escStore.push(safe);
    return "\uE000" + (escStore.length - 1) + "\uE001";
  }
  function money(n) {
    return Number(n || 0).toLocaleString(locale(), { maximumFractionDigits: 2 }) + " " + (db.settings.currency || "EGP");
  }
  function num(n) { return Number(n || 0).toLocaleString(locale(), { maximumFractionDigits: 2 }); }
  function today() { return new Date().toISOString().slice(0, 10); }
  function nameOf(coll, idVal, key) {
    var row = (db[coll] || []).find(function (r) { return r.id === idVal; });
    return row ? row[key || "name"] : "—";
  }
  function sum(rows, fn) { return rows.reduce(function (a, r) { return a + fn(r); }, 0); }
  function toast(msg, isError) {
    var root = document.getElementById("toast-root");
    var el = document.createElement("div");
    el.className = "toast" + (isError ? " error" : "");
    el.textContent = t(msg);
    root.appendChild(el);
    setTimeout(function () { el.remove(); }, 3400);
  }
  function logActivity(text) {
    var u = currentUser();
    var row = { id: uid("act"), text: text, date: today(), user: u ? u.name : "النظام" };
    db.activity.unshift(row);
    return window.ERP_API.create("activity", row).catch(function () { return null; });
  }
  function badge(text, cls) { return '<span class="badge ' + cls + '">' + esc(text) + "</span>"; }
  function statusBadge(v) {
    var map = {
      paid: ["مدفوعة", "b-ok"], pending: ["معلقة", "b-warn"], partial: ["مدفوعة جزئياً", "b-warn"],
      unpaid: ["غير مدفوعة", "b-danger"], active: ["نشط", "b-ok"], onleave: ["في إجازة", "b-warn"],
      inactive: ["غير نشط", "b-muted"], present: ["حاضر", "b-ok"], absent: ["غائب", "b-danger"],
      late: ["متأخر", "b-warn"], todo: ["قيد الانتظار", "b-muted"], doing: ["قيد التنفيذ", "b-info"],
      done: ["مكتملة", "b-ok"], admin: ["مدير الشركة", "b-violet"], manager: ["مدير", "b-info"],
      employee: ["موظف", "b-muted"], teacher: ["معلم", "b-info"], superadmin: ["مالك المنصة", "b-violet"],
      hr: ["موارد بشرية", "b-info"], accountant: ["محاسب", "b-ok"], sales: ["مندوب مبيعات", "b-warn"],
      warehouse: ["أمين مخزن", "b-muted"], trial: ["تجريبي", "b-warn"], suspended: ["موقوف", "b-danger"],
      expired: ["منتهي", "b-danger"], trade: ["تجارة", "b-info"], services: ["خدمات", "b-violet"],
      school: ["مدرسة", "b-warn"], all: ["كل الأنشطة", "b-ok"], free: ["مجانية", "b-muted"],
      basic: ["أساسية", "b-info"], pro: ["احترافية", "b-violet"], enterprise: ["مؤسسات", "b-ok"]
    };
    var m = map[v] || [v, "b-muted"];
    return badge(m[0], m[1]);
  }
  function canAction(page, action) {
    var u = currentUser();
    if (!u) return false;
    var actions = permissions[page] || [];
    if (actions.indexOf(action || "view") < 0) return false;
    if (u.role === "superadmin") return page === "platform" || page === "dashboard";
    if (page === "dashboard" || page === "activity") return true;
    var enabled = (company && company.enabledModules) || [];
    return enabled.indexOf(page) >= 0;
  }
  function canAccess(page) { return canAction(page, "view"); }
  function canDelete(page) { return canAction(page, "delete"); }
  var NAV = [
    ["الرئيسية", [["dashboard", "🏠", "لوحة التحكم"]]],
    ["المخزون والمبيعات", [
      ["products", "📦", "المنتجات"], ["categories", "🏷️", "التصنيفات"], ["warehouses", "🏭", "المخازن"],
      ["stockMovements", "🔄", "حركات المخزون"], ["customers", "👥", "العملاء"], ["sales", "🧾", "فواتير البيع"],
      ["suppliers", "🚚", "الموردون"], ["purchases", "🛒", "فواتير الشراء"]
    ]],
    ["الموارد البشرية", [
      ["employees", "🧑‍💼", "الموظفون"], ["departments", "🏢", "الأقسام"], ["attendance", "🕐", "الحضور"],
      ["payroll", "💵", "الرواتب"], ["tasks", "✅", "المهام"], ["projects", "🗂️", "المشاريع"]
    ]],
    ["التعليم", [
      ["students", "🎓", "الطلاب"], ["teachers", "👩‍🏫", "المعلمون"], ["classes", "🏫", "الفصول"],
      ["grades", "📊", "الدرجات"], ["fees", "💳", "مدفوعات الرسوم"]
    ]],
    ["المحاسبة", [
      ["expenses", "📉", "المصروفات"], ["revenues", "📈", "الإيرادات"], ["reports", "📑", "التقارير"]
    ]],
    ["المنصة", [["platform", "🏢", "الشركات"]]],
    ["النظام", [["users", "🔐", "المستخدمون"], ["settings", "⚙️", "الإعدادات"]]]
  ];
  function pageTitle(page) {
    for (var i = 0; i < NAV.length; i++) {
      for (var j = 0; j < NAV[i][1].length; j++) {
        if (NAV[i][1][j][0] === page) return NAV[i][1][j][2];
      }
    }
    return "لوحة التحكم";
  }
  function opts(coll, key) { return { source: coll, labelKey: key || "name" }; }
  var MODULES = {
    products: {
      title: "المنتجات", singular: "منتج", filter: { field: "categoryId", label: "كل التصنيفات", source: "categories" },
      fields: [
        { k: "name", label: "اسم المنتج", required: true }, { k: "sku", label: "كود SKU", required: true },
        { k: "categoryId", label: "التصنيف", type: "select", options: opts("categories"), required: true },
        { k: "price", label: "سعر البيع", type: "number", required: true, min: 0 },
        { k: "cost", label: "سعر التكلفة", type: "number", required: true, min: 0 },
        { k: "stock", label: "المخزون", type: "number", required: true, min: 0 },
        { k: "warehouseId", label: "المخزن", type: "select", options: opts("warehouses"), required: true }
      ],
      columns: [
        ["المنتج", function (r) { return "<b>" + esc(r.name) + "</b>"; }],
        ["SKU", function (r) { return esc(r.sku); }],
        ["التصنيف", function (r) { return esc(nameOf("categories", r.categoryId)); }],
        ["سعر البيع", function (r) { return money(r.price); }],
        ["التكلفة", function (r) { return money(r.cost); }],
        ["المخزون", function (r) { return r.stock <= 5 ? badge(r.stock + " منخفض", "b-danger") : badge(r.stock, "b-ok"); }],
        ["المخزن", function (r) { return esc(nameOf("warehouses", r.warehouseId)); }]
      ]
    },
    categories: {
      title: "التصنيفات", singular: "تصنيف",
      fields: [{ k: "name", label: "اسم التصنيف", required: true }],
      columns: [
        ["التصنيف", function (r) { return "<b>" + esc(r.name) + "</b>"; }],
        ["عدد المنتجات", function (r) { return db.products.filter(function (p) { return p.categoryId === r.id; }).length; }]
      ]
    },
    warehouses: {
      title: "المخازن", singular: "مخزن",
      fields: [
        { k: "name", label: "اسم المخزن", required: true }, { k: "location", label: "الموقع", required: true },
        { k: "manager", label: "المسؤول", required: true }
      ],
      columns: [
        ["المخزن", function (r) { return "<b>" + esc(r.name) + "</b>"; }],
        ["الموقع", function (r) { return esc(r.location); }],
        ["المسؤول", function (r) { return esc(r.manager); }],
        ["المنتجات", function (r) { return db.products.filter(function (p) { return p.warehouseId === r.id; }).length; }],
        ["إجمالي القطع", function (r) { return num(sum(db.products.filter(function (p) { return p.warehouseId === r.id; }), function (p) { return p.stock; })); }]
      ]
    },
    stockMovements: {
      title: "حركات المخزون", singular: "حركة مخزون", addLabel: "تسوية مخزون يدوية",
      filter: { field: "type", label: "كل الأنواع", options: [["بيع", "بيع"], ["شراء", "شراء"], ["تسوية", "تسوية"]] },
      fields: [
        { k: "productId", label: "المنتج", type: "select", options: opts("products"), required: true },
        { k: "type", label: "النوع", type: "select", options: [["تسوية", "تسوية"], ["بيع", "بيع"], ["شراء", "شراء"]], required: true },
        { k: "qty", label: "الكمية (+ إضافة / - خصم)", type: "number", required: true },
        { k: "date", label: "التاريخ", type: "date", required: true },
        { k: "note", label: "ملاحظة", required: true }
      ],
      columns: [
        ["التاريخ", function (r) { return esc(r.date); }],
        ["المنتج", function (r) { return esc(nameOf("products", r.productId)); }],
        ["النوع", function (r) { return badge(r.type, r.type === "بيع" ? "b-warn" : r.type === "شراء" ? "b-ok" : "b-info"); }],
        ["الكمية", function (r) { return (r.qty > 0 ? "+" : "") + r.qty; }],
        ["المرجع", function (r) { return esc(r.ref || "—"); }],
        ["ملاحظة", function (r) { return esc(r.note || ""); }]
      ]
    },
    customers: {
      title: "العملاء", singular: "عميل",
      fields: [
        { k: "name", label: "الاسم", required: true }, { k: "company", label: "الشركة / الجهة" },
        { k: "phone", label: "الهاتف", required: true }, { k: "email", label: "البريد الإلكتروني", type: "email" },
        { k: "city", label: "المدينة" }
      ],
      columns: [
        ["العميل", function (r) { return "<b>" + esc(r.name) + "</b>"; }],
        ["الشركة", function (r) { return esc(r.company || "—"); }],
        ["الهاتف", function (r) { return esc(r.phone); }],
        ["البريد", function (r) { return esc(r.email || "—"); }],
        ["المدينة", function (r) { return esc(r.city || "—"); }],
        ["الفواتير", function (r) { return db.sales.filter(function (s) { return s.customerId === r.id; }).length; }],
        ["إجمالي المشتريات", function (r) { return money(sum(db.sales.filter(function (s) { return s.customerId === r.id; }), function (s) { return s.total; })); }]
      ]
    },
    suppliers: {
      title: "الموردون", singular: "مورد",
      fields: [
        { k: "name", label: "اسم المورد", required: true }, { k: "contact", label: "مسؤول التواصل" },
        { k: "phone", label: "الهاتف", required: true }, { k: "email", label: "البريد الإلكتروني", type: "email" },
        { k: "city", label: "المدينة" }
      ],
      columns: [
        ["المورد", function (r) { return "<b>" + esc(r.name) + "</b>"; }],
        ["مسؤول التواصل", function (r) { return esc(r.contact || "—"); }],
        ["الهاتف", function (r) { return esc(r.phone); }],
        ["البريد", function (r) { return esc(r.email || "—"); }],
        ["المدينة", function (r) { return esc(r.city || "—"); }],
        ["إجمالي المشتريات", function (r) { return money(sum(db.purchases.filter(function (s) { return s.supplierId === r.id; }), function (s) { return s.total; })); }]
      ]
    },
    employees: {
      title: "الموظفون", singular: "موظف",
      filter: { field: "departmentId", label: "كل الأقسام", source: "departments" },
      fields: [
        { k: "name", label: "الاسم", required: true },
        { k: "departmentId", label: "القسم", type: "select", options: opts("departments"), required: true },
        { k: "position", label: "المسمى الوظيفي", required: true },
        { k: "salary", label: "الراتب الشهري", type: "number", required: true, min: 0 },
        { k: "hireDate", label: "تاريخ التعيين", type: "date", required: true },
        { k: "status", label: "الحالة", type: "select", options: [["active", "نشط"], ["onleave", "في إجازة"], ["inactive", "غير نشط"]], required: true },
        { k: "phone", label: "الهاتف", required: true }, { k: "email", label: "البريد الإلكتروني", type: "email" }
      ],
      columns: [
        ["الموظف", function (r) { return "<b>" + esc(r.name) + "</b>"; }],
        ["القسم", function (r) { return esc(nameOf("departments", r.departmentId)); }],
        ["المسمى", function (r) { return esc(r.position); }],
        ["الراتب", function (r) { return money(r.salary); }],
        ["تاريخ التعيين", function (r) { return esc(r.hireDate); }],
        ["الهاتف", function (r) { return esc(r.phone); }],
        ["الحالة", function (r) { return statusBadge(r.status); }]
      ]
    },
    departments: {
      title: "الأقسام", singular: "قسم",
      fields: [{ k: "name", label: "اسم القسم", required: true }],
      columns: [
        ["القسم", function (r) { return "<b>" + esc(r.name) + "</b>"; }],
        ["عدد الموظفين", function (r) { return db.employees.filter(function (e) { return e.departmentId === r.id; }).length; }],
        ["إجمالي الرواتب", function (r) { return money(sum(db.employees.filter(function (e) { return e.departmentId === r.id; }), function (e) { return e.salary; })); }]
      ]
    },
    attendance: {
      title: "الحضور والانصراف", singular: "سجل حضور",
      filter: { field: "status", label: "كل الحالات", options: [["present", "حاضر"], ["absent", "غائب"], ["late", "متأخر"]] },
      fields: [
        { k: "employeeId", label: "الموظف", type: "select", options: opts("employees"), required: true },
        { k: "date", label: "التاريخ", type: "date", required: true },
        { k: "checkIn", label: "وقت الحضور", type: "time" },
        { k: "checkOut", label: "وقت الانصراف", type: "time" },
        { k: "status", label: "الحالة", type: "select", options: [["present", "حاضر"], ["absent", "غائب"], ["late", "متأخر"]], required: true }
      ],
      columns: [
        ["الموظف", function (r) { return "<b>" + esc(nameOf("employees", r.employeeId)) + "</b>"; }],
        ["التاريخ", function (r) { return esc(r.date); }],
        ["الحضور", function (r) { return esc(r.checkIn || "—"); }],
        ["الانصراف", function (r) { return esc(r.checkOut || "—"); }],
        ["الحالة", function (r) { return statusBadge(r.status); }]
      ]
    },
    payroll: {
      title: "الرواتب", singular: "راتب",
      fields: [
        { k: "employeeId", label: "الموظف", type: "select", options: opts("employees"), required: true },
        { k: "month", label: "الشهر", type: "month", required: true },
        { k: "base", label: "الراتب الأساسي", type: "number", min: 0 },
        { k: "bonus", label: "المكافآت", type: "number", min: 0 },
        { k: "deductions", label: "الخصومات", type: "number", min: 0 }
      ],
      compute: function (row) {
        if (!row.base) {
          var emp = db.employees.find(function (e) { return e.id === row.employeeId; });
          row.base = emp ? emp.salary : 0;
        }
        row.bonus = row.bonus || 0; row.deductions = row.deductions || 0;
        row.net = row.base + row.bonus - row.deductions;
      },
      columns: [
        ["الموظف", function (r) { return "<b>" + esc(nameOf("employees", r.employeeId)) + "</b>"; }],
        ["الشهر", function (r) { return esc(r.month); }],
        ["الأساسي", function (r) { return money(r.base); }],
        ["المكافآت", function (r) { return money(r.bonus); }],
        ["الخصومات", function (r) { return money(r.deductions); }],
        ["الصافي", function (r) { return "<b>" + money(r.net) + "</b>"; }]
      ]
    },
    projects: {
      title: "المشاريع", singular: "مشروع",
      filter: { field: "status", label: "كل الحالات", options: [["todo", "قيد الانتظار"], ["doing", "قيد التنفيذ"], ["done", "مكتملة"]] },
      fields: [
        { k: "name", label: "اسم المشروع", required: true }, { k: "client", label: "العميل" },
        { k: "status", label: "الحالة", type: "select", options: [["todo", "قيد الانتظار"], ["doing", "قيد التنفيذ"], ["done", "مكتملة"]], required: true },
        { k: "startDate", label: "تاريخ البدء", type: "date" }, { k: "endDate", label: "تاريخ الانتهاء", type: "date" }
      ],
      columns: [
        ["المشروع", function (r) { return "<b>" + esc(r.name) + "</b>"; }],
        ["العميل", function (r) { return esc(r.client || "—"); }],
        ["البدء", function (r) { return esc(r.startDate || "—"); }],
        ["الانتهاء", function (r) { return esc(r.endDate || "—"); }],
        ["المهام", function (r) { return db.tasks.filter(function (t) { return t.projectId === r.id; }).length; }],
        ["الحالة", function (r) { return statusBadge(r.status); }]
      ]
    },
    tasks: {
      title: "المهام", singular: "مهمة",
      filter: { field: "status", label: "كل الحالات", options: [["todo", "قيد الانتظار"], ["doing", "قيد التنفيذ"], ["done", "مكتملة"]] },
      fields: [
        { k: "title", label: "عنوان المهمة", required: true },
        { k: "assigneeId", label: "المسؤول", type: "select", options: opts("employees"), required: true },
        { k: "projectId", label: "المشروع", type: "select", options: opts("projects"), allowEmpty: true },
        { k: "status", label: "الحالة", type: "select", options: [["todo", "قيد الانتظار"], ["doing", "قيد التنفيذ"], ["done", "مكتملة"]], required: true },
        { k: "dueDate", label: "تاريخ الاستحقاق", type: "date", required: true }
      ],
      columns: [
        ["المهمة", function (r) { return "<b>" + esc(r.title) + "</b>"; }],
        ["المسؤول", function (r) { return esc(nameOf("employees", r.assigneeId)); }],
        ["المشروع", function (r) { return esc(r.projectId ? nameOf("projects", r.projectId) : "—"); }],
        ["الاستحقاق", function (r) { return esc(r.dueDate); }],
        ["الحالة", function (r) { return statusBadge(r.status); }]
      ]
    },
    students: {
      title: "الطلاب", singular: "طالب",
      filter: { field: "classId", label: "كل الفصول", source: "classes" },
      fields: [
        { k: "name", label: "اسم الطالب", required: true },
        { k: "classId", label: "الفصل", type: "select", options: opts("classes"), required: true },
        { k: "guardian", label: "ولي الأمر", required: true }, { k: "phone", label: "هاتف ولي الأمر", required: true },
        { k: "feesTotal", label: "إجمالي الرسوم", type: "number", required: true, min: 0 },
        { k: "feesPaid", label: "المدفوع", type: "number", min: 0 }
      ],
      compute: function (row) {
        row.feesPaid = row.feesPaid || 0;
        row.feesStatus = row.feesPaid >= row.feesTotal && row.feesTotal > 0 ? "paid" : (row.feesPaid > 0 ? "partial" : "unpaid");
      },
      columns: [
        ["الطالب", function (r) { return "<b>" + esc(r.name) + "</b>"; }],
        ["الفصل", function (r) { return esc(nameOf("classes", r.classId)); }],
        ["ولي الأمر", function (r) { return esc(r.guardian); }],
        ["الهاتف", function (r) { return esc(r.phone); }],
        ["الرسوم", function (r) { return money(r.feesTotal); }],
        ["المدفوع", function (r) { return money(r.feesPaid); }],
        ["المتبقي", function (r) { return money(Math.max(0, r.feesTotal - r.feesPaid)); }],
        ["حالة السداد", function (r) { return statusBadge(r.feesStatus); }]
      ]
    },
    teachers: {
      title: "المعلمون", singular: "معلم",
      fields: [
        { k: "name", label: "الاسم", required: true }, { k: "subject", label: "المادة", required: true },
        { k: "salary", label: "الراتب", type: "number", required: true, min: 0 }, { k: "phone", label: "الهاتف", required: true }
      ],
      columns: [
        ["المعلم", function (r) { return "<b>" + esc(r.name) + "</b>"; }],
        ["المادة", function (r) { return esc(r.subject); }],
        ["الراتب", function (r) { return money(r.salary); }],
        ["الهاتف", function (r) { return esc(r.phone); }]
      ]
    },
    classes: {
      title: "الفصول", singular: "فصل",
      fields: [
        { k: "name", label: "اسم الفصل", required: true }, { k: "grade", label: "الصف الدراسي", required: true },
        { k: "capacity", label: "السعة", type: "number", required: true, min: 1 }
      ],
      columns: [
        ["الفصل", function (r) { return "<b>" + esc(r.name) + "</b>"; }],
        ["الصف", function (r) { return esc(r.grade); }],
        ["السعة", function (r) { return r.capacity; }],
        ["الطلاب المسجلون", function (r) { return db.students.filter(function (s) { return s.classId === r.id; }).length; }]
      ]
    },
    grades: {
      title: "الدرجات", singular: "درجة",
      filter: { field: "term", label: "كل الفصول الدراسية", options: [["الفصل الأول", "الفصل الأول"], ["الفصل الثاني", "الفصل الثاني"]] },
      fields: [
        { k: "studentId", label: "الطالب", type: "select", options: opts("students"), required: true },
        { k: "subject", label: "المادة", required: true },
        { k: "score", label: "الدرجة", type: "number", required: true, min: 0 },
        { k: "maxScore", label: "الدرجة القصوى", type: "number", required: true, min: 1 },
        { k: "term", label: "الفصل الدراسي", type: "select", options: [["الفصل الأول", "الفصل الأول"], ["الفصل الثاني", "الفصل الثاني"]], required: true }
      ],
      validate: function (row) { return row.score > row.maxScore ? "الدرجة لا يمكن أن تتجاوز الدرجة القصوى" : ""; },
      columns: [
        ["الطالب", function (r) { return "<b>" + esc(nameOf("students", r.studentId)) + "</b>"; }],
        ["المادة", function (r) { return esc(r.subject); }],
        ["الدرجة", function (r) { return r.score + " / " + r.maxScore; }],
        ["النسبة", function (r) { var p = Math.round(r.score / r.maxScore * 100); return badge(p + "%", p >= 85 ? "b-ok" : p >= 60 ? "b-warn" : "b-danger"); }],
        ["الفصل الدراسي", function (r) { return esc(r.term); }]
      ]
    },
    fees: {
      title: "مدفوعات الرسوم", singular: "دفعة رسوم",
      fields: [
        { k: "studentId", label: "الطالب", type: "select", options: opts("students"), required: true },
        { k: "amount", label: "المبلغ", type: "number", required: true, min: 1 },
        { k: "date", label: "التاريخ", type: "date", required: true },
        { k: "method", label: "طريقة الدفع", type: "select", options: [["نقدي", "نقدي"], ["تحويل بنكي", "تحويل بنكي"], ["بطاقة", "بطاقة"]], required: true }
      ],
      columns: [
        ["الطالب", function (r) { return "<b>" + esc(nameOf("students", r.studentId)) + "</b>"; }],
        ["المبلغ", function (r) { return money(r.amount); }],
        ["التاريخ", function (r) { return esc(r.date); }],
        ["طريقة الدفع", function (r) { return badge(r.method, "b-info"); }]
      ]
    },
    expenses: {
      title: "المصروفات", singular: "مصروف",
      fields: [
        { k: "title", label: "البيان", required: true }, { k: "category", label: "التصنيف", required: true },
        { k: "amount", label: "المبلغ", type: "number", required: true, min: 1 },
        { k: "date", label: "التاريخ", type: "date", required: true }
      ],
      columns: [
        ["البيان", function (r) { return "<b>" + esc(r.title) + "</b>"; }],
        ["التصنيف", function (r) { return badge(r.category, "b-muted"); }],
        ["المبلغ", function (r) { return money(r.amount); }],
        ["التاريخ", function (r) { return esc(r.date); }]
      ]
    },
    revenues: {
      title: "الإيرادات", singular: "إيراد",
      fields: [
        { k: "title", label: "البيان", required: true }, { k: "source", label: "المصدر", required: true },
        { k: "amount", label: "المبلغ", type: "number", required: true, min: 1 },
        { k: "date", label: "التاريخ", type: "date", required: true }
      ],
      columns: [
        ["البيان", function (r) { return "<b>" + esc(r.title) + "</b>"; }],
        ["المصدر", function (r) { return badge(r.source, "b-violet"); }],
        ["المبلغ", function (r) { return money(r.amount); }],
        ["التاريخ", function (r) { return esc(r.date); }]
      ]
    },
    users: {
      title: "المستخدمون", singular: "مستخدم",
      fields: [
        { k: "name", label: "الاسم", required: true },
        { k: "email", label: "البريد الإلكتروني", type: "email", required: true },
        { k: "password", label: "كلمة المرور (اتركها فارغة عند التعديل للإبقاء عليها)" },
        { k: "role", label: "الدور", type: "select", options: [["admin", "مدير الشركة"], ["manager", "مدير"], ["hr", "موارد بشرية"], ["accountant", "محاسب"], ["sales", "مندوب مبيعات"], ["warehouse", "أمين مخزن"], ["teacher", "معلم"], ["employee", "موظف"]], required: true },
        { k: "phone", label: "رقم الهاتف (واتساب)" }, { k: "title", label: "المسمى الوظيفي" },
        { k: "department", label: "القسم" }
      ],
      validate: function (row, old) {
        var dup = db.users.some(function (u) { return u.email.toLowerCase() === row.email.toLowerCase() && (!old || u.id !== old.id); });
        if (dup) return "هذا البريد مسجل بالفعل";
        if (!old && !row.password) return "كلمة المرور مطلوبة للمستخدم الجديد";
        return "";
      },
      columns: [
        ["المستخدم", function (r) { return "<b>" + esc(r.name) + "</b>"; }],
        ["البريد", function (r) { return esc(r.email); }],
        ["الدور", function (r) { return statusBadge(r.role); }],
        ["الهاتف", function (r) { return esc(r.phone || "—"); }]
      ]
    }
  };
  var Store = {
    all: function (coll) { return db[coll] || []; },
    byId: function (coll, idVal) { return (db[coll] || []).find(function (r) { return r.id === idVal; }) || null; },
    insert: function (coll, row) {
      return window.ERP_API.create(coll, row).then(function (created) {
        db[coll].unshift(created);
        return created;
      });
    },
    update: function (coll, idVal, patch) {
      return window.ERP_API.update(coll, idVal, patch).then(function (updated) {
        var row = Store.byId(coll, idVal);
        if (row) Object.assign(row, updated);
        return updated;
      });
    },
    remove: function (coll, idVal) {
      return window.ERP_API.remove(coll, idVal).then(function () {
        db[coll] = db[coll].filter(function (r) { return r.id !== idVal; });
      });
    },
    between: function (rows, from, to, dateKey) {
      return rows.filter(function (r) {
        var d = r[dateKey || "date"] || "";
        return (!from || d >= from) && (!to || d <= to);
      });
    },
    totals: function () {
      var salesTotal = sum(db.sales, function (s) { return s.total; });
      var purchTotal = sum(db.purchases, function (s) { return s.total; });
      var expTotal = sum(db.expenses, function (s) { return s.amount; });
      var revTotal = sum(db.revenues, function (s) { return s.amount; });
      var feesCollected = sum(db.fees, function (s) { return s.amount; });
      return {
        sales: salesTotal, purchases: purchTotal, expenses: expTotal, revenues: revTotal,
        fees: feesCollected,
        income: salesTotal + revTotal + feesCollected,
        outgo: purchTotal + expTotal,
        net: salesTotal + revTotal + feesCollected - purchTotal - expTotal,
        inventoryValue: sum(db.products, function (p) { return p.stock * p.cost; }),
        payrollNet: sum(db.payroll, function (p) { return p.net; })
      };
    }
  };
  window.ERPStore = Store;
  function applyTheme() {
    document.body.classList.toggle("light", db.settings.theme === "light");
  }
  function render() {
    applyTheme();
    var u = currentUser();
    var app = document.getElementById("app");
    if (booting) {
      app.innerHTML = trHtml('<div class="login-wrap"><div class="login-card"><div class="login-logo">ERP</div><h1>' + esc(db.settings.companyName) + '</h1><p class="sub">جاري الاتصال بالسيرفر وتحميل البيانات...</p></div></div>');
      return;
    }
    if (!u) { app.innerHTML = trHtml(loginHtml()); bindLogin(); return; }
    if (!canAccess(state.page)) state.page = u.role === "superadmin" ? "platform" : "dashboard";
    app.innerHTML = trHtml(
      '<div class="layout">' +
      '<div class="overlay-bg' + (state.sidebarOpen ? " show" : "") + '" id="overlay-bg"></div>' +
      sidebarHtml(u) +
      '<div class="main">' + topbarHtml(u) +
       '<div class="content" id="content">' + pageHtml() + "</div></div></div>");
    bindShell();
    bindPage();
  }
  function loginHtml() {
    var demoGroups = [
      ["منصة ERP — مالك النظام", [["مالك المنصة", "superadmin@erp.local", "super123"]]],
      ["شركة تجارة — النور", [
        ["مدير الشركة", "admin@erp.local", "admin123"], ["مدير", "manager@erp.local", "manager123"],
        ["موارد بشرية", "hr@erp.local", "hr123"], ["محاسب", "accountant@erp.local", "account123"],
        ["مندوب مبيعات", "sales@erp.local", "sales123"], ["أمين مخزن", "warehouse@erp.local", "warehouse123"],
        ["موظف", "employee@erp.local", "employee123"]
      ]],
      ["شركة خدمات — الأفق", [
        ["مدير الشركة", "services@erp.local", "services123"], ["موارد بشرية", "hr@services.erp.local", "hr123"],
        ["محاسب", "accountant@services.erp.local", "account123"]
      ]],
      ["مدرسة — النور الدولية", [
        ["مدير الشركة", "school@erp.local", "school123"], ["موارد بشرية", "hr@school.erp.local", "hr123"],
        ["محاسب", "accountant@school.erp.local", "account123"], ["معلم", "teacher@school.erp.local", "teacher123"]
      ]]
    ];
    var head = '<div class="login-wrap"><div class="login-card">' +
      '<div class="login-lang">' + langBtnHtml() + "</div>" +
      '<div class="login-logo">ERP</div><h1>' + esc(db.settings.companyName) + "</h1>";
    if (state.authView === "forgot") {
      return head + '<p class="sub">استعادة كلمة المرور</p>' +
        '<div class="err" id="login-err"></div><div class="ok-msg" id="login-ok"></div>' +
        '<form id="forgot-form"><div class="field"><label>البريد الإلكتروني</label>' +
        '<input type="email" id="forgot-email" required placeholder="admin@erp.local"></div>' +
        '<p class="sub">أدخل بريدك الإلكتروني وسنرسل لك رابط إعادة تعيين كلمة المرور إذا كان مسجلاً.</p>' +
        '<button class="btn btn-primary" type="submit">إرسال رابط الاستعادة</button></form>' +
        '<button class="link-btn" id="back-login" type="button">العودة لتسجيل الدخول</button></div></div>';
    }
    if (state.authView === "reset") {
      return head + '<p class="sub">استعادة كلمة المرور</p>' +
        '<div class="err" id="login-err"></div><div class="ok-msg" id="login-ok"></div>' +
        '<form id="reset-form"><div class="field"><label>كلمة المرور الجديدة</label>' +
        '<input type="password" id="reset-password" required placeholder="••••••••"></div>' +
        '<div class="field"><label>تأكيد كلمة المرور الجديدة</label>' +
        '<input type="password" id="reset-password2" required placeholder="••••••••"></div>' +
        '<button class="btn btn-primary" type="submit">تعيين كلمة المرور</button></form>' +
        '<button class="link-btn" id="back-login" type="button">العودة لتسجيل الدخول</button></div></div>';
    }
    return head +
      '<p class="sub">نظام ERP متعدد الشركات: كل شركة ببياناتها وصلاحياتها وبراندها</p>' +
      '<div class="err" id="login-err"></div>' +
      '<form id="login-form"><div class="field"><label>البريد الإلكتروني</label>' +
      '<input type="email" id="login-email" required placeholder="admin@erp.local"></div>' +
      '<div class="field"><label>كلمة المرور</label>' +
      '<input type="password" id="login-password" required placeholder="••••••••"></div>' +
      '<button class="btn btn-primary" type="submit">تسجيل الدخول</button></form>' +
      '<button class="link-btn" id="forgot-link" type="button">نسيت كلمة المرور؟</button>' +
      '<div class="demo-box"><h4>حسابات تجريبية — اضغط للدخول مباشرة</h4>' +
      demoGroups.map(function (group) {
        return '<div class="demo-group"><h5>' + group[0] + "</h5>" + group[1].map(function (d) {
          return '<div class="demo-row"><span><b>' + d[0] + '</b><br><code>' + d[1] + " / " + d[2] + '</code></span>' +
            '<button class="btn btn-sm" data-demo="' + d[1] + '" data-pass="' + d[2] + '">دخول</button></div>';
        }).join("") + "</div>";
      }).join("") + "</div></div></div>";
  }
  function doLogin(email, password) {
    var err = document.getElementById("login-err");
    if (err) { err.textContent = t("جاري تسجيل الدخول..."); err.classList.add("show"); }
    window.ERP_API.login(email, password).then(function (data) {
      session = { user: data.user };
      company = data.company || null;
      permissions = data.permissions || {};
      return reloadDb();
    }).then(function () {
      state.page = session.user.role === "superadmin" ? "platform" : "dashboard";
      state.search = ""; state.filter = "";
      if (session.user.role === "superadmin") return null;
      return logActivity("تسجيل دخول: " + session.user.name);
    }).then(function () {
      return reloadDb();
    }).then(function () {
      render();
      toast("أهلاً بك يا " + session.user.name);
    }).catch(function (e) {
      session = null;
      window.ERP_API.setToken("");
      var box = document.getElementById("login-err");
      if (box) {
        box.textContent = e.message === "Invalid email or password"
          ? t("بيانات الدخول غير صحيحة، جرّب أحد الحسابات التجريبية بالأسفل")
          : t(e.message);
        box.classList.add("show");
      }
    });
  }
  function bindLogin() {
    bindLangButtons(document);
    var back = document.getElementById("back-login");
    if (back) back.addEventListener("click", function () { state.authView = "login"; render(); });
    var forgotLink = document.getElementById("forgot-link");
    if (forgotLink) forgotLink.addEventListener("click", function () { state.authView = "forgot"; render(); });
    var forgotForm = document.getElementById("forgot-form");
    if (forgotForm) forgotForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var email = document.getElementById("forgot-email").value;
      window.ERP_API.forgotPassword(email).then(function () {
        var ok = document.getElementById("login-ok");
        ok.textContent = t("إذا كان هذا البريد مسجلاً، تم إرسال رابط إعادة التعيين إليه.");
        ok.classList.add("show");
      }).catch(function (err) {
        var box = document.getElementById("login-err");
        box.textContent = t(err.message); box.classList.add("show");
      });
    });
    var resetForm = document.getElementById("reset-form");
    if (resetForm) resetForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var pw = document.getElementById("reset-password").value;
      var pw2 = document.getElementById("reset-password2").value;
      var box = document.getElementById("login-err");
      if (pw.length < 6) { box.textContent = t("كلمة المرور يجب أن تكون 6 أحرف على الأقل"); box.classList.add("show"); return; }
      if (pw !== pw2) { box.textContent = t("كلمتا المرور غير متطابقتين"); box.classList.add("show"); return; }
      window.ERP_API.resetPassword(state.resetToken, pw).then(function () {
        state.authView = "login"; state.resetToken = "";
        if (window.history && window.history.replaceState) window.history.replaceState({}, "", window.location.pathname);
        render();
        toast("تم تغيير كلمة المرور بنجاح، سجل الدخول الآن");
      }).catch(function (err) {
        box.textContent = err.message.indexOf("invalid or expired") >= 0 ? t("رابط إعادة التعيين غير صالح أو منتهي") : t(err.message);
        box.classList.add("show");
      });
    });
    var form = document.getElementById("login-form");
    if (form) form.addEventListener("submit", function (e) {
      e.preventDefault();
      doLogin(document.getElementById("login-email").value, document.getElementById("login-password").value);
    });
    document.querySelectorAll("[data-demo]").forEach(function (b) {
      b.addEventListener("click", function () { doLogin(b.dataset.demo, b.dataset.pass); });
    });
  }
  function sidebarHtml(u) {
    var nav = NAV.map(function (group) {
      var links = group[1].filter(function (item) { return canAccess(item[0]); });
      if (!links.length) return "";
      return '<div class="nav-group">' + group[0] + "</div>" + links.map(function (item) {
        return '<a href="#" data-page="' + item[0] + '" class="' + (state.page === item[0] ? "active" : "") + '">' +
          '<span class="ico">' + item[1] + "</span>" + item[2] + "</a>";
      }).join("");
    }).join("");
    var brandName = company ? company.name : db.settings.companyName;
    var brandLogo = (company && company.logo) || db.settings.logo;
    var logoHtml = brandLogo
      ? '<div class="logo logo-img"><img src="' + brandLogo + '" alt=""></div>'
      : '<div class="logo">' + esc(brandName ? brandName.charAt(0) : "E") + "</div>";
    return '<aside class="sidebar' + (state.sidebarOpen ? " open" : "") + '">' +
      '<div class="brand">' + logoHtml + '<div><h2>' + esc(brandName) + "</h2><span>" +
      (u.role === "superadmin" ? "المنصة" : "نظام إدارة الأعمال") + "</span></div></div>" +
      '<nav class="nav">' + nav + "</nav>" +
      '<div class="side-user">' + avatarHtml(u) + '<div class="info"><b>' + esc(u.name) + "</b><span>" +
      roleLabel(u.role) + '</span></div>' +
      '<button class="icon-btn" id="logout-btn" title="تسجيل الخروج">⏻</button></div></aside>';
  }
  function profileMenuHtml(u) {
    if (!state.profileOpen) return "";
    var wa = db.settings.whatsapp ? '<a class="profile-item" target="_blank" rel="noopener" href="' + waLink(db.settings.whatsapp, "") + '">💬 تواصل واتساب</a>' : "";
    return '<div class="profile-menu" id="profile-menu">' +
      '<div class="profile-head">' + avatarHtml(u, "avatar-lg") + '<div><b>' + esc(u.name) + "</b><span>" + esc(u.email || "") + "</span>" +
      (u.title ? "<span>" + esc(u.title) + "</span>" : "") + "</div></div>" +
      '<button class="profile-item" id="menu-profile" type="button">👤 ملفي الشخصي</button>' +
      '<button class="profile-item" id="menu-password" type="button">🔑 تغيير كلمة المرور</button>' + wa +
      '<button class="profile-item danger" id="menu-logout" type="button">⏻ تسجيل الخروج</button></div>';
  }
  function topbarHtml(u) {
    return '<header class="topbar"><button class="hamburger" id="hamburger">☰</button>' +
      "<h1>" + pageTitle(state.page) + "</h1>" +
      '<input class="top-search" id="top-search" placeholder="🔍 بحث سريع..." value="' + esc(state.search) + '">' +
      langBtnHtml() +
      '<button class="icon-btn" id="theme-btn" title="تبديل المظهر">' + (db.settings.theme === "light" ? "🌙" : "☀️") + "</button>" +
      '<div class="profile-wrap"><button class="profile-btn" id="profile-btn" type="button" title="' + esc(u.name) + '">' +
      avatarHtml(u) + '<span class="profile-name">' + esc(u.name) + '</span><span class="caret">▾</span></button>' +
      profileMenuHtml(u) + "</div></header>";
  }
  function doLogout() {
    session = null;
    company = null;
    companies = [];
    permissions = {};
    document.documentElement.style.removeProperty("--brand");
    state.profileOpen = false;
    window.ERP_API.setToken("");
    db = emptyDb();
    render();
    toast("تم تسجيل الخروج");
  }
  function openProfile() {
    var u = currentUser();
    if (!u) return;
    state.profileOpen = false;
    var avatarData = u.avatar || "";
    openModal(modalHead("ملفي الشخصي") +
      '<div class="err" id="form-err"></div><form id="profile-form">' +
      '<div class="profile-photo-row"><span id="profile-photo-preview">' + avatarHtml(u, "avatar-xl") + "</span>" +
      '<div><label>الصورة الشخصية</label><label class="btn btn-sm" style="margin:0">اختيار صورة' +
      '<input type="file" id="profile-photo" accept="image/*" hidden></label> ' +
      '<button type="button" class="btn btn-sm btn-danger" id="profile-photo-remove">إزالة الصورة</button></div></div>' +
      '<div class="form-flex">' +
      '<div class="field"><label>الاسم *</label><input name="name" value="' + esc(u.name) + '" required></div>' +
      '<div class="field"><label>البريد الإلكتروني *</label><input type="email" name="email" value="' + esc(u.email || "") + '" required></div>' +
      '<div class="field"><label>رقم الهاتف (واتساب)</label><input name="phone" value="' + esc(u.phone || "") + '"></div>' +
      '<div class="field"><label>المسمى الوظيفي</label><input name="title" value="' + esc(u.title || "") + '"></div>' +
      '<div class="field"><label>القسم</label><input name="department" value="' + esc(u.department || "") + '"></div>' +
      '<div class="field"><label>الدور</label><input value="' + esc(roleLabel(u.role)) + '" disabled></div>' +
      '</div><div class="modal-foot"><button type="submit" class="btn btn-primary">💾 حفظ الحساب</button>' +
      '<button type="button" class="btn" data-close>إلغاء</button></div></form>');
    document.querySelectorAll("[data-close]").forEach(function (b) { b.addEventListener("click", closeModal); });
    var photoInput = document.getElementById("profile-photo");
    photoInput.addEventListener("change", function () {
      var file = photoInput.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          var size = 256;
          var canvas = document.createElement("canvas");
          canvas.width = size; canvas.height = size;
          var ctx = canvas.getContext("2d");
          var side = Math.min(img.width, img.height);
          ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
          avatarData = canvas.toDataURL("image/jpeg", 0.82);
          if (avatarData.length > 280000) avatarData = canvas.toDataURL("image/jpeg", 0.6);
          document.getElementById("profile-photo-preview").innerHTML = trHtml(avatarHtml({ name: u.name, avatar: avatarData }, "avatar-xl"));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
    document.getElementById("profile-photo-remove").addEventListener("click", function () {
      avatarData = "";
      document.getElementById("profile-photo-preview").innerHTML = trHtml(avatarHtml({ name: u.name, avatar: "" }, "avatar-xl"));
    });
    document.getElementById("profile-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var form = e.target;
      var payload = {
        name: form.name.value.trim(), email: form.email.value.trim(),
        phone: form.phone.value.trim(), title: form.title.value.trim(),
        department: form.department.value.trim(), avatar: avatarData
      };
      window.ERP_API.updateProfile(payload).then(function (data) {
        session.user = data.user;
        return reloadDb();
      }).then(function () {
        closeModal();
        render();
        toast("تم حفظ الحساب بنجاح ✅");
      }).catch(function (err) {
        var box = document.getElementById("form-err");
        if (box) { box.textContent = t(err.message); box.classList.add("show"); }
        toast(err.message, true);
      });
    });
  }
  function openChangePassword() {
    state.profileOpen = false;
    openModal(modalHead("تغيير كلمة المرور") +
      '<div class="err" id="form-err"></div><form id="password-form"><div class="form-flex">' +
      '<div class="field full"><label>كلمة المرور الحالية *</label><input type="password" name="currentPassword" required></div>' +
      '<div class="field full"><label>كلمة المرور الجديدة *</label><input type="password" name="newPassword" required></div>' +
      '<div class="field full"><label>تأكيد كلمة المرور *</label><input type="password" name="confirmPassword" required></div>' +
      '</div><div class="modal-foot"><button type="submit" class="btn btn-primary">💾 حفظ</button>' +
      '<button type="button" class="btn" data-close>إلغاء</button></div></form>');
    document.querySelectorAll("[data-close]").forEach(function (b) { b.addEventListener("click", closeModal); });
    document.getElementById("password-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var form = e.target;
      var box = document.getElementById("form-err");
      if (form.newPassword.value.length < 6) { box.textContent = t("كلمة المرور يجب أن تكون 6 أحرف على الأقل"); box.classList.add("show"); return; }
      if (form.newPassword.value !== form.confirmPassword.value) { box.textContent = t("كلمتا المرور غير متطابقتين"); box.classList.add("show"); return; }
      window.ERP_API.changePassword(form.currentPassword.value, form.newPassword.value).then(function () {
        closeModal();
        toast("تم تغيير كلمة المرور بنجاح ✅");
      }).catch(function (err) {
        box.textContent = err.message.indexOf("Current password") >= 0 ? t("كلمة المرور الحالية غير صحيحة") : t(err.message);
        box.classList.add("show");
      });
    });
  }
  function bindShell() {
    document.querySelectorAll("[data-page]").forEach(function (a) {
      a.addEventListener("click", function (e) {
        e.preventDefault();
        state.page = a.dataset.page; state.search = ""; state.filter = ""; state.sidebarOpen = false; state.profileOpen = false;
        render();
      });
    });
    document.getElementById("logout-btn").addEventListener("click", doLogout);
    bindLangButtons(document);
    var profileBtn = document.getElementById("profile-btn");
    if (profileBtn) profileBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      state.profileOpen = !state.profileOpen;
      render();
    });
    var menuProfile = document.getElementById("menu-profile");
    if (menuProfile) menuProfile.addEventListener("click", openProfile);
    var menuPassword = document.getElementById("menu-password");
    if (menuPassword) menuPassword.addEventListener("click", openChangePassword);
    var menuLogout = document.getElementById("menu-logout");
    if (menuLogout) menuLogout.addEventListener("click", doLogout);
    if (state.profileOpen) {
      setTimeout(function () {
        document.addEventListener("click", function closeMenu(e) {
          if (!e.target.closest || !e.target.closest(".profile-wrap")) {
            state.profileOpen = false;
            document.removeEventListener("click", closeMenu);
            render();
          }
        });
      }, 0);
    }
    document.getElementById("hamburger").addEventListener("click", function () {
      state.sidebarOpen = !state.sidebarOpen; render();
    });
    var bg = document.getElementById("overlay-bg");
    if (bg) bg.addEventListener("click", function () { state.sidebarOpen = false; render(); });
    document.getElementById("theme-btn").addEventListener("click", function () {
      db.settings.theme = db.settings.theme === "light" ? "dark" : "light";
      render();
      if (currentUser() && currentUser().role === "admin") {
        window.ERP_API.saveSettings(db.settings).catch(function (e) { toast(e.message, true); });
      }
    });
    var search = document.getElementById("top-search");
    search.addEventListener("input", function () {
      state.search = search.value;
      if (state.page === "dashboard" || state.page === "settings" || state.page === "reports" || state.page === "platform") {
        state.page = currentUser() && currentUser().role === "superadmin" ? "platform" : "products";
      }
      var content = document.getElementById("content");
      content.innerHTML = trHtml(pageHtml());
      bindPage();
      document.querySelector(".topbar h1").textContent = t(pageTitle(state.page));
      document.querySelectorAll("[data-page]").forEach(function (a) {
        a.classList.toggle("active", a.dataset.page === state.page);
      });
    });
  }
  function pageHtml() {
    if (state.page === "platform") return platformHtml();
    if (state.page === "dashboard") return dashboardHtml();
    if (state.page === "sales") return invoicesHtml("sales");
    if (state.page === "purchases") return invoicesHtml("purchases");
    if (state.page === "reports") return reportsHtml();
    if (state.page === "settings") return settingsHtml();
    return moduleHtml(state.page);
  }
  function bindPage() {
    if (state.page === "platform") { bindPlatform(); return; }
    if (state.page === "dashboard") { drawCharts(); bindDashboard(); return; }
    if (state.page === "sales" || state.page === "purchases") { bindInvoices(state.page); return; }
    if (state.page === "reports") { bindReports(); return; }
    if (state.page === "settings") { bindSettings(); return; }
    bindModule(state.page);
  }
  function kpiCard(icon, value, label) {
    return '<div class="kpi"><div class="k-ico">' + icon + '</div><div class="k-val">' + value + '</div><div class="k-lbl">' + label + "</div></div>";
  }
  function dashboardHtml() {
    var t = Store.totals();
    var low = db.products.filter(function (p) { return p.stock <= 5; });
    var recent = db.sales.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }).slice(0, 6);
    var kpis = [];
    if (canAccess("sales")) kpis.push(kpiCard("🧾", money(t.sales), "إجمالي المبيعات"));
    if (canAccess("purchases")) kpis.push(kpiCard("🛒", money(t.purchases), "إجمالي المشتريات"));
    if (canAccess("products")) {
      kpis.push(kpiCard("📦", db.products.length, "عدد المنتجات"));
      kpis.push(kpiCard("⚠️", low.length, "منتجات منخفضة المخزون"));
    }
    if (canAccess("customers")) kpis.push(kpiCard("👥", db.customers.length, "العملاء"));
    if (canAccess("employees")) kpis.push(kpiCard("🧑‍💼", db.employees.length, "الموظفون"));
    if (canAccess("students")) kpis.push(kpiCard("🎓", db.students.length, "الطلاب"));
    if (canAccess("teachers")) kpis.push(kpiCard("👩‍🏫", db.teachers.length, "المعلمون"));
    if (canAccess("projects")) kpis.push(kpiCard("🗂️", db.projects.length, "المشاريع"));
    if (canAccess("expenses") || canAccess("revenues")) kpis.push(kpiCard("💰", money(t.net), "صافي الربح"));
    var html = '<div class="kpis">' + kpis.join("") + "</div>";
    if (canAccess("sales")) {
      html += '<div class="row-flex">' +
        '<div class="card"><h3>📈 مبيعات آخر 7 أيام</h3><canvas class="chart" id="chart-week"></canvas></div>' +
        '<div class="card"><h3>📊 المبيعات والمشتريات شهرياً</h3><canvas class="chart" id="chart-month"></canvas></div></div>';
    }
    html += '<div class="row-flex">' + (canAccess("sales") ? '<div class="card"><h3>🧾 أحدث فواتير البيع</h3>' +
      (recent.length ? '<div class="table-wrap"><table><thead><tr><th>الرقم</th><th>العميل</th><th>التاريخ</th><th>الإجمالي</th><th>الحالة</th></tr></thead><tbody>' +
        recent.map(function (s) {
          return "<tr><td><b>" + esc(s.number) + "</b></td><td>" + esc(nameOf("customers", s.customerId)) + "</td><td>" + esc(s.date) + "</td><td>" + money(s.total) + "</td><td>" + statusBadge(s.status) + "</td></tr>";
        }).join("") + "</tbody></table></div>" : emptyHtml("لا توجد فواتير بعد")) + "</div>" : "");
    if (canAccess("products")) html += '<div class="card"><h3>⚠️ تنبيهات انخفاض المخزون</h3>' +
      (low.length ? '<div class="list-simple">' + low.map(function (p) {
        return '<div class="list-item"><span><b>' + esc(p.name) + "</b><small>" + esc(nameOf("warehouses", p.warehouseId)) + '</small></span>' +
          badge("المتبقي " + p.stock, "b-danger") + "</div>";
      }).join("") + "</div>" : emptyHtml("المخزون بحالة جيدة")) + "</div>";
    html += "</div>";
    html += '<div class="card"><h3>🕘 آخر الأنشطة</h3><div class="list-simple">' +
      db.activity.slice(0, 8).map(function (a) {
        return '<div class="list-item"><span>' + esc(a.text) + "<small>" + esc(a.user) + '</small></span><span class="muted">' + esc(a.date) + "</span></div>";
      }).join("") + "</div></div>";
    return html;
  }
  function bindDashboard() {}
  function emptyHtml(msg) { return '<div class="empty"><span class="big">🗂️</span>' + esc(msg) + "</div>"; }
  function drawCharts() {
    requestAnimationFrame(function () {
      drawLineChart();
      drawBarChart();
    });
  }
  function chartSetup(canvas) {
    if (!canvas) return null;
    var w = canvas.clientWidth || 520;
    var h = 250;
    canvas.width = w * 2; canvas.height = h * 2;
    var ctx = canvas.getContext("2d");
    ctx.scale(2, 2);
    var dark = db.settings.theme !== "light";
    return { ctx: ctx, w: w, h: h, grid: dark ? "#26354f" : "#dbe3ee", label: dark ? "#94a3b8" : "#64748b" };
  }
  function drawLineChart() {
    var c = chartSetup(document.getElementById("chart-week"));
    if (!c) return;
    var days = [];
    for (var i = 6; i >= 0; i--) {
      var d = new Date(); d.setDate(d.getDate() - i);
      var key = d.toISOString().slice(0, 10);
      days.push({
        label: d.toLocaleDateString(locale(), { weekday: "short" }),
        value: sum(db.sales.filter(function (s) { return s.date === key; }), function (s) { return s.total; })
      });
    }
    var max = Math.max.apply(null, days.map(function (d) { return d.value; }).concat([1]));
    var pad = 34, cw = c.w - pad * 2, ch = c.h - 56;
    c.ctx.strokeStyle = c.grid; c.ctx.lineWidth = 1;
    for (var g = 0; g <= 4; g++) {
      var y = 18 + ch * g / 4;
      c.ctx.beginPath(); c.ctx.moveTo(pad, y); c.ctx.lineTo(c.w - pad, y); c.ctx.stroke();
    }
    var pts = days.map(function (d, i) {
      return { x: pad + cw * i / 6, y: 18 + ch - (d.value / max) * ch, d: d };
    });
    c.ctx.beginPath();
    pts.forEach(function (p, i) { if (i === 0) c.ctx.moveTo(p.x, p.y); else c.ctx.lineTo(p.x, p.y); });
    c.ctx.strokeStyle = "#14b8a6"; c.ctx.lineWidth = 3; c.ctx.lineJoin = "round"; c.ctx.stroke();
    c.ctx.lineTo(pts[pts.length - 1].x, 18 + ch); c.ctx.lineTo(pts[0].x, 18 + ch); c.ctx.closePath();
    c.ctx.fillStyle = "rgba(20,184,166,.16)"; c.ctx.fill();
    c.ctx.font = "12px system-ui"; c.ctx.textAlign = "center";
    pts.forEach(function (p) {
      c.ctx.beginPath(); c.ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
      c.ctx.fillStyle = "#8b5cf6"; c.ctx.fill();
      c.ctx.fillStyle = c.label;
      c.ctx.fillText(p.d.label, p.x, c.h - 14);
      if (p.d.value) c.ctx.fillText(num(p.d.value), p.x, p.y - 11);
    });
  }
  function drawBarChart() {
    var c = chartSetup(document.getElementById("chart-month"));
    if (!c) return;
    var months = [];
    for (var i = 5; i >= 0; i--) {
      var d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i);
      var key = d.toISOString().slice(0, 7);
      months.push({
        label: d.toLocaleDateString(locale(), { month: "short" }),
        sales: sum(db.sales.filter(function (s) { return s.date.slice(0, 7) === key; }), function (s) { return s.total; }),
        purch: sum(db.purchases.filter(function (s) { return s.date.slice(0, 7) === key; }), function (s) { return s.total; })
      });
    }
    var max = Math.max.apply(null, months.map(function (m) { return Math.max(m.sales, m.purch); }).concat([1]));
    var pad = 30, cw = c.w - pad * 2, ch = c.h - 58, slot = cw / 6, bw = Math.min(24, slot / 3);
    c.ctx.strokeStyle = c.grid;
    for (var g = 0; g <= 4; g++) {
      var y = 16 + ch * g / 4;
      c.ctx.beginPath(); c.ctx.moveTo(pad, y); c.ctx.lineTo(c.w - pad, y); c.ctx.stroke();
    }
    c.ctx.font = "12px system-ui"; c.ctx.textAlign = "center";
    months.forEach(function (m, i) {
      var cx = pad + slot * i + slot / 2;
      var hs = m.sales / max * ch, hp = m.purch / max * ch;
      c.ctx.fillStyle = "#14b8a6";
      c.ctx.fillRect(cx - bw - 2, 16 + ch - hs, bw, hs);
      c.ctx.fillStyle = "#8b5cf6";
      c.ctx.fillRect(cx + 2, 16 + ch - hp, bw, hp);
      c.ctx.fillStyle = c.label;
      c.ctx.fillText(m.label, cx, c.h - 22);
    });
    c.ctx.fillStyle = "#14b8a6"; c.ctx.fillRect(c.w / 2 - 90, c.h - 14, 12, 12);
    c.ctx.fillStyle = c.label; c.ctx.textAlign = "right"; c.ctx.fillText(t("مبيعات"), c.w / 2 - 96, c.h - 3);
    c.ctx.fillStyle = "#8b5cf6"; c.ctx.fillRect(c.w / 2 + 30, c.h - 14, 12, 12);
    c.ctx.fillStyle = c.label; c.ctx.fillText(t("مشتريات"), c.w / 2 + 24, c.h - 3);
  }
  function filterOptions(f) {
    if (f.source) return db[f.source].map(function (r) { return [r.id, r.name]; });
    return f.options || [];
  }
  function rowMatches(row, q) {
    if (!q) return true;
    var hay = Object.keys(row).map(function (k) {
      var v = row[k];
      if (typeof v === "string" && db.products.concat(db.customers, db.employees, db.students, db.categories, db.departments, db.classes, db.projects, db.warehouses).some(function (r) { return r.id === v; })) {
        var found = db.products.concat(db.customers, db.employees, db.students, db.categories, db.departments, db.classes, db.projects, db.warehouses).find(function (r) { return r.id === v; });
        return v + " " + (found ? found.name : "");
      }
      return String(v);
    }).join(" ").toLowerCase();
    return hay.indexOf(q.toLowerCase()) >= 0;
  }
  function accountingSummaryHtml() {
    var t = Store.totals();
    return '<div class="kpis">' +
      kpiCard("📈", money(t.income), "إجمالي الدخل (مبيعات + إيرادات + رسوم)") +
      kpiCard("📉", money(t.outgo), "إجمالي المصروفات (مشتريات + مصروفات)") +
      kpiCard("💰", money(t.net), "الصافي") + "</div>";
  }
  function moduleHtml(key) {
    var cfg = MODULES[key];
    var rows = Store.all(key).filter(function (r) {
      return rowMatches(r, state.search) && (!state.filter || !cfg.filter || String(r[cfg.filter.field]) === state.filter);
    });
    var html = "";
    if (key === "expenses" || key === "revenues") html += accountingSummaryHtml();
    if (key === "payroll") {
      html += '<div class="kpis">' + kpiCard("💵", money(sum(rows, function (r) { return r.net; })), "إجمالي صافي الرواتب المعروضة") +
        kpiCard("👥", rows.length, "عدد الموظفين") + "</div>";
    }
    if (key === "fees") {
      var totalFees = sum(db.students, function (s) { return s.feesTotal; });
      var paidFees = sum(db.students, function (s) { return s.feesPaid; });
      html += '<div class="kpis">' + kpiCard("🎓", money(totalFees), "إجمالي الرسوم") +
        kpiCard("💳", money(paidFees), "المحصّل") + kpiCard("⏳", money(totalFees - paidFees), "المتبقي") + "</div>";
    }
    html += '<div class="card"><div class="toolbar">' +
      '<div class="grow"><input id="mod-search" placeholder="🔍 ابحث في ' + cfg.title + '..." value="' + esc(state.search) + '"></div>';
    if (cfg.filter) {
      html += '<select id="mod-filter"><option value="">' + cfg.filter.label + "</option>" +
        filterOptions(cfg.filter).map(function (o) {
          var label = cfg.filter.source ? esc(o[1]) : esc(t(o[1]));
          return '<option value="' + esc(o[0]) + '"' + (state.filter === String(o[0]) ? " selected" : "") + ">" + label + "</option>";
        }).join("") + "</select>";
    }
    html += (canAction(key, "create") ? '<button class="btn btn-primary btn-auto" id="mod-add">➕ ' + (cfg.addLabel || ("إضافة " + cfg.singular)) + "</button>" : "") + "</div>";
    if (!rows.length) {
      html += emptyHtml("لا توجد بيانات مطابقة — أضف أول " + cfg.singular);
    } else {
      html += '<div class="table-wrap"><table><thead><tr>' +
        cfg.columns.map(function (c) { return "<th>" + c[0] + "</th>"; }).join("") +
        "<th>إجراءات</th></tr></thead><tbody>" +
        rows.map(function (r) {
          return "<tr>" + cfg.columns.map(function (c) { return "<td>" + c[1](r) + "</td>"; }).join("") +
            '<td><div class="actions">' + (["customers", "suppliers", "employees", "students", "teachers"].indexOf(key) >= 0 ? waBtnHtml(r.phone, r.name) : "") +
            (canAction(key, "edit") ? '<button class="btn btn-sm" data-edit="' + r.id + '">✏️ تعديل</button>' : "") +
            (canDelete(key) ? '<button class="btn btn-sm btn-danger" data-del="' + r.id + '">🗑️ حذف</button>' : "") +
            "</div></td></tr>";
        }).join("") + "</tbody></table></div>";
      html += '<p class="muted mt">عدد السجلات: ' + rows.length + "</p>";
    }
    return html + "</div>";
  }
  function refreshContent() {
    document.getElementById("content").innerHTML = trHtml(pageHtml());
    bindPage();
  }
  function bindModule(key) {
    var cfg = MODULES[key];
    var search = document.getElementById("mod-search");
    if (search) search.addEventListener("input", function () {
      state.search = search.value;
      var pos = search.selectionStart;
      refreshContent();
      var again = document.getElementById("mod-search");
      if (again) { again.focus(); again.setSelectionRange(pos, pos); }
      var top = document.getElementById("top-search");
      if (top) top.value = state.search;
    });
    var filter = document.getElementById("mod-filter");
    if (filter) filter.addEventListener("change", function () { state.filter = filter.value; refreshContent(); });
    var addBtn = document.getElementById("mod-add");
    if (addBtn) addBtn.addEventListener("click", function () { openForm(key, null); });
    document.querySelectorAll("[data-edit]").forEach(function (b) {
      b.addEventListener("click", function () { openForm(key, Store.byId(key, b.dataset.edit)); });
    });
    document.querySelectorAll("[data-del]").forEach(function (b) {
      b.addEventListener("click", function () { confirmDelete(key, Store.byId(key, b.dataset.del)); });
    });
  }
  function fieldHtml(f, row) {
    var val = row ? row[f.k] : (f.type === "date" ? today() : f.type === "month" ? today().slice(0, 7) : "");
    var inner = "";
    if (f.type === "select") {
      var options = f.options && f.options.source
        ? db[f.options.source].map(function (r) { return [r.id, r[f.options.labelKey || "name"]]; })
        : (f.options || []);
      inner = '<select name="' + f.k + '">' + (f.allowEmpty ? '<option value="">— بدون —</option>' : '<option value="">اختر...</option>') +
        options.map(function (o) {
          var label = f.options && f.options.source ? esc(o[1]) : esc(t(o[1]));
          return '<option value="' + esc(o[0]) + '"' + (String(val) === String(o[0]) ? " selected" : "") + ">" + label + "</option>";
        }).join("") + "</select>";
    } else if (f.type === "textarea") {
      inner = '<textarea name="' + f.k + '" rows="3">' + esc(val) + "</textarea>";
    } else {
      var type = f.type || "text";
      inner = '<input type="' + type + '" name="' + f.k + '" value="' + esc(val === undefined ? "" : val) + '"' +
        (type === "number" ? ' step="any"' : "") + ">";
    }
    return '<div class="field"><label>' + f.label + (f.required ? " *" : "") + "</label>" + inner + "</div>";
  }
  function openModal(html, wide) {
    document.getElementById("modal-root").innerHTML = trHtml(
      '<div class="modal-overlay" id="modal-overlay"><div class="modal' + (wide ? " wide" : "") + '">' + html + "</div></div>");
    document.getElementById("modal-overlay").addEventListener("click", function (e) {
      if (e.target.id === "modal-overlay") closeModal();
    });
    document.querySelectorAll("[data-close]").forEach(function (b) {
      b.addEventListener("click", closeModal);
    });
  }
  function closeModal() { document.getElementById("modal-root").innerHTML = ""; }
  function modalHead(title) {
    return '<div class="modal-head"><h3>' + title + '</h3><button class="close-x" data-close>✕</button></div>';
  }
  function openForm(key, row) {
    var cfg = MODULES[key];
    var isNew = !row;
    openModal(modalHead((isNew ? "إضافة " : "تعديل ") + cfg.singular) +
      '<div class="err" id="form-err"></div><form id="entity-form"><div class="form-flex">' +
      cfg.fields.map(function (f) { return fieldHtml(f, row); }).join("") +
      '</div><div class="modal-foot"><button type="submit" class="btn btn-primary">💾 حفظ</button>' +
      '<button type="button" class="btn" data-close>إلغاء</button></div></form>');
    document.querySelectorAll("[data-close]").forEach(function (b) { b.addEventListener("click", closeModal); });
    if (key === "payroll") {
      var empSel = document.querySelector('[name="employeeId"]');
      var baseInput = document.querySelector('[name="base"]');
      empSel.addEventListener("change", function () {
        var emp = Store.byId("employees", empSel.value);
        if (emp) baseInput.value = emp.salary;
      });
      if (isNew && empSel.value) {
        var emp0 = Store.byId("employees", empSel.value);
        if (emp0 && !baseInput.value) baseInput.value = emp0.salary;
      }
    }
    document.getElementById("entity-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var data = row ? Object.assign({}, row) : { id: uid(key.slice(0, 3)) };
      var err = "";
      cfg.fields.forEach(function (f) {
        var input = document.querySelector('[name="' + f.k + '"]');
        var v = input ? input.value.trim() : "";
        if (f.required && v === "") err = "الحقل «" + f.label + "» مطلوب";
        if (f.type === "number") {
          v = v === "" ? 0 : Number(v);
          if (isNaN(v)) err = "الحقل «" + f.label + "» يجب أن يكون رقماً";
          if (f.min !== undefined && v < f.min) err = "الحقل «" + f.label + "» لا يمكن أن يكون أقل من " + f.min;
        }
        if (f.type === "email" && v && v.indexOf("@") < 0) err = "البريد الإلكتروني غير صحيح";
        data[f.k] = v;
      });
      if (!err && cfg.validate) err = cfg.validate(data, row);
      if (err) {
        var box = document.getElementById("form-err");
        box.textContent = err; box.classList.add("show");
        return;
      }
      if (cfg.compute) cfg.compute(data);
      if (key === "users" && !data.password) delete data.password;
      if (key === "stockMovements" && !data.ref) data.ref = "ADJ";
      var savePromise = isNew ? Store.insert(key, data) : Store.update(key, row.id, data);
      savePromise.then(function () {
        return logActivity((isNew ? "تمت إضافة " : "تم تعديل ") + cfg.singular + ": " + (data.name || data.title || data.number || ""));
      }).then(function () {
        return reloadDb();
      }).then(function () {
        closeModal();
        refreshContent();
        toast("تم حفظ " + cfg.singular + " بنجاح ✅");
      }).catch(function (e) {
        var box2 = document.getElementById("form-err");
        if (box2) { box2.textContent = e.message; box2.classList.add("show"); }
        toast(e.message, true);
      });
    });
  }
  function confirmDelete(key, row) {
    if (!row) return;
    var cfg = MODULES[key] || { singular: key === "sales" ? "فاتورة بيع" : "فاتورة شراء", title: "" };
    if (key === "users" && currentUser() && row.id === currentUser().id) {
      toast("لا يمكنك حذف حسابك الحالي", true);
      return;
    }
    openModal(modalHead("تأكيد الحذف") +
      "<p>هل أنت متأكد من حذف هذا الـ" + cfg.singular + "؟ لا يمكن التراجع عن هذا الإجراء.</p>" +
      '<div class="modal-foot"><button class="btn btn-danger" id="confirm-del">🗑️ نعم، احذف</button>' +
      '<button class="btn" data-close>إلغاء</button></div>');
    document.querySelectorAll("[data-close]").forEach(function (b) { b.addEventListener("click", closeModal); });
    document.getElementById("confirm-del").addEventListener("click", function () {
      Store.remove(key, row.id).then(function () {
        return logActivity("تم حذف " + cfg.singular + ": " + (row.name || row.title || row.number || ""));
      }).then(function () {
        return reloadDb();
      }).then(function () {
        closeModal();
        refreshContent();
        toast("تم الحذف بنجاح");
      }).catch(function (e) { toast(e.message, true); });
    });
  }
  function invoicesHtml(kind) {
    var isSales = kind === "sales";
    var rows = Store.all(kind).filter(function (r) {
      var partner = isSales ? nameOf("customers", r.customerId) : nameOf("suppliers", r.supplierId);
      return rowMatches(r, state.search) || partner.toLowerCase().indexOf(state.search.toLowerCase()) >= 0;
    }).filter(function (r) { return !state.filter || r.status === state.filter; });
    var html = '<div class="kpis">' +
      kpiCard(isSales ? "🧾" : "🛒", money(sum(rows, function (r) { return r.total; })), "إجمالي الفواتير المعروضة") +
      kpiCard("✅", money(sum(rows.filter(function (r) { return r.status === "paid"; }), function (r) { return r.total; })), "المدفوع") +
      kpiCard("⏳", money(sum(rows.filter(function (r) { return r.status === "pending"; }), function (r) { return r.total; })), "المعلق") + "</div>";
    html += '<div class="card"><div class="toolbar">' +
      '<div class="grow"><input id="mod-search" placeholder="🔍 ابحث برقم الفاتورة أو ' + (isSales ? "العميل" : "المورد") + '..." value="' + esc(state.search) + '"></div>' +
      '<select id="mod-filter"><option value="">كل الحالات</option>' +
      '<option value="paid"' + (state.filter === "paid" ? " selected" : "") + '>مدفوعة</option>' +
      '<option value="pending"' + (state.filter === "pending" ? " selected" : "") + '>معلقة</option></select>' +
      (canAction(kind, "create") ? '<button class="btn btn-primary btn-auto" id="inv-add">➕ ' + (isSales ? "فاتورة بيع جديدة" : "فاتورة شراء جديدة") + "</button>" : "") + "</div>";
    if (!rows.length) html += emptyHtml("لا توجد فواتير مطابقة");
    else {
      html += '<div class="table-wrap"><table><thead><tr><th>الرقم</th><th>' + (isSales ? "العميل" : "المورد") +
        '</th><th>التاريخ</th><th>الأصناف</th><th>الإجمالي</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>' +
        rows.map(function (r) {
          return "<tr><td><b>" + esc(r.number) + "</b></td><td>" +
            esc(isSales ? nameOf("customers", r.customerId) : nameOf("suppliers", r.supplierId)) + "</td><td>" + esc(r.date) +
            "</td><td>" + r.items.length + "</td><td><b>" + money(r.total) + "</b></td><td>" + statusBadge(r.status) +
            '</td><td><div class="actions"><button class="btn btn-sm" data-view="' + r.id + '">👁️ عرض</button>' +
            (canAction(kind, "edit") ? '<button class="btn btn-sm" data-edit="' + r.id + '">✏️ تعديل</button>' : "") +
            (canDelete(kind) ? '<button class="btn btn-sm btn-danger" data-del="' + r.id + '">🗑️ حذف</button>' : "") +
            "</div></td></tr>";
        }).join("") + "</tbody></table></div>";
    }
    return html + "</div>";
  }
  function bindInvoices(kind) {
    var search = document.getElementById("mod-search");
    search.addEventListener("input", function () {
      state.search = search.value;
      var pos = search.selectionStart;
      refreshContent();
      var again = document.getElementById("mod-search");
      if (again) { again.focus(); again.setSelectionRange(pos, pos); }
    });
    document.getElementById("mod-filter").addEventListener("change", function (e) {
      state.filter = e.target.value; refreshContent();
    });
    var invAdd = document.getElementById("inv-add");
    if (invAdd) invAdd.addEventListener("click", function () { openInvoiceForm(kind, null); });
    document.querySelectorAll("[data-view]").forEach(function (b) {
      b.addEventListener("click", function () { viewInvoice(kind, Store.byId(kind, b.dataset.view)); });
    });
    document.querySelectorAll("[data-edit]").forEach(function (b) {
      b.addEventListener("click", function () { openInvoiceForm(kind, Store.byId(kind, b.dataset.edit)); });
    });
    document.querySelectorAll("[data-del]").forEach(function (b) {
      b.addEventListener("click", function () { confirmDelete(kind, Store.byId(kind, b.dataset.del)); });
    });
  }
  function itemRowHtml(kind, item) {
    var isSales = kind === "sales";
    return '<div class="item-row"><div class="field f-prod"><label>المنتج</label><select class="it-product">' +
      '<option value="">اختر منتجاً...</option>' +
      db.products.map(function (p) {
        return '<option value="' + p.id + '"' + (item && item.productId === p.id ? " selected" : "") + ">" +
          esc(p.name) + " (مخزون: " + p.stock + ")</option>";
      }).join("") + '</select></div>' +
      '<div class="field f-num"><label>الكمية</label><input type="number" class="it-qty" min="1" value="' + (item ? item.qty : 1) + '"></div>' +
      '<div class="field f-num"><label>' + (isSales ? "سعر البيع" : "سعر الشراء") + '</label><input type="number" class="it-price" min="0" step="any" value="' + (item ? item.price : "") + '"></div>' +
      '<div class="field f-num"><label>الإجمالي</label><input type="text" class="it-total" readonly value="0"></div>' +
      '<button type="button" class="btn btn-sm btn-danger it-remove">✕</button></div>';
  }
  function openInvoiceForm(kind, inv) {
    var isSales = kind === "sales";
    var partners = isSales ? db.customers : db.suppliers;
    var partnerKey = isSales ? "customerId" : "supplierId";
    var items = inv ? inv.items : [null];
    openModal(modalHead((inv ? "تعديل " : "إنشاء ") + (isSales ? "فاتورة بيع" : "فاتورة شراء") + (inv ? " " + inv.number : "")) +
      '<div class="err" id="form-err"></div><form id="inv-form"><div class="form-flex">' +
      '<div class="field"><label>' + (isSales ? "العميل" : "المورد") + ' *</label><select name="partner"><option value="">اختر...</option>' +
      partners.map(function (p) {
        return '<option value="' + p.id + '"' + (inv && inv[partnerKey] === p.id ? " selected" : "") + ">" + esc(p.name) + "</option>";
      }).join("") + "</select></div>" +
      '<div class="field"><label>التاريخ *</label><input type="date" name="date" value="' + (inv ? inv.date : today()) + '"></div>' +
      '<div class="field"><label>الحالة</label><select name="status">' +
      '<option value="paid"' + (inv && inv.status === "paid" ? " selected" : "") + '>مدفوعة</option>' +
      '<option value="pending"' + (inv && inv.status === "pending" ? " selected" : "") + '>معلقة</option></select></div>' +
      "</div>" +
      '<h4 style="margin:18px 0 12px">الأصناف</h4><div id="items-box">' +
      items.map(function (i) { return itemRowHtml(kind, i); }).join("") + "</div>" +
      '<button type="button" class="btn btn-sm" id="add-item">➕ إضافة صنف</button>' +
      '<div class="form-flex" style="margin-top:16px">' +
      '<div class="field"><label>الخصم</label><input type="number" name="discount" min="0" step="any" value="' + (inv ? inv.discount : 0) + '"></div>' +
      '<div class="field"><label>الضريبة %</label><input type="number" name="taxRate" min="0" step="any" value="' + (inv ? inv.taxRate : (isSales ? db.settings.taxRate : 0)) + '"></div>' +
      '</div><div class="totals-box" style="margin-top:16px" id="inv-totals"></div>' +
      '<div class="modal-foot"><button type="submit" class="btn btn-primary">💾 حفظ الفاتورة</button>' +
      '<button type="button" class="btn" data-close>إلغاء</button></div></form>', true);
    document.querySelectorAll("[data-close]").forEach(function (b) { b.addEventListener("click", closeModal); });
    function recalc() {
      var sub = 0;
      document.querySelectorAll(".item-row").forEach(function (rowEl) {
        var qty = Number(rowEl.querySelector(".it-qty").value) || 0;
        var price = Number(rowEl.querySelector(".it-price").value) || 0;
        rowEl.querySelector(".it-total").value = num(qty * price);
        sub += qty * price;
      });
      var discount = Number(document.querySelector('[name="discount"]').value) || 0;
      var taxRate = Number(document.querySelector('[name="taxRate"]').value) || 0;
      var tax = Math.round((sub - discount) * taxRate / 100);
      document.getElementById("inv-totals").innerHTML =
        '<div class="t-row"><span>المجموع الفرعي</span><span>' + money(sub) + "</span></div>" +
        '<div class="t-row"><span>الخصم</span><span>- ' + money(discount) + "</span></div>" +
        '<div class="t-row"><span>الضريبة (' + taxRate + '%)</span><span>' + money(tax) + "</span></div>" +
        '<div class="t-row grand"><span>الإجمالي</span><span>' + money(sub - discount + tax) + "</span></div>";
      return { sub: sub, discount: discount, taxRate: taxRate, tax: tax, total: sub - discount + tax };
    }
    function bindRows() {
      document.querySelectorAll(".item-row").forEach(function (rowEl) {
        var sel = rowEl.querySelector(".it-product");
        sel.addEventListener("change", function () {
          var p = Store.byId("products", sel.value);
          if (p) rowEl.querySelector(".it-price").value = isSales ? p.price : p.cost;
          recalc();
        });
        rowEl.querySelector(".it-qty").addEventListener("input", recalc);
        rowEl.querySelector(".it-price").addEventListener("input", recalc);
        rowEl.querySelector(".it-remove").addEventListener("click", function () {
          if (document.querySelectorAll(".item-row").length > 1) rowEl.remove();
          else toast("يجب وجود صنف واحد على الأقل", true);
          recalc();
        });
      });
    }
    bindRows();
    recalc();
    document.getElementById("add-item").addEventListener("click", function () {
      document.getElementById("items-box").insertAdjacentHTML("beforeend", itemRowHtml(kind, null));
      bindRows();
      recalc();
    });
    document.querySelector('[name="discount"]').addEventListener("input", recalc);
    document.querySelector('[name="taxRate"]').addEventListener("input", recalc);
    document.getElementById("inv-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var partnerId = document.querySelector('[name="partner"]').value;
      var date = document.querySelector('[name="date"]').value;
      var status = document.querySelector('[name="status"]').value;
      var err = "";
      if (!partnerId) err = isSales ? "اختر العميل" : "اختر المورد";
      if (!date) err = "اختر التاريخ";
      var newItems = [];
      document.querySelectorAll(".item-row").forEach(function (rowEl) {
        var pid = rowEl.querySelector(".it-product").value;
        var qty = Number(rowEl.querySelector(".it-qty").value) || 0;
        var price = Number(rowEl.querySelector(".it-price").value) || 0;
        if (!pid || qty <= 0) err = "كل صنف يحتاج منتجاً وكمية أكبر من صفر";
        else {
          var p = Store.byId("products", pid);
          newItems.push({ productId: pid, name: p ? p.name : "", qty: qty, price: price });
        }
      });
      if (!newItems.length && !err) err = "أضف صنفاً واحداً على الأقل";
      if (err) {
        var box = document.getElementById("form-err");
        box.textContent = err; box.classList.add("show");
        return;
      }
      var t = recalc();
      var number = inv ? inv.number : (isSales ? "INV-" : "PUR-") + (1001 + db[kind].length + Math.floor(Math.random() * 90));
      var record = {
        id: inv ? inv.id : uid(kind.slice(0, 3)), number: number, date: date, items: newItems,
        discount: t.discount, taxRate: t.taxRate, subtotal: t.sub, tax: t.tax, total: t.total, status: status
      };
      record[partnerKey] = partnerId;
      var savePromise = inv ? Store.update(kind, inv.id, record) : Store.insert(kind, record);
      savePromise.then(function () {
        return logActivity((inv ? "تم تعديل " : "تم إنشاء ") + (isSales ? "فاتورة بيع " : "فاتورة شراء ") + number + " بقيمة " + money(t.total));
      }).then(function () {
        return reloadDb();
      }).then(function () {
        closeModal();
        refreshContent();
        toast("تم حفظ الفاتورة " + number + " وتحديث المخزون ✅");
      }).catch(function (e) {
        var box = document.getElementById("form-err");
        if (box) { box.textContent = e.message; box.classList.add("show"); }
        toast(e.message, true);
      });
    });
  }
  function viewInvoice(kind, inv) {
    if (!inv) return;
    var isSales = kind === "sales";
    var partner = isSales ? Store.byId("customers", inv.customerId) : Store.byId("suppliers", inv.supplierId);
    openModal(modalHead((isSales ? "فاتورة بيع " : "فاتورة شراء ") + inv.number) +
      '<div class="invoice-head"><div><h2>' + esc(db.settings.companyName) + "</h2>" +
      '<p class="muted">' + (isSales ? "فاتورة بيع" : "فاتورة شراء") + " رقم " + esc(inv.number) + "</p></div>" +
      '<div><p>التاريخ: <b>' + esc(inv.date) + "</b></p><p>الحالة: " + statusBadge(inv.status) + "</p></div></div>" +
      "<p style=\"margin-bottom:14px\">" + (isSales ? "العميل" : "المورد") + ": <b>" + esc(partner ? partner.name : "—") + "</b>" +
      (partner && partner.phone ? ' <span class="muted">(' + esc(partner.phone) + ")</span>" : "") + "</p>" +
      '<div class="table-wrap"><table><thead><tr><th>المنتج</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr></thead><tbody>' +
      inv.items.map(function (i) {
        return "<tr><td>" + esc(i.name || nameOf("products", i.productId)) + "</td><td>" + i.qty + "</td><td>" + money(i.price) + "</td><td>" + money(i.qty * i.price) + "</td></tr>";
      }).join("") + "</tbody></table></div>" +
      '<div class="totals-box" style="margin-top:16px">' +
      '<div class="t-row"><span>المجموع الفرعي</span><span>' + money(inv.subtotal) + "</span></div>" +
      '<div class="t-row"><span>الخصم</span><span>- ' + money(inv.discount) + "</span></div>" +
      '<div class="t-row"><span>الضريبة (' + inv.taxRate + '%)</span><span>' + money(inv.tax) + "</span></div>" +
      '<div class="t-row grand"><span>الإجمالي</span><span>' + money(inv.total) + "</span></div></div>" +
      '<div class="modal-foot no-print"><button class="btn btn-primary" id="print-inv">🖨️ طباعة الفاتورة</button>' +
      '<button class="btn" data-close>إغلاق</button></div>', true);
    document.querySelectorAll("[data-close]").forEach(function (b) { b.addEventListener("click", closeModal); });
    document.getElementById("print-inv").addEventListener("click", function () { window.print(); });
  }
  function downloadFile(filename, content, type) {
    var blob = new Blob([content], { type: type });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 800);
  }
  function toCsv(rows) {
    return "﻿" + rows.map(function (r) {
      return r.map(function (c) { return '"' + String(c === undefined || c === null ? "" : c).replace(/"/g, '""') + '"'; }).join(",");
    }).join("\n");
  }
  function exportCsv(name, rows) {
    var translated = rows.map(function (r) {
      return r.map(function (c) { return typeof c === "string" ? t(c) : c; });
    });
    downloadFile(name + ".csv", toCsv(translated), "text/csv;charset=utf-8");
    toast("تم تصدير " + name + ".csv");
  }
  function reportRange() {
    return { from: state.reportFrom || "", to: state.reportTo || "" };
  }
  function filtered(coll) {
    var r = reportRange();
    return Store.between(Store.all(coll), r.from, r.to);
  }
  function groupSum(rows, keyFn, valFn) {
    var map = {};
    rows.forEach(function (r) {
      var k = keyFn(r);
      map[k] = (map[k] || 0) + valFn(r);
    });
    return Object.keys(map).map(function (k) { return { key: k, value: map[k] }; })
      .sort(function (a, b) { return b.value - a.value; });
  }
  function reportSection(title, csvKey, inner) {
    return '<div style="margin-bottom:26px"><h3>' + title +
      ' <button class="btn btn-sm no-print" data-report-csv="' + csvKey + '">⬇️ تصدير CSV</button></h3>' + inner + "</div>";
  }
  function simpleTable(headers, rows) {
    if (!rows.length) return emptyHtml("لا توجد بيانات في الفترة المحددة");
    return '<div class="table-wrap"><table><thead><tr>' +
      headers.map(function (h) { return "<th>" + h + "</th>"; }).join("") + "</tr></thead><tbody>" +
      rows.map(function (r) {
        return "<tr>" + r.map(function (c) { return "<td>" + c + "</td>"; }).join("") + "</tr>";
      }).join("") + "</tbody></table></div>";
  }
  function reportsHtml() {
    var r = reportRange();
    var sales = filtered("sales"), purchases = filtered("purchases");
    var expenses = filtered("expenses"), revenues = filtered("revenues");
    var fees = filtered("fees"), attendance = filtered("attendance");
    var salesTotal = sum(sales, function (s) { return s.total; });
    var purchTotal = sum(purchases, function (s) { return s.total; });
    var expTotal = sum(expenses, function (s) { return s.amount; });
    var revTotal = sum(revenues, function (s) { return s.amount; });
    var feesTotal = sum(fees, function (s) { return s.amount; });
    var income = salesTotal + revTotal + feesTotal;
    var outgo = purchTotal + expTotal;
    var net = income - outgo;
    var margin = income ? Math.round(net / income * 100) : 0;
    var low = db.products.filter(function (p) { return p.stock <= 5; });
    var html = '<div class="card no-print"><h3>📑 فلترة التقارير بالفترة</h3><div class="toolbar" style="margin-bottom:0">' +
      '<div class="field" style="margin-bottom:0"><label>من تاريخ</label><input type="date" id="rep-from" value="' + esc(r.from) + '"></div>' +
      '<div class="field" style="margin-bottom:0"><label>إلى تاريخ</label><input type="date" id="rep-to" value="' + esc(r.to) + '"></div>' +
      '<button class="btn btn-primary btn-auto" id="rep-apply">تطبيق الفلتر</button>' +
      '<button class="btn btn-auto" id="rep-clear">عرض الكل</button>' +
      '<button class="btn btn-accent btn-auto" id="rep-print">🖨️ طباعة التقرير</button></div>' +
      '<p class="muted mt">' + (r.from || r.to ? "الفترة: " + (r.from || "البداية") + " ← " + (r.to || "اليوم") : "يتم عرض كل البيانات بدون فلترة تاريخ") + "</p></div>";
    html += '<div class="card print-area"><h3>📑 تقرير ' + esc(db.settings.companyName) + "</h3>";
    html += reportSection("💰 ملخص الأرباح", "profit",
      '<div class="kpis">' +
      kpiCard("🧾", money(salesTotal), "المبيعات") +
      kpiCard("🛒", money(purchTotal), "المشتريات") +
      kpiCard("📈", money(revTotal + feesTotal), "إيرادات ورسوم مدرسية") +
      kpiCard("📉", money(expTotal), "المصروفات") +
      kpiCard("💰", money(net), "صافي الربح (هامش " + margin + "%)") + "</div>");
    html += reportSection("🧾 تقرير المبيعات", "sales",
      '<p class="muted" style="margin-bottom:12px">عدد الفواتير: ' + sales.length +
      " • المدفوع: " + money(sum(sales.filter(function (s) { return s.status === "paid"; }), function (s) { return s.total; })) +
      " • المعلق: " + money(sum(sales.filter(function (s) { return s.status === "pending"; }), function (s) { return s.total; })) + "</p>" +
      simpleTable(["الرقم", "العميل", "التاريخ", "الإجمالي", "الحالة"], sales.map(function (s) {
        return ["<b>" + esc(s.number) + "</b>", esc(nameOf("customers", s.customerId)), esc(s.date), money(s.total), statusBadge(s.status)];
      })));
    var topProducts = {};
    sales.forEach(function (s) {
      s.items.forEach(function (i) {
        if (!topProducts[i.productId]) topProducts[i.productId] = { name: i.name, qty: 0, revenue: 0 };
        topProducts[i.productId].qty += i.qty;
        topProducts[i.productId].revenue += i.qty * i.price;
      });
    });
    var topList = Object.keys(topProducts).map(function (k) { return topProducts[k]; })
      .sort(function (a, b) { return b.revenue - a.revenue; }).slice(0, 8);
    html += reportSection("🏆 أفضل المنتجات مبيعاً", "top-products",
      simpleTable(["المنتج", "الكمية المباعة", "الإيراد"], topList.map(function (p) {
        return ["<b>" + esc(p.name) + "</b>", p.qty, money(p.revenue)];
      })));
    html += reportSection("🛒 تقرير المشتريات", "purchases",
      '<p class="muted" style="margin-bottom:12px">عدد الفواتير: ' + purchases.length +
      " • المدفوع: " + money(sum(purchases.filter(function (s) { return s.status === "paid"; }), function (s) { return s.total; })) +
      " • المعلق: " + money(sum(purchases.filter(function (s) { return s.status === "pending"; }), function (s) { return s.total; })) + "</p>" +
      simpleTable(["الرقم", "المورد", "التاريخ", "الإجمالي", "الحالة"], purchases.map(function (s) {
        return ["<b>" + esc(s.number) + "</b>", esc(nameOf("suppliers", s.supplierId)), esc(s.date), money(s.total), statusBadge(s.status)];
      })));
    html += reportSection("📦 تقرير المخزون والمنخفض", "inventory",
      '<p class="muted" style="margin-bottom:12px">قيمة المخزون بسعر التكلفة: <b>' + money(Store.totals().inventoryValue) +
      "</b> • منتجات منخفضة (5 أو أقل): <b>" + low.length + "</b></p>" +
      simpleTable(["المنتج", "SKU", "المخزون", "قيمة المخزون", "الحالة"], db.products.map(function (p) {
        return ["<b>" + esc(p.name) + "</b>", esc(p.sku), p.stock, money(p.stock * p.cost),
          p.stock <= 5 ? badge("منخفض — يحتاج طلب", "b-danger") : badge("متوفر", "b-ok")];
      })));
    var present = attendance.filter(function (a) { return a.status === "present"; }).length;
    var absent = attendance.filter(function (a) { return a.status === "absent"; }).length;
    var late = attendance.filter(function (a) { return a.status === "late"; }).length;
    var attTotal = attendance.length || 1;
    var payrollByMonth = groupSum(db.payroll, function (p) { return p.month; }, function (p) { return p.net; });
    html += reportSection("🕐 ملخص الحضور والرواتب", "hr",
      '<div class="kpis">' +
      kpiCard("✅", present + " (" + Math.round(present / attTotal * 100) + "%)", "حضور") +
      kpiCard("⏰", late + " (" + Math.round(late / attTotal * 100) + "%)", "تأخير") +
      kpiCard("❌", absent + " (" + Math.round(absent / attTotal * 100) + "%)", "غياب") +
      kpiCard("💵", money(Store.totals().payrollNet), "إجمالي صافي الرواتب") + "</div>" +
      '<div class="mt">' + simpleTable(["الشهر", "إجمالي صافي الرواتب", "عدد الموظفين"], payrollByMonth.map(function (m) {
        return [esc(m.key), money(m.value), db.payroll.filter(function (p) { return p.month === m.key; }).length];
      })) + "</div>");
    var feesByClass = db.classes.map(function (c) {
      var studs = db.students.filter(function (s) { return s.classId === c.id; });
      return {
        name: c.name, count: studs.length,
        total: sum(studs, function (s) { return s.feesTotal; }),
        paid: sum(studs, function (s) { return s.feesPaid; })
      };
    });
    var gradeBySubject = {};
    db.grades.forEach(function (g) {
      if (!gradeBySubject[g.subject]) gradeBySubject[g.subject] = { sum: 0, count: 0 };
      gradeBySubject[g.subject].sum += g.score / g.maxScore * 100;
      gradeBySubject[g.subject].count += 1;
    });
    var studentAvg = db.students.map(function (s) {
      var gs = db.grades.filter(function (g) { return g.studentId === s.id; });
      return { name: s.name, avg: gs.length ? Math.round(sum(gs, function (g) { return g.score / g.maxScore * 100; }) / gs.length) : 0 };
    }).sort(function (a, b) { return b.avg - a.avg; }).slice(0, 5);
    html += reportSection("🎓 ملخص رسوم ودرجات المدرسة", "school",
      simpleTable(["الفصل", "الطلاب", "إجمالي الرسوم", "المحصّل", "المتبقي", "نسبة التحصيل"], feesByClass.map(function (c) {
        var pct = c.total ? Math.round(c.paid / c.total * 100) : 0;
        return ["<b>" + esc(c.name) + "</b>", c.count, money(c.total), money(c.paid), money(c.total - c.paid),
          '<div class="progress"><i style="width:' + pct + '%"></i></div> ' + pct + "%"];
      })) +
      '<div class="row-flex mt"><div style="flex:1 1 300px"><h4 style="margin-bottom:10px">متوسط الدرجات حسب المادة</h4>' +
      simpleTable(["المادة", "المتوسط"], Object.keys(gradeBySubject).map(function (sub) {
        return [esc(sub), Math.round(gradeBySubject[sub].sum / gradeBySubject[sub].count) + "%"];
      })) + '</div><div style="flex:1 1 300px"><h4 style="margin-bottom:10px">أوائل الطلاب</h4>' +
      simpleTable(["الطالب", "المتوسط"], studentAvg.map(function (s) {
        return ["<b>" + esc(s.name) + "</b>", badge(s.avg + "%", "b-ok")];
      })) + "</div></div>");
    html += reportSection("📉 المصروفات حسب التصنيف", "expenses",
      simpleTable(["التصنيف", "الإجمالي"], groupSum(expenses, function (e) { return e.category; }, function (e) { return e.amount; })
        .map(function (g) { return [esc(g.key), money(g.value)]; })));
    html += reportSection("📈 الإيرادات حسب المصدر", "revenues",
      simpleTable(["المصدر", "الإجمالي"], groupSum(revenues, function (e) { return e.source; }, function (e) { return e.amount; })
        .map(function (g) { return [esc(g.key), money(g.value)]; })));
    var counts = [
      ["المنتجات", db.products.length], ["العملاء", db.customers.length], ["الموردون", db.suppliers.length],
      ["فواتير البيع", db.sales.length], ["فواتير الشراء", db.purchases.length], ["الموظفون", db.employees.length],
      ["الطلاب", db.students.length], ["المعلمون", db.teachers.length], ["المهام", db.tasks.length],
      ["المشاريع", db.projects.length]
    ];
    html += reportSection("🗂️ إجماليات الوحدات وتصدير البيانات", "modules",
      '<div class="kpis">' + counts.map(function (c) { return kpiCard("📌", c[1], c[0]); }).join("") + "</div>" +
      '<div class="toolbar no-print" style="margin-top:16px;margin-bottom:0">' +
      '<button class="btn" data-export="products">⬇️ منتجات CSV</button>' +
      '<button class="btn" data-export="customers">⬇️ عملاء CSV</button>' +
      '<button class="btn" data-export="invoices">⬇️ فواتير بيع CSV</button>' +
      '<button class="btn" data-export="employees">⬇️ موظفون CSV</button>' +
      '<button class="btn" data-export="students">⬇️ طلاب CSV</button></div>');
    return html + "</div>";
  }
  function reportCsv(key) {
    var sales = filtered("sales"), purchases = filtered("purchases");
    var expenses = filtered("expenses"), revenues = filtered("revenues");
    if (key === "profit") {
      var st = sum(sales, function (s) { return s.total; });
      var pt = sum(purchases, function (s) { return s.total; });
      var et = sum(expenses, function (s) { return s.amount; });
      var rt = sum(revenues, function (s) { return s.amount; });
      var ft = sum(filtered("fees"), function (s) { return s.amount; });
      exportCsv("profit-summary", [["البند", "القيمة"], ["المبيعات", st], ["المشتريات", pt],
        ["إيرادات", rt], ["رسوم مدرسية محصلة", ft], ["مصروفات", et], ["صافي الربح", st + rt + ft - pt - et]]);
    } else if (key === "sales") {
      exportCsv("sales-report", [["الرقم", "العميل", "التاريخ", "المجموع الفرعي", "الخصم", "الضريبة", "الإجمالي", "الحالة"]]
        .concat(sales.map(function (s) {
          return [s.number, nameOf("customers", s.customerId), s.date, s.subtotal, s.discount, s.tax, s.total, s.status];
        })));
    } else if (key === "purchases") {
      exportCsv("purchases-report", [["الرقم", "المورد", "التاريخ", "الإجمالي", "الحالة"]]
        .concat(purchases.map(function (s) {
          return [s.number, nameOf("suppliers", s.supplierId), s.date, s.total, s.status];
        })));
    } else if (key === "inventory") {
      exportCsv("inventory-report", [["المنتج", "SKU", "التصنيف", "المخزن", "المخزون", "التكلفة", "سعر البيع", "قيمة المخزون", "الحالة"]]
        .concat(db.products.map(function (p) {
          return [p.name, p.sku, nameOf("categories", p.categoryId), nameOf("warehouses", p.warehouseId),
            p.stock, p.cost, p.price, p.stock * p.cost, p.stock <= 5 ? "منخفض" : "متوفر"];
        })));
    } else if (key === "top-products") {
      var map = {};
      sales.forEach(function (s) {
        s.items.forEach(function (i) {
          if (!map[i.productId]) map[i.productId] = [i.name, 0, 0];
          map[i.productId][1] += i.qty;
          map[i.productId][2] += i.qty * i.price;
        });
      });
      exportCsv("top-products", [["المنتج", "الكمية", "الإيراد"]]
        .concat(Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return b[2] - a[2]; })));
    } else if (key === "hr") {
      exportCsv("attendance-payroll", [["النوع", "الاسم/الشهر", "التاريخ", "الحالة/الصافي"]]
        .concat(filtered("attendance").map(function (a) {
          return ["حضور", nameOf("employees", a.employeeId), a.date, a.status];
        }))
        .concat(db.payroll.map(function (p) {
          return ["راتب", nameOf("employees", p.employeeId), p.month, p.net];
        })));
    } else if (key === "school") {
      exportCsv("school-report", [["الطالب", "الفصل", "ولي الأمر", "الهاتف", "الرسوم", "المدفوع", "المتبقي", "الحالة"]]
        .concat(db.students.map(function (s) {
          return [s.name, nameOf("classes", s.classId), s.guardian, s.phone, s.feesTotal, s.feesPaid, s.feesTotal - s.feesPaid, s.feesStatus];
        }))
        .concat([[], ["الطالب", "المادة", "الدرجة", "القصوى", "الفصل الدراسي"]])
        .concat(db.grades.map(function (g) {
          return [nameOf("students", g.studentId), g.subject, g.score, g.maxScore, g.term];
        })));
    } else if (key === "expenses") {
      exportCsv("expenses-report", [["البيان", "التصنيف", "المبلغ", "التاريخ"]]
        .concat(expenses.map(function (e) { return [e.title, e.category, e.amount, e.date]; })));
    } else if (key === "revenues") {
      exportCsv("revenues-report", [["البيان", "المصدر", "المبلغ", "التاريخ"]]
        .concat(revenues.map(function (e) { return [e.title, e.source, e.amount, e.date]; })));
    } else if (key === "modules") {
      exportCsv("modules-summary", [["الوحدة", "العدد"],
        ["المنتجات", db.products.length], ["العملاء", db.customers.length], ["الموردون", db.suppliers.length],
        ["فواتير البيع", db.sales.length], ["فواتير الشراء", db.purchases.length], ["الموظفون", db.employees.length],
        ["الطلاب", db.students.length], ["المعلمون", db.teachers.length]]);
    }
  }
  function bindReports() {
    document.getElementById("rep-apply").addEventListener("click", function () {
      state.reportFrom = document.getElementById("rep-from").value;
      state.reportTo = document.getElementById("rep-to").value;
      if (state.reportFrom && state.reportTo && state.reportFrom > state.reportTo) {
        toast("تاريخ البداية يجب أن يكون قبل تاريخ النهاية", true);
        return;
      }
      refreshContent();
      toast("تم تطبيق فلتر الفترة");
    });
    document.getElementById("rep-clear").addEventListener("click", function () {
      state.reportFrom = ""; state.reportTo = "";
      refreshContent();
    });
    document.getElementById("rep-print").addEventListener("click", function () {
      document.body.classList.add("print-report");
      window.print();
      setTimeout(function () { document.body.classList.remove("print-report"); }, 600);
    });
    document.querySelectorAll("[data-report-csv]").forEach(function (b) {
      b.addEventListener("click", function () { reportCsv(b.dataset.reportCsv); });
    });
    document.querySelectorAll("[data-export]").forEach(function (b) {
      b.addEventListener("click", function () {
        var kind = b.dataset.export;
        if (kind === "products") {
          exportCsv("products", [["المنتج", "SKU", "التصنيف", "سعر البيع", "التكلفة", "المخزون", "المخزن"]]
            .concat(db.products.map(function (p) {
              return [p.name, p.sku, nameOf("categories", p.categoryId), p.price, p.cost, p.stock, nameOf("warehouses", p.warehouseId)];
            })));
        } else if (kind === "customers") {
          exportCsv("customers", [["الاسم", "الشركة", "الهاتف", "البريد", "المدينة"]]
            .concat(db.customers.map(function (c) { return [c.name, c.company, c.phone, c.email, c.city]; })));
        } else if (kind === "invoices") {
          exportCsv("sales-invoices", [["الرقم", "العميل", "التاريخ", "الإجمالي", "الحالة"]]
            .concat(filtered("sales").map(function (s) {
              return [s.number, nameOf("customers", s.customerId), s.date, s.total, s.status];
            })));
        } else if (kind === "employees") {
          exportCsv("employees", [["الاسم", "القسم", "المسمى", "الراتب", "تاريخ التعيين", "الحالة", "الهاتف", "البريد"]]
            .concat(db.employees.map(function (e) {
              return [e.name, nameOf("departments", e.departmentId), e.position, e.salary, e.hireDate, e.status, e.phone, e.email];
            })));
        } else if (kind === "students") {
          exportCsv("students", [["الاسم", "الفصل", "ولي الأمر", "الهاتف", "الرسوم", "المدفوع", "الحالة"]]
            .concat(db.students.map(function (s) {
              return [s.name, nameOf("classes", s.classId), s.guardian, s.phone, s.feesTotal, s.feesPaid, s.feesStatus];
            })));
        }
      });
    });
  }

  var MODULE_LABELS = {
    dashboard: "لوحة التحكم", products: "المنتجات", categories: "التصنيفات", warehouses: "المخازن",
    stockMovements: "حركات المخزون", customers: "العملاء", sales: "فواتير البيع", suppliers: "الموردون",
    purchases: "فواتير الشراء", employees: "الموظفون", departments: "الأقسام", attendance: "الحضور",
    payroll: "الرواتب", tasks: "المهام", projects: "المشاريع", students: "الطلاب", teachers: "المعلمون",
    classes: "الفصول", grades: "الدرجات", fees: "مدفوعات الرسوم", expenses: "المصروفات",
    revenues: "الإيرادات", reports: "التقارير", users: "المستخدمون", settings: "الإعدادات", activity: "الأنشطة"
  };
  function platformHtml() {
    var rows = companies.filter(function (c) { return rowMatches(c, state.search); });
    var html = '<div class="kpis">' +
      kpiCard("🏢", companies.length, "إجمالي الشركات") +
      kpiCard("✅", companies.filter(function (c) { return c.subscriptionStatus === "active"; }).length, "شركات نشطة") +
      kpiCard("🧪", companies.filter(function (c) { return c.subscriptionStatus === "trial"; }).length, "شركات تجريبية") +
      kpiCard("⛔", companies.filter(function (c) { return c.subscriptionStatus === "suspended"; }).length, "شركات موقوفة") +
      kpiCard("🔐", companies.reduce(function (a, c) { return a + ((c.stats && c.stats.users) || 0); }, 0), "إجمالي المستخدمين") +
      "</div>";
    html += '<div class="card"><div class="toolbar">' +
      '<div class="grow"><input id="platform-search" placeholder="🔍 ابحث في الشركات..." value="' + esc(state.search) + '"></div>' +
      '<button class="btn btn-primary btn-auto" id="company-add">➕ إضافة شركة</button></div>';
    if (!rows.length) {
      html += emptyHtml("لا توجد بيانات مطابقة — أضف أول شركة");
    } else {
      html += '<div class="table-wrap"><table><thead><tr><th>الشركة</th><th>النشاط</th><th>الباقة</th>' +
        '<th>حالة الاشتراك</th><th>المستخدمون / المقاعد</th><th>انتهاء الاشتراك</th><th>إجراءات</th></tr></thead><tbody>' +
        rows.map(function (c) {
          var logo = c.logo ? '<span class="company-logo"><img src="' + c.logo + '" alt=""></span>'
            : '<span class="company-logo" style="background:' + esc(c.primaryColor || "#14b8a6") + '">' + esc(c.name.charAt(0)) + "</span>";
          return "<tr><td><div class=\"company-cell\">" + logo + "<span><b>" + esc(c.name) + "</b><small>" + esc(c.slug || "") + "</small></span></div></td>" +
            "<td>" + statusBadge(c.activity) + "</td><td>" + statusBadge(c.plan) + "</td>" +
            "<td>" + statusBadge(c.subscriptionStatus) + "</td>" +
            "<td>" + ((c.stats && c.stats.users) || 0) + " / " + (c.seatLimit || 0) + "</td>" +
            "<td>" + esc(c.subscriptionEndsAt || "—") + "</td>" +
            '<td><div class="actions"><button class="btn btn-sm" data-company-edit="' + c.id + '">✏️ تعديل</button>' +
            (c.subscriptionStatus === "suspended"
              ? '<button class="btn btn-sm btn-accent" data-company-activate="' + c.id + '">تفعيل</button>'
              : '<button class="btn btn-sm btn-danger" data-company-suspend="' + c.id + '">إيقاف</button>') +
            '<button class="btn btn-sm btn-danger" data-company-del="' + c.id + '">🗑️ حذف</button>' +
            "</div></td></tr>";
        }).join("") + "</tbody></table></div>";
      html += '<p class="muted mt">عدد السجلات: ' + rows.length + "</p>";
    }
    return html + "</div>";
  }
  function bindPlatform() {
    var search = document.getElementById("platform-search");
    if (search) search.addEventListener("input", function () {
      state.search = search.value;
      var pos = search.selectionStart;
      refreshContent();
      var again = document.getElementById("platform-search");
      if (again) { again.focus(); again.setSelectionRange(pos, pos); }
    });
    var add = document.getElementById("company-add");
    if (add) add.addEventListener("click", function () { openCompanyForm(null); });
    document.querySelectorAll("[data-company-edit]").forEach(function (b) {
      b.addEventListener("click", function () {
        openCompanyForm(companies.find(function (c) { return c.id === b.dataset.companyEdit; }));
      });
    });
    document.querySelectorAll("[data-company-suspend]").forEach(function (b) {
      b.addEventListener("click", function () { setCompanyStatus(b.dataset.companySuspend, "suspended"); });
    });
    document.querySelectorAll("[data-company-activate]").forEach(function (b) {
      b.addEventListener("click", function () { setCompanyStatus(b.dataset.companyActivate, "active"); });
    });
    document.querySelectorAll("[data-company-del]").forEach(function (b) {
      b.addEventListener("click", function () {
        confirmDeleteCompany(companies.find(function (c) { return c.id === b.dataset.companyDel; }));
      });
    });
  }
  function setCompanyStatus(id, status) {
    window.ERP_API.updateCompany(id, { subscriptionStatus: status }).then(function () {
      return reloadDb();
    }).then(function () {
      refreshContent();
      toast(status === "suspended" ? "تم إيقاف الشركة" : "تم تفعيل الشركة");
    }).catch(function (e) { toast(e.message, true); });
  }
  function confirmDeleteCompany(c) {
    if (!c) return;
    openModal(modalHead("حذف الشركة") +
      "<p><b>" + esc(c.name) + "</b></p><p>سيتم حذف الشركة وكل بياناتها ومستخدميها نهائياً. هل أنت متأكد؟</p>" +
      '<div class="modal-foot"><button class="btn btn-danger" id="confirm-company-del">🗑️ نعم، احذف</button>' +
      '<button class="btn" data-close>إلغاء</button></div>');
    document.querySelectorAll("[data-close]").forEach(function (b) { b.addEventListener("click", closeModal); });
    document.getElementById("confirm-company-del").addEventListener("click", function () {
      window.ERP_API.deleteCompany(c.id).then(function () {
        return reloadDb();
      }).then(function () {
        closeModal();
        refreshContent();
        toast("تم حذف الشركة بنجاح");
      }).catch(function (e) { toast(e.message, true); });
    });
  }
  function openCompanyForm(c) {
    var isNew = !c;
    var enabled = c && c.enabledModules ? c.enabledModules : [];
    var moduleChecks = Object.keys(MODULE_LABELS).map(function (m) {
      return '<label class="check-item"><input type="checkbox" name="enabledModules" value="' + m + '"' +
        (!isNew && enabled.indexOf(m) >= 0 ? " checked" : "") + "> " + MODULE_LABELS[m] + "</label>";
    }).join("");
    var logoData = c && c.logo ? c.logo : "";
    openModal(modalHead(isNew ? "إضافة شركة" : "تعديل شركة") +
      '<div class="err" id="form-err"></div><form id="company-form"><div class="form-flex">' +
      '<div class="field"><label>اسم الشركة *</label><input name="name" required value="' + esc(c ? c.name : "") + '"></div>' +
      '<div class="field"><label>رابط الشركة (slug)</label><input name="slug" value="' + esc(c ? c.slug || "" : "") + '" placeholder="my-company"></div>' +
      '<div class="field"><label>النشاط</label><select name="activity">' +
      [["trade", "تجارة"], ["services", "خدمات"], ["school", "مدرسة"], ["all", "كل الأنشطة"]].map(function (o) {
        return '<option value="' + o[0] + '"' + (c && c.activity === o[0] ? " selected" : "") + ">" + o[1] + "</option>";
      }).join("") + "</select></div>" +
      '<div class="field"><label>الباقة</label><select name="plan">' +
      [["free", "مجانية"], ["basic", "أساسية"], ["pro", "احترافية"], ["enterprise", "مؤسسات"]].map(function (o) {
        return '<option value="' + o[0] + '"' + (c && c.plan === o[0] ? " selected" : "") + ">" + o[1] + "</option>";
      }).join("") + "</select></div>" +
      '<div class="field"><label>حد المقاعد</label><input type="number" name="seatLimit" min="1" value="' + (c ? c.seatLimit || 10 : 10) + '"></div>' +
      '<div class="field"><label>حالة الاشتراك</label><select name="subscriptionStatus">' +
      [["trial", "تجريبي"], ["active", "نشط"], ["suspended", "موقوف"], ["expired", "منتهي"]].map(function (o) {
        return '<option value="' + o[0] + '"' + (c && c.subscriptionStatus === o[0] ? " selected" : "") + ">" + o[1] + "</option>";
      }).join("") + "</select></div>" +
      '<div class="field"><label>انتهاء الاشتراك</label><input type="date" name="subscriptionEndsAt" value="' + esc(c ? c.subscriptionEndsAt || "" : "") + '"></div>' +
      '<div class="field"><label>العملة</label><input name="currency" value="' + esc(c ? c.currency || "EGP" : "EGP") + '"></div>' +
      '<div class="field"><label>اللون الأساسي</label><input type="color" name="primaryColor" value="' + esc(c && c.primaryColor ? c.primaryColor : "#14b8a6") + '"></div>' +
      '<div class="field"><label>بريد الشركة</label><input type="email" name="email" value="' + esc(c ? c.email || "" : "") + '"></div>' +
      '<div class="field"><label>هاتف الشركة</label><input name="phone" value="' + esc(c ? c.phone || "" : "") + '"></div>' +
      '<div class="field"><label>العنوان</label><input name="address" value="' + esc(c ? c.address || "" : "") + '"></div>' +
      '<div class="field full"><label>شعار الشركة</label><div class="profile-photo-row"><span id="company-logo-preview">' +
      (logoData ? '<span class="company-logo company-logo-lg"><img src="' + logoData + '" alt=""></span>' : '<span class="company-logo company-logo-lg">ERP</span>') +
      '</span><div><label class="btn btn-sm" style="margin:0">اختيار شعار<input type="file" id="company-logo" accept="image/*" hidden></label> ' +
      '<button type="button" class="btn btn-sm btn-danger" id="company-logo-remove">إزالة الشعار</button></div></div></div>' +
      '<div class="field full"><label>الموديولات المفعلة</label><div class="check-flex">' + moduleChecks + "</div></div>" +
      (isNew
        ? '<div class="field"><label>اسم مدير الشركة</label><input name="adminName" required></div>' +
          '<div class="field"><label>بريد مدير الشركة *</label><input type="email" name="adminEmail" required></div>' +
          '<div class="field"><label>كلمة مرور مدير الشركة *</label><input type="password" name="adminPassword" required></div>'
        : "") +
      '</div><div class="modal-foot"><button type="submit" class="btn btn-primary">💾 حفظ</button>' +
      '<button type="button" class="btn" data-close>إلغاء</button></div></form>', true);
    document.querySelectorAll("[data-close]").forEach(function (b) { b.addEventListener("click", closeModal); });
    var logoInput = document.getElementById("company-logo");
    logoInput.addEventListener("change", function () {
      var file = logoInput.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          var canvas = document.createElement("canvas");
          canvas.width = 256; canvas.height = 256;
          var ctx = canvas.getContext("2d");
          var side = Math.min(img.width, img.height);
          ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 256, 256);
          logoData = canvas.toDataURL("image/jpeg", 0.82);
          document.getElementById("company-logo-preview").innerHTML =
            '<span class="company-logo company-logo-lg"><img src="' + logoData + '" alt=""></span>';
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
    document.getElementById("company-logo-remove").addEventListener("click", function () {
      logoData = "";
      document.getElementById("company-logo-preview").innerHTML = '<span class="company-logo company-logo-lg">ERP</span>';
    });
    document.getElementById("company-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var form = e.target;
      var checked = Array.prototype.slice.call(form.querySelectorAll('[name="enabledModules"]:checked'))
        .map(function (input) { return input.value; });
      var payload = {
        name: form.name.value.trim(), slug: form.slug.value.trim(), activity: form.activity.value,
        plan: form.plan.value, seatLimit: Number(form.seatLimit.value) || 10,
        subscriptionStatus: form.subscriptionStatus.value, subscriptionEndsAt: form.subscriptionEndsAt.value,
        currency: form.currency.value.trim() || "EGP", primaryColor: form.primaryColor.value,
        email: form.email.value.trim(), phone: form.phone.value.trim(), address: form.address.value.trim(),
        logo: logoData
      };
      if (checked.length) payload.enabledModules = checked;
      if (isNew) {
        payload.adminName = form.adminName.value.trim();
        payload.adminEmail = form.adminEmail.value.trim();
        payload.adminPassword = form.adminPassword.value;
      }
      var promise = isNew ? window.ERP_API.createCompany(payload) : window.ERP_API.updateCompany(c.id, payload);
      promise.then(function () {
        return reloadDb();
      }).then(function () {
        closeModal();
        refreshContent();
        toast("تم حفظ الشركة بنجاح ✅");
      }).catch(function (err) {
        var box = document.getElementById("form-err");
        if (box) { box.textContent = err.message; box.classList.add("show"); }
        toast(err.message, true);
      });
    });
  }
  function settingsHtml() {
    var s = db.settings;
    var logoData = s.logo || (company && company.logo) || "";
    return '<div class="row-flex"><div class="card"><h3>⚙️ إعدادات الشركة</h3>' +
      '<p class="muted">بيانات الشركة والبراند</p>' +
      (company ? '<p class="muted">' + statusBadge(company.activity) + " " + statusBadge(company.plan) + " " +
        statusBadge(company.subscriptionStatus) + " • " + ((company.stats && company.stats.users) || db.users.length) +
        " / " + (company.seatLimit || 0) + " " + t("المقاعد") + "</p>" : "") +
      '<p class="muted">النشاط والباقة والاشتراك يديرها مالك المنصة</p>' +
      '<form id="settings-form"><div class="form-flex">' +
      '<div class="field full"><label>اسم الشركة</label><input name="companyName" value="' + esc(s.companyName) + '" required></div>' +
      '<div class="field"><label>العملة</label><input name="currency" value="' + esc(s.currency) + '" required></div>' +
      '<div class="field"><label>نسبة الضريبة الافتراضية %</label><input type="number" name="taxRate" min="0" step="any" value="' + s.taxRate + '"></div>' +
      '<div class="field"><label>رقم واتساب الشركة</label><input name="whatsapp" value="' + esc(s.whatsapp || "") + '" placeholder="+201234567890"></div>' +
      '<div class="field"><label>اللون الأساسي</label><input type="color" name="primaryColor" value="' + esc(s.primaryColor || "#14b8a6") + '"></div>' +
      '<div class="field"><label>المظهر</label><select name="theme">' +
      '<option value="dark"' + (s.theme === "dark" ? " selected" : "") + '>داكن 🌙</option>' +
      '<option value="light"' + (s.theme === "light" ? " selected" : "") + '>فاتح ☀️</option></select></div>' +
      '<div class="field full"><label>شعار الشركة</label><div class="profile-photo-row"><span id="settings-logo-preview">' +
      (logoData ? '<span class="company-logo company-logo-lg"><img src="' + logoData + '" alt=""></span>' : '<span class="company-logo company-logo-lg">' + esc(s.companyName.charAt(0)) + "</span>") +
      '</span><div><label class="btn btn-sm" style="margin:0">اختيار شعار<input type="file" id="settings-logo" accept="image/*" hidden></label> ' +
      '<button type="button" class="btn btn-sm btn-danger" id="settings-logo-remove">إزالة الشعار</button></div></div></div>' +
      '</div><div class="modal-foot"><button type="submit" class="btn btn-primary">💾 حفظ الإعدادات</button></div></form></div>' +
      '<div class="card"><h3>🗄️ البيانات والنسخ الاحتياطي</h3>' +
      '<div class="list-simple">' +
      '<div class="list-item"><span><b>تصدير نسخة احتياطية JSON</b><small>كل بيانات النظام في ملف واحد</small></span>' +
      '<button class="btn btn-sm" id="export-json">⬇️ تصدير</button></div>' +
      '<div class="list-item"><span><b>استيراد نسخة احتياطية</b><small>استبدال البيانات الحالية بملف JSON</small></span>' +
      '<label class="btn btn-sm" style="margin:0">⬆️ استيراد<input type="file" id="import-json" accept=".json,application/json" hidden></label></div>' +
      '<div class="list-item"><span><b>إعادة تعيين البيانات التجريبية</b><small>حذف كل التعديلات والعودة للبيانات الافتراضية</small></span>' +
      '<button class="btn btn-sm btn-danger" id="reset-data">🔄 إعادة تعيين</button></div>' +
      "</div></div></div>";
  }
  function bindSettings() {
    var logoData = db.settings.logo || (company && company.logo) || "";
    var logoInput = document.getElementById("settings-logo");
    if (logoInput) logoInput.addEventListener("change", function () {
      var file = logoInput.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          var canvas = document.createElement("canvas");
          canvas.width = 256; canvas.height = 256;
          var ctx = canvas.getContext("2d");
          var side = Math.min(img.width, img.height);
          ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 256, 256);
          logoData = canvas.toDataURL("image/jpeg", 0.82);
          document.getElementById("settings-logo-preview").innerHTML =
            '<span class="company-logo company-logo-lg"><img src="' + logoData + '" alt=""></span>';
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
    var logoRemove = document.getElementById("settings-logo-remove");
    if (logoRemove) logoRemove.addEventListener("click", function () {
      logoData = "";
      document.getElementById("settings-logo-preview").innerHTML = '<span class="company-logo company-logo-lg">ERP</span>';
    });
    document.getElementById("settings-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var form = e.target;
      db.settings.companyName = form.companyName.value.trim() || db.settings.companyName;
      db.settings.currency = form.currency.value.trim() || "EGP";
      db.settings.taxRate = Number(form.taxRate.value) || 0;
      db.settings.theme = form.theme.value;
      db.settings.whatsapp = form.whatsapp.value.trim();
      db.settings.primaryColor = form.primaryColor.value;
      db.settings.logo = logoData;
      window.ERP_API.saveSettings(db.settings).then(function () {
        return reloadDb();
      }).then(function () {
        render();
        toast("تم حفظ الإعدادات ✅");
      }).catch(function (e) { toast(e.message, true); });
    });
    document.getElementById("export-json").addEventListener("click", function () {
      var backup = JSON.parse(JSON.stringify(db));
      backup.users = (backup.users || []).map(function (u) {
        return { id: u.id, name: u.name, email: u.email, role: u.role, phone: u.phone || "", title: u.title || "", department: u.department || "" };
      });
      downloadFile("erp-backup-" + today() + ".json", JSON.stringify(backup, null, 2), "application/json");
      toast("تم تصدير النسخة الاحتياطية");
    });
    document.getElementById("import-json").addEventListener("change", function (e) {
      var file = e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        var parsed = null;
        try {
          parsed = JSON.parse(reader.result);
          if (!parsed || !parsed.products || !parsed.settings) throw new Error("bad");
        } catch (err) {
          toast("ملف غير صالح — تأكد أنه نسخة احتياطية من النظام", true);
          return;
        }
        window.ERP_API.importData(parsed).then(function () {
          return reloadDb();
        }).then(function () {
          render();
          toast("تم استيراد البيانات بنجاح ✅");
        }).catch(function (err) { toast(err.message, true); });
      };
      reader.readAsText(file);
    });
    document.getElementById("reset-data").addEventListener("click", function () {
      openModal(modalHead("إعادة تعيين البيانات") +
        "<p>سيتم حذف كل البيانات الحالية والعودة للبيانات التجريبية الافتراضية. هل أنت متأكد؟</p>" +
        '<div class="modal-foot"><button class="btn btn-danger" id="confirm-reset">🔄 نعم، إعادة تعيين</button>' +
        '<button class="btn" data-close>إلغاء</button></div>');
      document.querySelectorAll("[data-close]").forEach(function (b) { b.addEventListener("click", closeModal); });
      document.getElementById("confirm-reset").addEventListener("click", function () {
        window.ERP_API.reset().then(function () {
          return reloadDb();
        }).then(function () {
          closeModal();
          render();
          toast("تمت إعادة تعيين البيانات التجريبية");
        }).catch(function (e) { toast(e.message, true); });
      });
    });
  }
  applyLang();
  var resetMatch = window.location.search.match(/[?&]reset=([^&]+)/);
  if (resetMatch) {
    state.resetToken = decodeURIComponent(resetMatch[1]);
    state.authView = "reset";
    window.ERP_API.setToken("");
  }
  render();
  window.ERP_API.publicSettings().then(function (data) {
    if (data && data.settings) db.settings = data.settings;
  }).catch(function () { return null; }).then(function () {
    if (!window.ERP_API.token() || state.authView === "reset") {
      booting = false;
      render();
      return null;
    }
    return window.ERP_API.me().then(function (data) {
      session = { user: data.user };
      company = data.company || null;
      permissions = data.permissions || {};
      state.page = data.user.role === "superadmin" ? "platform" : "dashboard";
      return reloadDb();
    }).then(function () {
      booting = false;
      render();
    }).catch(function () {
      session = null;
      window.ERP_API.setToken("");
      booting = false;
      render();
    });
  });
})();
