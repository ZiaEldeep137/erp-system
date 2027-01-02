# Database Documentation

MongoDB Atlas, database name `erp-system`, accessed through Mongoose (`backend/src/models.js`).

Multi-tenant: every business document, user, setting, and activity entry carries an indexed `companyId`; the `companies` collection holds one document per tenant. The superadmin user is the only user with an empty `companyId`. Every document uses a string `_id` that the API exposes as `id` (for example `prd-1009`, `u-admin`), so frontend references stay readable. Schemas declare the fields below and allow extra fields (`strict: false`) so the system can grow without migrations. `createdAt`/`updatedAt` timestamps are stored but not returned by the API.

## Collections and fields

### companies (Company)
One document per tenant: `name`, `slug` (unique, sparse index), `logo` (image data URL, capped about 200 KB), `primaryColor`, `activity` (`trade` | `services` | `school` | `all`), `enabledModules[]` (defaults by activity, editable by superadmin), `plan` (`free` | `basic` | `pro` | `enterprise`), `seatLimit`, `subscriptionStatus` (`trial` | `active` | `suspended` | `expired`), `subscriptionEndsAt` (YYYY-MM-DD), `currency`, `phone`, `email`, `address`, `createdBy`.

### users (User)
`companyId` (empty only for superadmin), `name`, `email` (unique across the platform, sparse index), `passwordHash` (bcrypt, never returned), `role` (`superadmin` | `admin` | `manager` | `hr` | `accountant` | `sales` | `warehouse` | `teacher` | `employee`), `phone` (WhatsApp number), `avatar` (resized image data URL, about 200 KB max), `title` (job title), `department`, `resetTokenHash` (SHA-256 hash of the password reset token, never returned), `resetTokenExpires` (epoch milliseconds, never returned).

### settings (Setting)
One document per company, `_id` equal to the `companyId`: `companyId`, `companyName`, `currency`, `taxRate`, `theme` (`dark` | `light`), `whatsapp`, `logo`, `primaryColor`. Branding fields stay in sync with the company document both ways.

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
`title`, `category` (required — decides the expense account), `amount`, `date`, `paymentMethod`, `accountCode` (optional explicit direction).

### revenues (Revenue)
`title`, `source` (required — where the revenue came from; decides the revenue account), `amount`, `date`, `paymentMethod`, `accountCode` (optional explicit direction).

### accounts (Account)
Per-company chart of accounts: `code` (unique per company), `nameAr`, `nameEn`, `name`, `type` (`asset` | `liability` | `equity` | `revenue` | `expense`), `normalBalance` (`debit` | `credit`), `isSystem`. Default chart (1010 cash, 1020 bank, 1030 receivables, 1040 inventory, 1050 VAT receivable, 2010 payables, 2020 VAT payable, 2030 salaries payable, 2040 loans, 3010 capital, 3020 retained earnings, 4010 sales revenue, 4020 service revenue, 4030 fees revenue, 4040 other revenue, 4050 discounts allowed, 4060 discounts received, 5010 COGS, 5020 salaries, 5030 rent, 5040 utilities, 5050 marketing, 5060 inventory adjustment, 5090 other expenses) is seeded per company and editable by accountant/admin/manager.

### journalEntries (JournalEntry)
Double-entry journal: `number` (JE-#####), `date`, `description`, `direction` (Arabic من ح/ ... إلى ح/ ...), `sourceType`, `sourceId`, `sourceRef`, `manual`, `lines[{accountCode, accountNameAr, accountNameEn, debit, credit, memo}]`, `totalDebit`, `totalCredit` (always equal), `createdBy`. Automatic entries are regenerated when their source document changes and removed when it is deleted.

### activity (ActivityLog)
`text`, `date`, `user`. Written by the frontend after important actions; also the audit trail future AI features can read.

All collections below also carry `companyId` (indexed). References (`categoryId`, `customerId`, `studentId`, ...) are only valid inside the same company; the API rejects cross-tenant references.

## Relations summary

- Every record belongs to exactly one company; settings are per company; the superadmin belongs to none.
- Product belongs to a category and a warehouse; stock movements track every stock change.
- Sales invoice belongs to a customer and embeds its items; purchase invoice belongs to a supplier.
- Employee belongs to a department; attendance and payroll belong to an employee.
- Task belongs to an employee and optionally a project.
- Student belongs to a class; grades and fee payments belong to a student.

## Seeding

On the first database connection:

- **Empty database:** seeds three demo companies from `backend/src/seedData.js` — شركة النور التجارية (trade), شركة الأفق للخدمات البرمجية (services), مدرسة النور الدولية (school) — each with its own admin/HR/accountant (+ sales/warehouse for trade, teacher for school), sample data, branding, and modules, plus the platform superadmin.
- **Existing single-company database (migration):** if `companies` is empty but data exists, boot creates a default company (name from old settings, activity `all`, enterprise plan, 100 seats, active), backfills `companyId` on every document and user, converts settings to per-company, creates the superadmin and the `hr@erp.local` / `accountant@erp.local` demo users if missing. Idempotent and no data loss; safe to run on the live Atlas database (a backup before deploying is still recommended).
- **Accounting migration:** on boot every company gets the default chart of accounts, `accounts`/`journal` modules are added to its enabled modules, and journal entries are generated from existing sales/purchases/expenses/revenues/payroll/students/fees/manual stock adjustments that do not have entries yet (idempotent by `sourceType` + `sourceId`, no data loss).
- `POST /api/admin/reset` (company admin) reseeds only that company's demo data. `node backend/seed.js --reset` wipes everything and reseeds the three demo companies from the command line.


## POS / ZATCA / Fingerprint / Contracting / Real Estate Collections

- `posShifts`: number, cashier, openedAt/closedAt, openingCash, closingCash, expectedCash, cashDifference, salesCount, salesTotal, cashTotal, cardTotal, status (`open`/`closed`)
- `fpDevices`: name, ip, port, serial, location, status. Employees carry `fingerprintId`; attendance rows carry `source` (`fingerprint`/`manual`). Settings carry `vatNumber`, `commercialRegister`, `address`, `zatcaEnabled`, `defaultInvoiceType`, and the hashed fingerprint API key (never returned by the API)
- Sales invoices additionally carry `invoiceType`, `buyerVat`, `source`, `shiftId`, `paidAmount`, `changeAmount`, `zatcaQr`, `zatcaQrSvg`, `issuedAt`; products carry `barcode`; customers carry `vatNumber`
- `contracts`: name, client, contractValue, retentionRate, progress, status, start/end dates, `boq[]` (item/qty/unit/price), boqTotal. `progressBillings`: contractId, number, date, percent, amount, retention, net, status. `subcontractors`: name, contractId, work, amount, paid, remaining, phone, status. `siteExpenses`: contractId, title, category, amount, date, paymentMethod
- `reProjects`: name, location, totalUnits, status, dates. `reUnits`: projectId, code, type, area, floor, price, status (`available`/`reserved`/`sold`). `reReservations`: unitId, customerName, date, totalPrice, downPayment, installmentCount, installmentValue, status. `rePayments`: reservationId, unitId, customerName, dueDate, amount, paidAmount, remaining, date, method, status. `reInvestors`: name, projectId, sharePercent, invested, returns, phone
- Extra chart accounts: 2050 retention payable, 2060 customer advances, 4070 contracting revenue, 4080 real-estate revenue, 5070 site/project costs
