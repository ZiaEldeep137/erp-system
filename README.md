# نظام ERP متكامل — ERP System

نظام تخطيط موارد مؤسسات (ERP) متكامل بالعربية، بيجمع إدارة المخزون والمبيعات والمشتريات والموارد البشرية والمشاريع والمهام، وكمان إدارة مدرسية (طلاب ومعلمين وفصول ودرجات ورسوم) ومحاسبة (مصروفات وإيرادات) وتقارير، في مكان واحد. النسخة التجريبية شغالة على طول من المتصفح ببيانات محلية، والباك إند الحقيقي موجود في مجلد `backend/` بـ Node.js و Express و Prisma و PostgreSQL عشان يتحول لمنتج فعلي بقاعدة بيانات حقيقية. وفي المستقبل هنطوّره بميزات ذكاء اصطناعي فوق نفس طبقة البيانات والتقارير النظيفة دي.

## Live Demo

**https://ziaeldeep137.github.io/erp-system/**

The live demo is a static frontend hosted on GitHub Pages. It runs entirely in the browser with seeded demo data stored in `localStorage`, so every visitor gets a working system instantly with no server and no database. The `backend/` folder contains the real API + database version (Node.js + Express + Prisma + PostgreSQL) for running the same system as a production application.

### Demo login accounts

| Role | Email | Password | Permissions |
| --- | --- | --- | --- |
| Admin | `admin@erp.local` | `admin123` | Full access, including settings and user roles |
| Manager | `manager@erp.local` | `manager123` | Create, edit and delete records |
| Employee | `employee@erp.local` | `employee123` | Create and edit, but cannot delete |

These accounts exist in the frontend demo and are also created by the backend seed script (`npm run seed`), with passwords hashed using bcrypt.

## Features by module

- **Dashboard** — KPI cards (sales, purchases, profit, counts), low-stock alerts, recent invoices, task status and attendance summary.
- **Inventory** — Products with SKU/barcode, price, cost, stock and minimum stock; categories; warehouses; stock movements recorded on every sale and purchase.
- **Sales** — Sale invoices with line items, tax, discount, paid amount and status (paid / partial / unpaid). Creating an invoice checks stock, decrements it inside a database transaction, logs stock movements and updates the customer balance. Deleting an invoice restores stock.
- **Purchases** — Purchase invoices from suppliers with the same line-item logic; stock is incremented, product cost is updated, and the supplier balance is tracked.
- **Customers & Suppliers** — Contact details, company, address and outstanding balance.
- **HR** — Departments and employees (job title, salary, hire date, status), daily attendance (present / absent / late / leave) and monthly payroll with allowances, deductions, bonus and auto-computed net salary.
- **Projects & Tasks** — Projects with manager, department, budget and dates; tasks with assignee, priority, status and due date.
- **School management** — Teachers by subject, classrooms, students with parent contacts, grades per subject/term, and fee payments (tuition, transport, …) with paid / pending / overdue / partial status.
- **Accounting** — Expenses and revenues by category, feeding the profit calculation.
- **Reports** — See the Reports section below.
- **Settings** — Key/value system settings (company name, currency, tax rate, language, low-stock threshold).
- **Auth & roles** — JWT login/register/me, bcrypt-hashed passwords, and role checks: `admin`, `manager`, `employee` (employees cannot delete records).

## Reports

Reports matter in this system, so they are built on real aggregates rather than hard-coded numbers:

- **Sales report** — Total sales, amounts paid, outstanding balances, invoice count and top-selling products for a chosen period.
- **Purchases report** — Total purchases, amounts paid, amounts still owed to suppliers and invoice count.
- **Inventory / low-stock report** — Products at or below the low-stock threshold, with current stock, minimum stock, price and cost, so reordering decisions are obvious.
- **Profit report** — Profit computed as `sales + revenues − purchases − expenses` for the selected period.
- **Attendance & payroll report** — Attendance rate (present vs. total records) and total net payroll for the period.
- **School fees & grades report** — Fees collected vs. fees outstanding (pending / overdue / partial), plus student/grade data available through the students, grades and fees modules.
- **CSV export** — The backend report endpoint can return the summary as a downloadable CSV file (`?format=csv`), and the frontend demo can export its tables for use in Excel/Sheets.
- **Print** — Reports and invoices are printable from the browser (print-friendly layout / browser print dialog), so they can be saved as PDF or printed on paper.

Backend endpoint:

```http
GET /api/reports/summary
GET /api/reports/summary?from=2027-01-01&to=2027-01-31
GET /api/reports/summary?from=2027-01-01&to=2027-01-31&format=csv
```

It returns sales, purchases, expenses, revenues, profit, payroll totals, fees collected/outstanding, low-stock products, attendance rate and top products. The `from`/`to` query parameters are optional; without them the report covers all data.

## Future AI

There are **no AI features in the system today** — this section describes where they would attach later, so the current design stays ready for them:

- **Clean data/API layer first.** Every module already goes through a consistent REST API with validated records, relations and status fields. An AI layer can read and write through the same API instead of scraping screens, which keeps permissions and role checks in force.
- **Dashboard stats + reports summary as the feature source.** `GET /api/dashboard/stats` and `GET /api/reports/summary` already aggregate sales, purchases, profit, low stock, payroll, fees and attendance. Planned AI features would build on these aggregates: sales forecasting, low-stock/reorder predictions, late-fee and outstanding-balance alerts, and natural-language questions over the report data ("how did sales do this month vs. last month?").
- **Activity log as the audit trail.** The `ActivityLog` model (logins, seeding, and future record changes) gives a timestamped history an AI assistant can use to explain what changed, detect unusual activity, and summarize operations — while keeping a human-readable audit trail.
- **Likely first AI features:** a chat assistant over the reports API, demand/reorder forecasting for inventory, smart reminders for overdue fees and unpaid invoices, and auto-drafted summaries for management. Each would be added as a separate service calling the existing API, with no change needed to the core modules.

## Running the frontend (demo)

The frontend is plain HTML/CSS/JavaScript with no build step.

Option 1 — open the file directly:

```text
Open index.html in your browser.
```

Option 2 — serve it with any static server (recommended, so routing and assets behave like production):

```bash
cd erp-system
npx serve .
```

or

```bash
cd erp-system
python3 -m http.server 8000
```

Then open `http://localhost:8000` (or the port your server prints) and log in with one of the demo accounts above.

> Note: the frontend demo uses seeded data stored in the browser's `localStorage`. Changes you make in the demo stay in your browser only and are not shared with other visitors. Clearing site data resets the demo to its seeded state. The backend below is the real API + database version.

## Running the backend (real API + database)

Requirements: Node.js 18+ and a PostgreSQL database (local, Docker, or a hosted provider such as Neon, Supabase or Railway).

```bash
cd erp-system/backend
npm install
cp .env.example .env
```

Edit `.env` with your real values:

```env
PORT=4000
DATABASE_URL="postgresql://user:password@localhost:5432/erp_system?schema=public"
JWT_SECRET="change-this-to-a-long-random-secret"
```

Create the database tables and seed demo data:

```bash
npx prisma migrate dev --name init
npm run seed
```

Start the API:

```bash
npm start
```

For development with auto-restart:

```bash
npm run dev
```

Check it is running:

```http
GET http://localhost:4000/api/health
```

```json
{ "ok": true, "service": "erp-system-backend" }
```

Log in to get a JWT token:

```bash
curl -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@erp.local","password":"admin123"}'
```

Then send the token with every other request:

```bash
curl http://localhost:4000/api/dashboard/stats \
  -H "Authorization: Bearer <token>"
```

Useful scripts (from `backend/`):

| Script | What it does |
| --- | --- |
| `npm start` | Start the API server |
| `npm run dev` | Start with nodemon (auto-restart on changes) |
| `npm run seed` | Create demo users, settings and Arabic demo data (safe to re-run; existing demo data is kept) |
| `npm run prisma` | Run the Prisma CLI, e.g. `npm run prisma -- studio` |

## API endpoints

All endpoints except `/api/health`, `/api/auth/login` and `/api/auth/register` require an `Authorization: Bearer <token>` header. List endpoints support `?page=`, `?limit=`, `?q=` (search) and module-specific filters (for example `?status=`, `?categoryId=`), and return `{ data, total, page, limit, pages }`.

### Auth

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/api/auth/register` | Register a new employee account |
| POST | `/api/auth/login` | Log in, returns JWT + user |
| GET | `/api/auth/me` | Current user from token |
| GET | `/api/auth/users` | List users (admin/manager) |
| PUT | `/api/auth/users/:id/role` | Change a user's role (admin) |

### Dashboard & reports

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/health` | Health check (public) |
| GET | `/api/dashboard/stats` | Counts, totals, profit, low stock, recent invoices, task/attendance summary |
| GET | `/api/reports/summary` | Report aggregates; optional `?from=&to=&format=csv` |

### CRUD modules

Each of these supports `GET /` (list), `GET /:id`, `POST /`, `PUT /:id` and `DELETE /:id` (delete is admin/manager only):

| Module | Base path |
| --- | --- |
| Products | `/api/products` |
| Categories | `/api/categories` |
| Warehouses | `/api/warehouses` |
| Customers | `/api/customers` |
| Suppliers | `/api/suppliers` |
| Employees | `/api/employees` |
| Departments | `/api/departments` |
| Attendance | `/api/attendance` |
| Payroll | `/api/payroll` |
| Projects | `/api/projects` |
| Tasks | `/api/tasks` |
| Students | `/api/students` |
| Teachers | `/api/teachers` |
| Classes | `/api/classes` |
| Grades | `/api/grades` |
| Fees | `/api/fees` |
| Expenses | `/api/expenses` |
| Revenues | `/api/revenues` |

### Invoices (custom logic)

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/sales` / `/api/sales/:id` | List / view sale invoices with items |
| POST | `/api/sales` | Create sale invoice: `{ customerId, items: [{ productId, quantity, unitPrice? }], tax?, discount?, paid? }` — validates and decrements stock in a transaction |
| PUT | `/api/sales/:id` | Update `paid`, `status` or `notes` (customer balance adjusted) |
| DELETE | `/api/sales/:id` | Delete invoice and restore stock (admin/manager) |
| GET | `/api/purchases` / `/api/purchases/:id` | List / view purchase invoices with items |
| POST | `/api/purchases` | Create purchase invoice: `{ supplierId, items: [{ productId, quantity, unitCost? }], tax?, discount?, paid? }` — increments stock and updates product cost in a transaction |
| PUT | `/api/purchases/:id` | Update `paid`, `status` or `notes` (supplier balance adjusted) |
| DELETE | `/api/purchases/:id` | Delete invoice and reverse stock (admin/manager) |

### Settings

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/settings` | All settings (list + key/value map), optional `?group=` |
| GET | `/api/settings/:key` | One setting |
| POST | `/api/settings` | Create or update a setting `{ key, value, group? }` (admin/manager) |
| PUT | `/api/settings/:key` | Update a setting (admin/manager) |
| DELETE | `/api/settings/:key` | Delete a setting (admin) |

Errors return JSON with an `error` message and a proper status code: `400` validation, `401` missing/invalid token, `403` insufficient role, `404` not found, `409` duplicate unique value (for example SKU or email).

## Project structure

```text
erp-system/
├── index.html                  Frontend demo entry page
├── assets/
│   ├── css/                    Frontend styles
│   └── js/                     Frontend logic (localStorage seeded demo data)
├── backend/
│   ├── package.json            Scripts: start / dev / seed / prisma
│   ├── .env.example            PORT, DATABASE_URL, JWT_SECRET (placeholders)
│   ├── prisma/
│   │   ├── schema.prisma       PostgreSQL models, relations and enums
│   │   └── seed.js             Demo users + Arabic demo data
│   └── src/
│       ├── index.js            Express app, CORS, routes, error handler, /api/health
│       ├── prisma.js           PrismaClient singleton
│       ├── middleware/
│       │   └── auth.js         JWT verification + requireRole
│       ├── utils/
│       │   └── crudRouter.js   Generic CRUD router factory (search, pagination, validation)
│       └── routes/
│           ├── auth.js         Login / register / me / users
│           ├── dashboard.js    Dashboard statistics
│           ├── reports.js      Report summary aggregates + CSV export
│           ├── sales.js        Sale invoices with stock transactions
│           ├── purchases.js    Purchase invoices with stock transactions
│           ├── settings.js     Key/value settings
│           └── …               One file per module: products, categories, warehouses,
│                               customers, suppliers, employees, departments,
│                               attendance, payroll, projects, tasks, students,
│                               teachers, classes, grades, fees, expenses, revenues
└── README.md
```

Database models (`backend/prisma/schema.prisma`): `User`, `Category`, `Warehouse`, `Product`, `StockMovement`, `Customer`, `Supplier`, `SaleInvoice`, `SaleItem`, `PurchaseInvoice`, `PurchaseItem`, `Department`, `Employee`, `Attendance`, `Payroll`, `Project`, `Task`, `ClassRoom`, `Student`, `Teacher`, `Grade`, `FeePayment`, `Expense`, `Revenue`, `Setting`, `ActivityLog` — with relations between them and enums for roles, invoice/attendance/payroll/project/task/fee statuses and task priority.

## Deployment notes

- **Frontend demo:** deployed as a static site on GitHub Pages at https://ziaeldeep137.github.io/erp-system/ — no build step, just publish the repository root.
- **Backend:** deploy `backend/` to any Node.js host (Render, Railway, Fly.io, a VPS, …). Set `PORT`, `DATABASE_URL` and a strong `JWT_SECRET` as environment variables on the host; never commit a real `.env`.
- **Database:** use a hosted PostgreSQL (Neon, Supabase, Railway Postgres, …) and run `npx prisma migrate deploy` during release, then `npm run seed` once if you want the demo data.
- **Connecting the frontend to the backend:** point the frontend's API base URL at the deployed backend (for example `https://your-api.example.com/api`) and log in through `/api/auth/login` to obtain the JWT. CORS is enabled on the API; restrict it to your frontend origin in production if needed.
- **Security checklist before real use:** change the demo passwords, use a long random `JWT_SECRET`, serve everything over HTTPS, and back up the database regularly.

## Tech stack

- Frontend: HTML, CSS, vanilla JavaScript (localStorage demo data)
- Backend: Node.js, Express, CommonJS, plain JavaScript
- Database: PostgreSQL via Prisma ORM
- Auth: JWT (`jsonwebtoken`) + password hashing (`bcryptjs`)
