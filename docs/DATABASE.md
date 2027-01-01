# Database Documentation

MongoDB Atlas, database name `erp-system`, accessed through Mongoose (`backend/src/models.js`).

Every document uses a string `_id` that the API exposes as `id` (for example `prd-1009`, `u-admin`), so frontend references stay readable. Schemas declare the fields below and allow extra fields (`strict: false`) so the system can grow without migrations. `createdAt`/`updatedAt` timestamps are stored but not returned by the API.

## Collections and fields

### users (User)
`name`, `email` (unique by application rule), `passwordHash` (bcrypt, never returned), `role` (`admin` | `manager` | `employee` | `teacher`), `phone` (WhatsApp number), `avatar` (resized image data URL, about 200 KB max), `title` (job title), `department`, `resetTokenHash` (SHA-256 hash of the password reset token, never returned), `resetTokenExpires` (epoch milliseconds, never returned).

### settings (Setting)
Singleton document `_id: "settings"`: `companyName`, `currency`, `taxRate`, `theme` (`dark` | `light`), `whatsapp` (company WhatsApp number used by the profile menu contact button).

### categories (Category)
`name`.

### warehouses (Warehouse)
`name`, `location`, `manager`.

### products (Product)
`name`, `sku`, `categoryId` -> categories, `price` (sale), `cost` (purchase), `stock`, `warehouseId` -> warehouses.

### stockMovements (StockMovement)
`productId` -> products, `type` (`بيع` | `شراء` | `تسوية`), `qty` (signed), `date` (YYYY-MM-DD), `ref` (invoice number or `ADJ`), `note`. Written automatically by invoice operations and manual adjustments.

### customers (Customer)
`name`, `company`, `phone`, `email`, `city`, `balance` (pending sales total owed, maintained by the server).

### sales (SalesInvoice)
`number`, `customerId` -> customers, `date`, `items[]` (`productId`, `name`, `qty`, `price`), `discount`, `taxRate`, `subtotal`, `tax`, `total` (server-computed), `status` (`paid` | `pending`).

### suppliers (Supplier)
`name`, `contact`, `phone`, `email`, `city`, `balance` (pending purchases total owed).

### purchases (PurchaseInvoice)
`number`, `supplierId` -> suppliers, `date`, `items[]`, `discount`, `taxRate`, `subtotal`, `tax`, `total`, `status`.

### departments (Department)
`name`.

### employees (Employee)
`name`, `departmentId` -> departments, `position`, `salary`, `hireDate`, `status` (`active` | `onleave` | `inactive`), `phone`, `email`.

### attendance (Attendance)
`employeeId` -> employees, `date`, `checkIn`, `checkOut`, `status` (`present` | `absent` | `late`).

### payroll (Payroll)
`employeeId` -> employees, `month` (YYYY-MM), `base`, `bonus`, `deductions`, `net` (server-computed).

### projects (Project)
`name`, `client`, `status` (`todo` | `doing` | `done`), `startDate`, `endDate`.

### tasks (Task)
`title`, `assigneeId` -> employees, `projectId` -> projects (may be empty), `status`, `dueDate`.

### classes (ClassRoom)
`name`, `grade`, `capacity`.

### students (Student)
`name`, `classId` -> classes, `guardian`, `phone`, `feesTotal`, `feesPaid` (maintained by fee payments), `feesStatus` (`paid` | `partial` | `unpaid`, server-computed).

### teachers (Teacher)
`name`, `subject`, `salary`, `phone`.

### grades (Grade)
`studentId` -> students, `subject`, `score`, `maxScore`, `term`.

### fees (FeePayment)
`studentId` -> students, `amount`, `date`, `method` (`نقدي` | `تحويل بنكي` | `بطاقة`).

### expenses (Expense)
`title`, `category`, `amount`, `date`.

### revenues (Revenue)
`title`, `source`, `amount`, `date`.

### activity (ActivityLog)
`text`, `date`, `user`. Written by the frontend after important actions; also the audit trail future AI features can read.

## Relations summary

- Product belongs to a category and a warehouse; stock movements track every stock change.
- Sales invoice belongs to a customer and embeds its items; purchase invoice belongs to a supplier.
- Employee belongs to a department; attendance and payroll belong to an employee.
- Task belongs to an employee and optionally a project.
- Student belongs to a class; grades and fee payments belong to a student.

## Seeding

On the first database connection, if the `users` collection is empty, the backend seeds the full Arabic demo dataset from `backend/src/seedData.js` (demo users with hashed passwords, products, customers, invoices dated relative to seed day, employees, attendance, payroll, students, grades, fees, accounting entries). Seeding is idempotent: it never runs again while users exist. `POST /api/admin/reset` (admin) wipes and reseeds on demand, and `node backend/seed.js --reset` does the same from the command line.
