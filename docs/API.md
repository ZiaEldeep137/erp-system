# API Documentation

Base URL: `https://erp-system-backend-bay.vercel.app`

All responses are JSON. Errors return `{ "error": "message" }` with a matching HTTP status.

## Authentication

Multi-tenant: the JWT carries `userId + companyId + role` (superadmin has no company). Every query is scoped by the token `companyId` — a client-sent `companyId` is always ignored, and cross-tenant records return `404`. Login returns a JWT valid for 7 days. Send it on every protected request:

```
Authorization: Bearer <token>
```

### POST /api/auth/login

```json
{ "email": "admin@erp.local", "password": "admin123" }
```

Response `200`:

```json
{
  "token": "eyJhbGciOi...",
  "user": { "id": "u-admin", "companyId": "comp-trade", "name": "أحمد الشاذلي", "email": "admin@erp.local", "role": "admin", "phone": "", "avatar": "", "title": "مدير الشركة", "department": "الإدارة" },
  "company": { "id": "comp-trade", "name": "شركة النور التجارية", "slug": "alnoor-trade", "activity": "trade", "enabledModules": ["dashboard", "products"], "plan": "pro", "seatLimit": 25, "subscriptionStatus": "active", "primaryColor": "#14b8a6", "logo": "", "currency": "EGP" },
  "permissions": { "products": ["view", "create", "edit", "delete"] }
}
```

Wrong credentials return `401`. If the company subscription is `suspended` or `expired` (or past `subscriptionEndsAt`), login and every authenticated request return `403` with `{ "code": "company_blocked", "error": "تم إيقاف اشتراك شركتك مؤقتاً... / Your company subscription is suspended..." }` — the superadmin is exempt.

### GET /api/auth/me

Returns `{ "user": { ... }, "company": { ... } | null, "permissions": { module: [actions] } }` for the token owner, including profile fields `phone`, `avatar`, `title`, `department`. Password hashes and reset-token fields are never returned.

### PUT /api/auth/profile

Auth required. Updates the caller's own account only. Accepted fields: `name`, `email` (uniqueness checked, `409` on duplicate), `phone` (WhatsApp number), `title`, `department`, `avatar` (image data URL, max about 200 KB; empty string removes the photo). Role cannot be changed through this endpoint. Returns `{ "user": { ... } }`.

```bash
curl -X PUT https://erp-system-backend-bay.vercel.app/api/auth/profile \
  -H "Authorization: Bearer <token>" -H "Content-Type: application/json" \
  -d '{"name":"Ziad","phone":"+201234567890","title":"Owner"}'
```

### POST /api/auth/change-password

Auth required. Body `{ "currentPassword": "...", "newPassword": "..." }` (new password at least 6 characters). Wrong current password returns `401`. Clears any pending reset token.

### POST /api/auth/forgot-password

No auth. Body `{ "email": "..." }`. Always returns the same generic success message (no user enumeration) and is rate-limited per email/IP. If the email is registered, a reset token is generated, stored only as a SHA-256 hash with a 1-hour expiry, and emailed as a `?reset=<token>` frontend link when SMTP env vars are configured.

### POST /api/auth/reset-password

No auth. Body `{ "token": "...", "newPassword": "..." }`. Validates the token hash and expiry, sets the new password, and clears the token (single-use). Invalid, expired, or reused tokens return `400`.

Admins can also reset any user's password by editing the user (`PUT /api/users/:id` with a `password` field) from the Users page.

## Public

### GET /api/health

Returns `{ "ok": true, "database": "connected", "name": "erp-system" }`, or `503` when MongoDB is not configured/reachable.

### GET /api/public/settings

Returns generic platform settings for the login screen. No auth required. Per-company branding is returned by login/bootstrap.

## Bootstrap

### GET /api/bootstrap

Auth required. Company users get their own company settings/branding plus only the collections they may view (enabled module + role permission), all scoped to their `companyId`. The superadmin gets `company: null`, the `companies` list with per-company stats, and empty business collections. Response shape for a company user:

```json
{
  "user": { "id": "u-admin", "companyId": "comp-trade", "role": "admin" },
  "company": { "id": "comp-trade", "name": "شركة النور التجارية", "activity": "trade", "enabledModules": [] },
  "companies": [ { "id": "comp-trade" } ],
  "permissions": { "products": ["view", "create", "edit", "delete"] },
  "settings": { "companyName": "...", "currency": "EGP", "taxRate": 14, "theme": "dark", "logo": "", "primaryColor": "#14b8a6" },
  "users": [], "categories": [], "warehouses": [], "products": [],
  "stockMovements": [], "customers": [], "sales": [], "suppliers": [],
  "purchases": [], "departments": [], "employees": [], "attendance": [],
  "payroll": [], "projects": [], "tasks": [], "classes": [], "students": [],
  "teachers": [], "grades": [], "fees": [], "expenses": [], "revenues": [],
  "activity": []
}
```

Only the company admin receives the full `users` list (own company only); everyone else receives only their own record.

## Generic CRUD

Collections: `users`, `categories`, `warehouses`, `products`, `stockMovements`, `customers`, `sales`, `suppliers`, `purchases`, `departments`, `employees`, `attendance`, `payroll`, `projects`, `tasks`, `classes`, `students`, `teachers`, `grades`, `fees`, `expenses`, `revenues`, `activity`.

| Method | Endpoint | Notes |
| --- | --- | --- |
| GET | `/api/:collection` | List. Optional `?q=text` search, `?limit=n&offset=n` pagination |
| GET | `/api/:collection/:id` | One record, `404` if missing |
| POST | `/api/:collection` | Create. Client may send `id`; otherwise server generates one |
| PUT/PATCH | `/api/:collection/:id` | Update (merged with existing record) |
| DELETE | `/api/:collection/:id` | Requires `delete` permission for that module |

Rules enforced server-side:

- **Tenant isolation:** list/get/update/delete are always filtered by the token `companyId`; creating forces `companyId` from the token. Referenced records (category, warehouse, customer, supplier, invoice item products, department, employee, project, class, student) must belong to the same company or the request returns `400`. The superadmin cannot use company CRUD (`403`).
- **Permissions:** each route checks the role x module matrix below plus the company `enabledModules`; missing permission or disabled module returns `403`. `activity` is append-only for every company role.
- `users` collection is company-admin only and scoped to the admin's company. Roles: `admin`, `manager`, `hr`, `accountant`, `sales`, `warehouse`, `teacher`, `employee` (`superadmin` can never be created here). Seat limit is enforced (`403` when full). Passwords are bcrypt-hashed, never returned. Creating a user requires `email` + `password`; updating with an empty/absent password keeps the old one. Duplicate emails return `409` (emails are unique across the whole platform). Deleting your own account returns `400`.
- Sales invoices: creating decrements product stock, writes `stockMovements`, and adds the pending total to the customer `balance`. Updating reverses the old invoice then applies the new one. Deleting reverses it. Totals (`subtotal`, `tax`, `total`) are recomputed on the server from `items`, `discount`, `taxRate`.
- Purchase invoices: same, but stock increases and the supplier `balance` tracks pending amounts.
- Manual `stockMovements` create/update/delete adjusts product stock by `qty`.
- `fees` create/update/delete adjusts the student `feesPaid` and recomputes `feesStatus`.
- `payroll.net` and `students.feesStatus` are recomputed on save.

Example — create a product:

```bash
curl -X POST https://erp-system-backend-bay.vercel.app/api/products \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"name":"لابتوب HP","sku":"LAP-100","categoryId":"cat-1001","price":28500,"cost":24000,"stock":10,"warehouseId":"wh-1007"}'
```

Example — create a sales invoice (stock and balance update automatically):

```bash
curl -X POST https://erp-system-backend-bay.vercel.app/api/sales \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"number":"INV-2001","customerId":"cus-1023","date":"2027-01-01","discount":0,"taxRate":14,"status":"pending","items":[{"productId":"prd-1009","name":"لابتوب HP","qty":1,"price":28500}]}'
```

## Platform (superadmin only)

All `/api/platform/*` routes return `403` for company users.

| Method | Endpoint | Notes |
| --- | --- | --- |
| GET | `/api/platform/companies` | All companies with `stats` (users, products, customers, employees, students, sales) |
| GET | `/api/platform/stats` | Totals: companies, active/trial/suspended, users, counts by activity and plan, per-company rows |
| POST | `/api/platform/companies` | Create company + its admin in one step. Body: `name`, `slug` (auto from name if omitted, unique), `activity` (**required**, one of the 23 activity keys below; missing/unknown returns `400`), `enabledModules` (defaults by activity), `plan` (`free`/`basic`/`pro`/`enterprise`), `seatLimit`, `subscriptionStatus` (`trial`/`active`/`suspended`/`expired`), `subscriptionEndsAt`, `currency`, `phone`, `email`, `address`, `primaryColor`, `logo` (data URL, capped), `adminName`, `adminEmail`, `adminPassword` |
| PUT/PATCH | `/api/platform/companies/:id` | Update any company field incl. plan/seats/status/expiry/modules/branding; settings branding stays in sync |
| DELETE | `/api/platform/companies/:id` | Deletes the company with all its data, users, and settings |
| GET | `/api/platform/activities` | Activity catalog: labels (ar/en), icons, preset modules, suggested roles |
| GET | `/api/platform/companies/:id/users` | Users of one company (for the permissions editor) |
| PUT | `/api/platform/companies/:id/users/:userId/permissions` | Set a user's `role` and/or `customPermissions` in any company |
| GET | `/api/permissions/catalog` | Full catalog: activities, modules, module groups, actions, capabilities, role matrix |
| PUT | `/api/users/:id/permissions` | Company admin / manager sets own-company user's `role` and/or `customPermissions` (manager guardrails below) |
| GET | `/api/admin/export` | Company backup JSON, requires `data.export` capability |

## Roles & permission matrix

`CRUD` = view/create/edit/delete, `V` = view, `VCE` = view/create/edit, `—` = no access. On top of the matrix, the company's `enabledModules` (by activity) must include the module.

| Module | Admin | Manager | HR | Accountant | Sales | Warehouse | Teacher | Employee |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| dashboard | CRUD | CRUD | V | V | V | V | V | V |
| products / categories / warehouses | CRUD | CRUD | — | V | V | CRUD | — | V (products) |
| stockMovements | CRUD | CRUD | — | V | — | CRUD | — | — |
| customers / sales | CRUD | CRUD | — | CRUD | VCE | V (sales) | — | V |
| suppliers / purchases | CRUD | CRUD | — | CRUD | — | V | — | — |
| employees / departments / attendance / payroll | CRUD | CRUD | CRUD | — | — | — | VCE (attendance) | V (attendance) |
| tasks | CRUD | CRUD | CRUD | — | VCE | CRUD | VCE | VCE |
| projects | CRUD | CRUD | V | — | — | — | — | — |
| students / teachers / classes | CRUD | CRUD | — | — | — | — | V | — |
| grades / fees | CRUD | CRUD | — | V (fees) | — | — | VCE | — |
| expenses / revenues / reports | CRUD | CRUD | — | CRUD | — | — | — | — |
| users | CRUD | VCE | — | — | — | — | — | — |
| settings | CRUD | — | — | — | — | — | — | — |
| activity | CRUD | CRUD | CRUD | CRUD | VCE | CRUD | VCE | VCE |

The superadmin has `platform` CRUD + dashboard only, and no access to any company's business data through the API.

## Dashboard and reports

### GET /api/dashboard

Auth required. Company-scoped totals for sales, purchases, expenses, revenues, fees, income, outgo, net profit, inventory value, payroll net, and counts (products, customers, employees, students, low stock). For the superadmin it returns the platform summary instead.

### GET /api/reports/summary?from=YYYY-MM-DD&to=YYYY-MM-DD

Auth required, `reports` view permission (admin/manager/accountant). Company-scoped date-filtered sales/purchases/expenses/revenues/fees, profit, inventory value and low-stock list, payroll net, attendance counts, and school fees/average grade. Add `&format=csv` to download a CSV summary (requires `reports.export`). Kept for compatibility; the UI uses the Reports Center below.

### Reports Center

| Method | Endpoint | Notes |
| --- | --- | --- |
| GET | `/api/reports/list` | Only the reports allowed for the caller (role + custom permissions + company enabled modules) |
| GET | `/api/reports/:type?from=&to=` | One report: summary cards, columns, rows, chart data, company branding. `403` when the report is outside the caller's permissions |
| GET | `/api/reports/:type?format=csv` | Same report as CSV download, requires `reports.export` capability |

Report types by category — **sales:** `sales`, `top_products`, `customers`; **inventory:** `inventory`, `low_stock`, `stock_movements`, `warehouse_value`; **accounting:** `purchases`, `suppliers`, `profit`, `expenses`, `revenues`, `journal`, `ledger`, `trial_balance`, `income_statement`, `balance_sheet`, `account_statement`; **hr:** `attendance`, `payroll`, `employees`, `tasks`; **school:** `grades`, `fees`, `students`.

Default visibility: accountant = sales/top products/customers/purchases/suppliers/profit/expenses/revenues (no HR payroll, no warehouse); HR = attendance/payroll/employees/tasks (no inventory/profit); warehouse = inventory/low stock/stock movements/warehouse value/tasks; sales = sales/top products/customers/tasks; teacher = grades/fees/students/attendance/tasks; employee = own tasks/attendance (scoped to their employee record); admin/manager = all reports enabled for the company activity. `customPermissions.reports: { "inventory": true }` grants or revokes individual reports per account.

## Accounting (chart of accounts + journal)

Modules `accounts` and `journal` are part of every activity preset. Default access: admin/manager/accountant full; HR/warehouse/sales/teacher/employee have no accounting entries. Capabilities: `accounting.manual_journal`, `accounting.manage_accounts`.

| Method | Endpoint | Notes |
| --- | --- | --- |
| GET/POST/PUT/DELETE | `/api/accounts[/:id]` | Chart of accounts via generic CRUD. `code` unique per company; system accounts cannot be deleted or have their code changed; writes need `accounting.manage_accounts` |
| GET | `/api/journal?from=&to=&sourceType=&account=&q=` | Journal entries of own company with lines, totals, Arabic direction text, source document |
| GET | `/api/journal/:id` | One entry (404 for another company's entry) |
| POST | `/api/journal` | Manual entry: `date`, `description`, `sourceRef`, `lines[{accountCode,debit,credit,memo}]`. Rejected `400` when unbalanced or account unknown |
| DELETE | `/api/journal/:id` | Manual entries only; automatic entries are removed by editing/deleting their source document |

Automatic entries are generated/regenerated on create/update/delete of `sales`, `purchases`, `expenses`, `revenues`, `payroll`, `students` (fees accrual), `fees` (collection), and manual `stockMovements` adjustments. `revenues.source` and `expenses.category` are required (`400` otherwise) because they decide the accounting direction. Accounting report types: `journal`, `ledger`, `trial_balance`, `income_statement`, `balance_sheet`, `account_statement` (ledger/statement accept `&account=CODE`).

### Accounting direction table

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

## Settings and admin

| Method | Endpoint | Notes |
| --- | --- | --- |
| PUT | `/api/settings` | Company admin only, own company. Body: `companyName`, `currency`, `taxRate`, `theme`, `whatsapp`, `logo`, `primaryColor`; name/logo/color/currency sync back to the company record |
| POST | `/api/admin/reset` | Company admin only. Deletes only own-company business data and reseeds that company's demo dataset; users and other companies untouched |
| POST | `/api/admin/import` | Company admin only. Replaces only own-company data with a backup JSON; every imported record is forced into the caller's company, superadmin users are skipped, emails clashing with other companies are skipped, seat limit enforced. Imported users without a password keep their existing hash, new users get `password123` |

## Status codes

`200` ok, `201` created, `400` bad request / cross-tenant reference, `401` missing/invalid token or credentials, `403` role/module not allowed, seat limit reached, or company suspended/expired (`code: "company_blocked"`), `404` unknown collection/record or another company's record, `409` duplicate email/slug/id, `503` database unavailable.


## Activity catalog

Company creation requires an `activity`. Each activity presets `enabledModules` and suggested roles; the superadmin then toggles modules freely (step 2 of the wizard). Editing a company's activity does not overwrite its modules unless new `enabledModules` are sent (the UI offers "apply activity preset").

| Activity | Label (EN) | Preset focus |
| --- | --- | --- |
| `trade` | General Trade | Inventory, warehouses, sales, suppliers/purchases, projects, HR, accounting |
| `retail` | Retail / Shop | Inventory, sales, purchases, HR, accounting |
| `wholesale` | Wholesale & Distribution | Trade preset |
| `services` | Services | Customers, sales, projects, tasks, HR, accounting |
| `software` | Software & IT | Services preset |
| `school` | School | Students, teachers, classes, grades, fees, HR, accounting |
| `training_center` | Training Center | School preset + customers/sales |
| `clinic` | Clinic / Medical Center | Inventory, sales, purchases, projects, HR, accounting |
| `restaurant` | Restaurant | Inventory, sales, purchases, HR, accounting |
| `cafe` | Cafe | Restaurant preset |
| `factory` | Factory / Manufacturing | Inventory, sales, purchases, projects, HR, accounting |
| `construction` | Construction | Products/warehouses/stock, sales, purchases, projects, HR, accounting |
| `real_estate` | Real Estate | Customers, sales, projects, HR, accounting |
| `logistics` | Logistics & Shipping | Inventory, sales, purchases, projects, HR, accounting |
| `agriculture` | Agriculture | Inventory, sales, purchases, projects, HR, accounting |
| `pharmacy` | Pharmacy | Inventory, sales, purchases, HR, accounting |
| `hotel` | Hotel / Hospitality | Inventory, sales, purchases, projects, HR, accounting |
| `gym` | Gym / Sports Club | Customers, sales, students/classes/fees/teachers, HR, accounting |
| `salon` | Beauty Salon | Products/categories, sales, purchases, HR, accounting |
| `law_office` | Law Office | Customers, sales, projects, HR, accounting |
| `accounting_office` | Accounting Office | Services preset |
| `ecommerce` | E-commerce | Inventory, sales, purchases, projects, HR, accounting |
| `general` / `all` | General / All Activities | Every module (legacy `all` companies keep working) |

All presets include dashboard, HR core (employees/departments/attendance/payroll/tasks), expenses/revenues, reports, users, settings, and activity.

## Granular per-account permissions

Every user has a `role` template plus optional `customPermissions`:

```json
{
  "customPermissions": {
    "modules": { "sales": { "view": true, "delete": false } },
    "capabilities": { "reports.export": false, "sales.discount": true }
  }
}
```

Effective permission = custom override when present for that module/action or capability, otherwise the role matrix/defaults — always intersected with the company's `enabledModules`. Login, `/api/auth/me`, and `/api/bootstrap` return `permissions` (effective module actions), `effectivePermissions` (`{modules, capabilities}`), `capabilities`, and the full `catalog`. The server enforces effective permissions on CRUD, bootstrap, dashboard, reports, users, and settings; the UI sidebar/buttons reflect them.

Fine-grained capabilities: `reports.export`, `reports.print`, `sales.discount`, `sales.delete_invoice`, `sales.view_cost`, `purchases.approve`, `inventory.adjust_stock`, `payroll.view_salaries`, `employees.view_salary`, `attendance.approve`, `fees.discount`, `users.manage`, `users.reset_password`, `settings.branding`, `settings.company`, `data.export`, `data.import`, `data.reset`, and `platform.companies` (superadmin only, never grantable). Enforced where they map to real endpoints: CSV report export, sales discount/delete, purchase approval (status becomes paid), manual stock movements, salary/cost masking in bootstrap/CRUD/dashboard/reports, user management and password resets, branding vs company settings fields, and backup export/import/reset.

### Manager guardrails

- Company admin **and manager** can create accounts for their own people (e.g. an HR account) and edit per-account permissions from the Users page, own company only; seat limit enforced.
- A manager cannot create or promote `admin`/`superadmin` accounts, cannot edit or delete admin/superadmin accounts, and cannot grant module actions or capabilities beyond his own effective permissions (explicit over-grants return `403`; role-template excess is clamped into `customPermissions`).
- Nobody can change their own role or permissions. Company admin can create any company role except superadmin. Superadmin manages any company's users via the platform endpoints.


## POS / ZATCA / AI Assistant / Fingerprint

- `POST /api/pos/checkout` — permission `pos:create` (discount needs `pos.discount` or `sales.discount`). Body: `items[{productId,qty}]`, optional `customerId`, `discount`, `taxRate`, `paymentMethod` (`cash`/`card`), `paidAmount`, `invoiceType` (`simplified`/`standard`), `buyerVat`, `shiftId`. Creates a paid sales invoice (`source:"pos"`), decreases stock, posts the journal entry, updates the shift, and returns `{invoice, shift}` including `changeAmount` and ZATCA QR fields when enabled.
- `POST /api/pos/shifts/open` — `pos:create` + capability `pos.shift_close`; body `openingCash`.
- `POST /api/pos/shifts/:id/close` — `pos:edit` + `pos.shift_close`; body `closingCash`; returns the shift with recomputed totals and `cashDifference`.
- ZATCA: set `vatNumber`, `commercialRegister`, `address`, `zatcaEnabled`, `defaultInvoiceType` via `PUT /api/settings`. Sales invoices then carry `invoiceType`, `buyerVat`, `issuedAt`, `zatcaQr` (Phase-1 TLV, base64) and `zatcaQrSvg`. Phase-2 clearance needs ZATCA onboarding certificates per company and is not performed yet.
- `POST /api/assistant/ask` — permission `assistant:view`; body `{question, lang}` (`ar`/`en`). Answers from company data within the caller's permissions. Optional `OPENAI_API_KEY` only rephrases the grounded answer.
- `POST /api/fingerprint/import` — `fingerprint:create` + capability `fingerprint.import`; body `{rows:[{employeeCode|name, datetime|date+time, type}]}` (max 5000). Returns `{imported, skipped}`.
- `POST /api/fingerprint/punch` — `fingerprint:create`; body `{employeeId, type:"in"|"out"}` for a manual punch.
- `POST /api/fingerprint/api-key` — `fingerprint:edit` + capability `fingerprint.devices`; returns the plain API key once (only its SHA-256 hash is stored), plus `companyId` and endpoint.
- `POST /api/fingerprint/device-punch` — no user session; headers `x-api-key: <key>`, body `{companyId, rows:[...]}` (or a single punch). For a local agent on the device LAN; the cloud cannot pull from LAN devices directly.
- Contracting collections: `contracts` (with `boq[]`), `progressBillings`, `subcontractors`, `siteExpenses`. Real-estate collections: `reProjects`, `reUnits`, `reReservations`, `rePayments`, `reInvestors`. All use the generic CRUD routes with their module permissions and post automatic journal entries where financial.
- New report types: `pos_sales`, `contracting`, `realestate` via `GET /api/reports/:type`.
