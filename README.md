# Multi-Tenant ERP System — Companies, Inventory, HR, School & Accounting

A complete, bilingual (Arabic / English) **multi-tenant SaaS ERP**: many companies subscribe on one platform, and every company gets its own isolated data, users, permissions, branding (name, logo, color), business activity (23 activity presets: trade, retail, wholesale, services, software, school, training center, clinic, restaurant, cafe, factory, construction, real estate, logistics, agriculture, pharmacy, hotel, gym, salon, law office, accounting office, e-commerce, general), plan, seat limit, and subscription status. Inventory, sales, purchases, human resources, projects, school management, accounting, and reporting live in one place.

No local data: the frontend talks to a real Node.js + Express backend on Vercel, and every record lives in MongoDB Atlas. The browser only keeps the login token, the chosen language, and the theme. It also includes POS, ZATCA Phase-1 QR e-invoicing readiness, an in-system AI assistant over real company data, fingerprint attendance import/API, contracting, and real-estate development modules.

> يدعم النظام الواجهة العربية كاملة مع اتجاه RTL، ويمكن التبديل للإنجليزية في أي وقت.

**Stack:** Vanilla JavaScript SPA · Node.js · Express · Mongoose · MongoDB Atlas · Vercel · GitHub Pages · JWT + bcrypt

## Live Demo

- **Frontend:** https://ziaeldeep137.github.io/erp-system/
- **Backend API:** https://erp-system-backend-bay.vercel.app
- **Health check:** https://erp-system-backend-bay.vercel.app/api/health

## Screenshots

| Login | Dashboard |
| --- | --- |
| ![Login](docs/images/login.png) | ![Dashboard](docs/images/dashboard.png) |

| Reports | Products |
| --- | --- |
| ![Reports](docs/images/reports.png) | ![Products](docs/images/products.png) |

## Demo Companies & Accounts

The login screen groups one-click demo accounts by company. Each company sees only its own data, modules, and branding.

**Platform owner (superadmin)** — manages all companies, plans, seats, and subscriptions:

| Role | Email | Password |
| --- | --- | --- |
| Superadmin | superadmin@erp.local | super123 |

**شركة النور التجارية (Trade, Pro plan)** — inventory, sales, purchases, HR, accounting:

| Role | Email | Password |
| --- | --- | --- |
| Company Admin | admin@erp.local | admin123 |
| Manager | manager@erp.local | manager123 |
| HR | hr@erp.local | hr123 |
| Accountant | accountant@erp.local | account123 |
| Sales | sales@erp.local | sales123 |
| Warehouse | warehouse@erp.local | warehouse123 |
| Employee | employee@erp.local | employee123 |

**شركة الأفق للخدمات البرمجية (Services, Basic trial)** — customers, service invoices, projects, tasks, HR, accounting:

| Role | Email | Password |
| --- | --- | --- |
| Company Admin | services@erp.local | services123 |
| HR | hr@services.erp.local | hr123 |
| Accountant | accountant@services.erp.local | account123 |

**شركة الأفق للمقاولات والتطوير العقاري (Construction & Real Estate, Pro plan)** — contracts/BOQ, progress billings, subcontractors, site expenses, projects/units, reservations, installments, investors, fingerprint:

| Role | Email | Password |
| --- | --- | --- |
| Company Admin | construction@erp.local | construction123 |
| Accountant | accountant@construction.erp.local | account123 |
| HR | hr@construction.erp.local | hr123 |

**مدرسة النور الدولية (School, Pro plan)** — students, teachers, classes, grades, fees, HR, accounting:

| Role | Email | Password |
| --- | --- | --- |
| Company Admin | school@erp.local | school123 |
| HR | hr@school.erp.local | hr123 |
| Accountant | accountant@school.erp.local | account123 |
| Teacher | teacher@school.erp.local | teacher123 |

On first connection to an empty database, the backend auto-seeds the demo companies with their own sample data. If the database already has single-company data, boot migration wraps it into a default company, backfills `companyId` everywhere, and creates the superadmin — idempotent, no data loss. Change these passwords before any real use.

## Features

### Multi-Tenant SaaS Platform
- **Superadmin platform page:** create a company in a 3-step wizard — (1) company data + required activity picker (23 activity cards), (2) permissions/modules auto-filled from the activity preset and freely toggleable in grouped checkboxes, (3) plan/seats/subscription + admin account; edit activity (preset re-apply is offered, never forced), enabled modules, plan, seat limit, subscription, expiry, currency, contact, logo, and brand color; suspend/activate; delete a company with all its data; platform stats; per-company **Users & Permissions** editor for any account
- **Tenant isolation:** every record, user, setting, and activity entry carries an indexed `companyId`; the JWT carries `userId + companyId + role` and every query is scoped by the token — a client-sent `companyId` is ignored, and cross-tenant read/edit/delete returns 404/403
- **Activity-based modules:** each of the 23 activities presets its modules — trade/retail/pharmacy/restaurant get inventory, suppliers, warehouses and sales; schools/training centers get students, teachers, classes, grades and fees; clinics, factories, construction, logistics, hotels and the rest get their own mix; `general`/`all` gets everything. The superadmin can fine-tune `enabledModules` per company after choosing the activity
- **Roles & permission matrix:** superadmin, company admin, manager, HR, accountant, sales, warehouse, teacher, employee — view/create/edit/delete per module, enforced server-side on every route and reflected in the sidebar and buttons (full matrix in [docs/API.md](docs/API.md))
- **Granular per-account permissions:** every account has a role template plus optional `customPermissions` overrides (module × view/create/edit/delete, plus fine-grained capabilities like `reports.export`, `sales.discount`, `sales.delete_invoice`, `purchases.approve`, `inventory.adjust_stock`, `payroll.view_salaries`, `users.manage`, `settings.branding`, `data.import/reset`). Company admin, manager (own company, guardrails below), and superadmin (any company) edit them in a grouped checkbox editor with role-preset, select-all/none per module, and clear-to-role-defaults. Effective permissions are always intersected with the company's enabled modules and enforced on the server
- **Manager account management:** a manager creates accounts for his own people (e.g. an HR account with its permissions) from the Users page, but cannot create/promote admin or superadmin accounts, cannot edit admin/superadmin accounts, and cannot grant permissions beyond his own effective permissions; company admin can create any company role except superadmin. Seat limits still apply
- **Company branding:** each company admin edits their own name, logo, primary color, currency, and contact info; the sidebar shows that company's brand
- **Subscription enforcement:** suspended/expired companies cannot log in (clear Arabic/English message, existing tokens blocked too); seat limits are enforced when creating users

### Dashboard
- KPI cards for sales, purchases, products, low stock, customers, employees, students, and net profit
- Sales charts for the last 7 days and monthly sales vs. purchases
- Recent sales invoices, low-stock alerts, and an activity log

### Inventory & Sales
- Products, categories, and warehouses with stock levels and valuation
- Stock movements with manual adjustments and full history
- Sales and purchase invoices with line items, discount, tax, and printable view
- Creating, editing, or deleting an invoice automatically updates stock, stock movements, and customer/supplier pending balances on the server
- Customers and suppliers with purchase history and WhatsApp contact buttons

### Human Resources
- Employees, departments, attendance (present / absent / late), and payroll with automatic net calculation
- Projects and tasks with status tracking

### School Management
- Students, teachers, and classes
- Grades with percentages and term filtering
- Fee payments with automatic paid / partial / unpaid status per student

### Accounting & Reports Center
- **Proper double-entry accounting (التوجيه المحاسبي):** per-company chart of accounts (assets/liabilities/equity/revenue/expenses, Arabic + English names, normal balance), seeded by default and editable by accountant/admin/manager
- **Automatic balanced journal entries** for every financial event, each linked to its source document with a clear Arabic direction (من ح/ ... إلى ح/ ...); editing or deleting the source regenerates/removes its entries, so there are no orphan entries. Manual journal entries by the accountant with debit = credit validation
- **Revenue sources are explicit:** sales revenue comes from sales invoices, fees revenue from student fee accruals/collections, and every manually recorded revenue must state its source (where did it come from?) and posts to the matching revenue account. The Revenues page shows a source breakdown with its accounting direction
- **Accounting reports** in the Reports Center (accountant/admin/manager only): journal (دفتر اليومية), general ledger (دفتر الأستاذ), trial balance (ميزان المراجعة), income statement (قائمة الدخل), balance sheet (الميزانية العمومية), account statement (كشف حساب) — each with View / Save CSV / Print
- Expenses and revenues with a live profit summary
- **Reports Center, not a data dump:** pick one report from a grouped select (Sales, Inventory, Accounting, Human Resources, School), filter by date range, and only that report renders — summary cards, chart, and table — with **Save / Export CSV** and **Print / PDF** buttons (print view contains only that report, with company name/logo and date)
- **Each account sees only its own reports:** accountant gets sales/purchases/profit/expenses/revenues/customer & supplier balances; HR gets attendance/payroll/employees/tasks; warehouse gets inventory/low stock/stock movements/warehouse value; sales gets sales/top products/customers; teacher gets grades/fees/students; employee gets own tasks/attendance; admin/manager get all company reports. The server enforces per-report permission (`GET /api/reports/list`, `GET /api/reports/:type`) and custom per-account permissions change report visibility too
- **Strict UI separation by activity:** sidebar, dashboard KPIs/charts/widgets, search data, reports list, and settings show only modules enabled for the company's activity plus the account's permissions — a trade company has zero school/education items, a school zero inventory/suppliers/warehouses (unless the superadmin explicitly enables them), services zero school. Changing a company's activity in the platform edit wizard asks to confirm and immediately re-presets its modules


### POS, ZATCA, AI Assistant, Fingerprint, Contracting & Real Estate
- **POS (نقاط البيع):** fast checkout screen with product search by name/barcode/SKU (Enter adds an exact barcode/SKU match), cart quantities, discount, tax, cash/card, paid/change calculation, printable receipt, automatic stock decrease, paid sales invoice + journal entry, and shift open/close with opening cash, expected cash, actual cash, and difference. Activity-aware (trade/retail/wholesale/restaurant/cafe/pharmacy/e-commerce) and permission/capability gated (`pos`, `pos.shift_close`, `pos.discount`)
- **ZATCA e-invoicing readiness:** company VAT number, commercial register, address, enable toggle, and default invoice type in Settings; customer/buyer VAT; standard vs simplified invoice type; every sales/POS invoice gets a **Phase-1 compliant TLV QR** (seller name, VAT number, timestamp, total with VAT, VAT amount) rendered on the invoice/receipt. Honest scope: Phase-2 clearance/reporting needs ZATCA onboarding certificates (CSID) per company — the fields and structure are ready, live clearance is not claimed
- **AI assistant (المساعد الذكي):** in-system Arabic/English chat answering from the company's real database (sales today/month, POS sales, low stock, top customers/products, profit, pending invoices, attendance today, contracting status, available units/due installments) plus how-to guidance. It respects company isolation and per-account module permissions. It runs locally with grounded calculations; if `OPENAI_API_KEY` is set on the backend it may optionally rephrase the grounded answer without changing numbers
- **Fingerprint attendance (البصمة):** employee fingerprint IDs, device registry (name/IP/port/serial/location), CSV import from fingerprint devices such as ZKTeco (matched by fingerprint ID or name; first punch = check-in, last punch = check-out, late flagging), manual punch in/out, and a per-company API key so a local agent on the same LAN can `POST /api/fingerprint/device-punch`. Honest scope: a cloud backend cannot pull directly from a LAN device; direct sync needs that small local agent (or CSV export/import)
- **Contracting (المقاولات):** contracts with client, contract value, retention rate, progress, and BOQ items; progress billings (مستخلصات) with retention/net auto-calculation; subcontractors with paid/remaining; site expenses; automatic journal entries (contracting revenue, retention payable, site costs); contracting report comparing contract value, billed amount/percent, retention, site + subcontractor costs, margin so far, and remaining value
- **Real-estate development (التطوير العقاري):** projects and units (available/reserved/sold), reservations that update unit status, down payments, installment plans/payments with paid/remaining/due tracking, investor share/invested/returns tracking, automatic journal entries (customer advances, real-estate revenue), and a real-estate report by unit with collected/remaining/due installments
- New reports: POS shifts/sales, contracting, and real estate — all in the grouped Reports Center with the same per-account permission rules

### Accounts, Language & WhatsApp
- **Arabic / English toggle** in the top bar and on the login screen; the whole UI switches language and direction (RTL ⇄ LTR) and the choice is remembered
- **Profile menu** from the account avatar: edit name, email, phone (WhatsApp number), job title, department, and profile photo (resized in the browser, stored on the user record), change password, WhatsApp contact, and logout
- **Forgot / reset password:** request a reset link by email (SMTP), open the link, set a new password; tokens are hashed, expire after 1 hour, and are single-use. Admins can also reset any user's password from the Users page
- **WhatsApp:** `wa.me` contact buttons on customers, suppliers, employees, students, and teachers, plus a company WhatsApp number in Settings
- **Optional CallMeBot alerts:** free WhatsApp notifications to the admin's own number on new sales invoices, low stock after a sale, and password reset requests (see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md))

### System
- Role-based access (superadmin / company admin / manager / HR / accountant / sales / warehouse / teacher / employee) enforced in the UI and the API
- JWT authentication, bcrypt password hashing, duplicate-email protection
- Per-company settings (name, logo, color, currency, tax rate, theme, WhatsApp number)
- JSON backup export/import and demo data reset scoped to your own company (company admin only)
- Responsive layout, dark/light theme, Flexbox-only CSS

### Accounting Direction Table (التوجيه المحاسبي لكل عملية)

| Event | Debit (Dr) | Credit (Cr) | Source document |
| --- | --- | --- | --- |
| Sales invoice (credit sale) | 1030 Receivables (total) + 4050 Discounts Allowed + 5010 COGS | 4010 Sales Revenue (subtotal) + 2020 VAT Payable + 1040 Inventory (cost) | Sales invoice |
| Sales invoice (paid) / sale payment | 1010 Cash or 1020 Bank (total) + 4050 Discounts Allowed + 5010 COGS | 4010 Sales Revenue + 2020 VAT Payable + 1040 Inventory | Sales invoice + payment method |
| Purchase invoice (credit) | 1040 Inventory (subtotal) + 1050 VAT Receivable | 2010 Payables (total) + 4060 Discounts Received | Purchase invoice |
| Purchase invoice (paid) / purchase payment | 1040 Inventory + 1050 VAT Receivable | 1010 Cash or 1020 Bank (total) + 4060 Discounts Received | Purchase invoice + payment method |
| Expense | Expense account by category (5020 salaries / 5030 rent / 5040 utilities / 5050 marketing / 5090 other) | 1010 Cash or 1020 Bank | Expense record (category required) |
| Other / service revenue | 1010 Cash or 1020 Bank | Revenue account by source (4020 services / 4030 fees / 4040 other / 4010 sales) | Revenue record (source required — where did it come from?) |
| Payroll accrual | 5020 Salaries Expense (net) | 2030 Salaries Payable | Payroll record |
| Payroll payment (`paid`) | 2030 Salaries Payable | 1010 Cash or 1020 Bank | Payroll record |
| School fees accrual (student) | 1030 Receivables (feesTotal) | 4030 School Fees Revenue | Student record |
| Fee collection | 1010 Cash or 1020 Bank | 1030 Receivables | Fee payment |
| Stock adjustment increase | 1040 Inventory | 5060 Inventory Adjustment | Manual stock movement |
| Stock adjustment decrease | 5060 Inventory Adjustment | 1040 Inventory | Manual stock movement |
| Manual journal entry | Lines chosen by accountant | Lines chosen by accountant (must balance) | Manual entry |

## Architecture

```
GitHub Pages (frontend)          Vercel (backend)              MongoDB Atlas
index.html + assets/      ───►   Express + Mongoose API  ───►  erp-system database
assets/js/data.js  API client    backend/src/index.js          25 collections (incl. companies)
assets/js/app.js   SPA + i18n    backend/src/models.js         companyId on every record
                                 backend/src/permissions.js    role x module matrix
                                 backend/src/seed.js  multi-seed / migration / reset / import
```

- The frontend is a single-page app; after login it bootstraps only the collections the user may view inside their own company from `GET /api/bootstrap` (the superadmin gets the companies list instead), and every create/update/delete goes through the API, so stock, balances, and fees are always server truth.
- The backend is exported as a serverless function for Vercel (`backend/vercel.json` routes everything to `src/index.js`) and also runs standalone with `npm start`.
- The API base URL is a single line in `index.html`:

```html
<script>
window.ERP_API_URL = "https://erp-system-backend-bay.vercel.app";
</script>
```

## Run Locally

Backend (needs a MongoDB connection string — Atlas free tier works):

```bash
cd backend
npm install
cp .env.example .env   # set MONGODB_URI and JWT_SECRET
npm start              # http://localhost:4000/api/health
```

Frontend: serve the repository root with any static server and point `window.ERP_API_URL` in `index.html` to your backend:

```bash
npx serve .
```

Optional manual seed / reset:

```bash
cd backend
npm run seed           # seed demo companies if empty / run migration
node seed.js --reset   # wipe and reseed the demo companies
```

## Deployment Summary

1. **MongoDB Atlas:** create a free cluster, a database user with `readWrite` on the `erp-system` database, and allow network access.
2. **Vercel:** import this repository, set Root Directory to `backend`, and add the environment variables below.
3. **GitHub Pages:** publish the repository root; the frontend calls the Vercel API.

Environment variables (see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for the full guide):

| Variable | Required | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | Yes | Atlas connection string for the `erp-system` database |
| `JWT_SECRET` | Yes | Long random secret for signing login tokens |
| `FRONTEND_ORIGIN` | No | Allowed CORS origin, e.g. `https://ziaeldeep137.github.io` |
| `FRONTEND_URL` | No | Frontend URL used in password reset links |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `MAIL_FROM` | No | Enables password reset emails |
| `CALLMEBOT_PHONE` / `CALLMEBOT_APIKEY` | No | Enables free WhatsApp admin alerts to your own number |
| `OPENAI_API_KEY` | No | Optional: lets the AI assistant rephrase its grounded local answer (numbers still come from the database) |

## Documentation

- [docs/API.md](docs/API.md) — every endpoint, auth, and examples
- [docs/DATABASE.md](docs/DATABASE.md) — collections, fields, and relations
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — Atlas + Vercel + GitHub Pages, SMTP, and CallMeBot setup
- [docs/USER_GUIDE.md](docs/USER_GUIDE.md) — Arabic user guide per module

## Roadmap

- ZATCA Phase-2 clearance/reporting once a company completes ZATCA onboarding and provides its certificates (CSID)
- A packaged local fingerprint agent for direct LAN device sync (today: CSV import + device-punch API)
- Low-stock and cash-flow predictions from invoice and expense history

## License

MIT — free to use, copy, and build on. Demo accounts and demo data are public by design; change passwords and secrets before real use.
