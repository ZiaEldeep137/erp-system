# API Documentation

Base URL: `https://erp-system-backend-bay.vercel.app`

All responses are JSON. Errors return `{ "error": "message" }` with a matching HTTP status.

## Authentication

Login returns a JWT valid for 7 days. Send it on every protected request:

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
  "user": { "id": "u-admin", "name": "أحمد الشاذلي", "email": "admin@erp.local", "role": "admin", "phone": "", "avatar": "", "title": "مدير النظام", "department": "الإدارة" }
}
```

Wrong credentials return `401`.

### GET /api/auth/me

Returns `{ "user": { ... } }` for the token owner, including profile fields `phone`, `avatar`, `title`, `department`. Password hashes and reset-token fields are never returned.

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

Returns company settings (name, currency, tax rate, theme, WhatsApp number) for the login screen. No auth required.

## Bootstrap

### GET /api/bootstrap

Auth required. Returns settings plus every collection in one response, which the frontend uses as its in-memory cache:

```json
{
  "settings": { "companyName": "...", "currency": "EGP", "taxRate": 14, "theme": "dark" },
  "users": [], "categories": [], "warehouses": [], "products": [],
  "stockMovements": [], "customers": [], "sales": [], "suppliers": [],
  "purchases": [], "departments": [], "employees": [], "attendance": [],
  "payroll": [], "projects": [], "tasks": [], "classes": [], "students": [],
  "teachers": [], "grades": [], "fees": [], "expenses": [], "revenues": [],
  "activity": []
}
```

Non-admin users receive only their own record in `users`.

## Generic CRUD

Collections: `users`, `categories`, `warehouses`, `products`, `stockMovements`, `customers`, `sales`, `suppliers`, `purchases`, `departments`, `employees`, `attendance`, `payroll`, `projects`, `tasks`, `classes`, `students`, `teachers`, `grades`, `fees`, `expenses`, `revenues`, `activity`.

| Method | Endpoint | Notes |
| --- | --- | --- |
| GET | `/api/:collection` | List. Optional `?q=text` search, `?limit=n&offset=n` pagination |
| GET | `/api/:collection/:id` | One record, `404` if missing |
| POST | `/api/:collection` | Create. Client may send `id`; otherwise server generates one |
| PUT/PATCH | `/api/:collection/:id` | Update (merged with existing record) |
| DELETE | `/api/:collection/:id` | Admin/manager only |

Rules enforced server-side:

- `users` collection is admin only. Passwords are bcrypt-hashed, never returned. Creating a user requires `email` + `password`; updating with an empty/absent password keeps the old one. Duplicate emails return `409`. Deleting your own account returns `400`.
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

## Dashboard and reports

### GET /api/dashboard

Auth required. Totals for sales, purchases, expenses, revenues, fees, income, outgo, net profit, inventory value, payroll net, and counts (products, customers, employees, students, low stock).

### GET /api/reports/summary?from=YYYY-MM-DD&to=YYYY-MM-DD

Auth required. Date-filtered sales/purchases/expenses/revenues/fees, profit, inventory value and low-stock list, payroll net, attendance counts, and school fees/average grade. Add `&format=csv` to download a CSV summary.

## Settings and admin

| Method | Endpoint | Notes |
| --- | --- | --- |
| PUT | `/api/settings` | Admin only. Body: `companyName`, `currency`, `taxRate`, `theme` |
| POST | `/api/admin/reset` | Admin only. Deletes all data and reseeds the Arabic demo dataset |
| POST | `/api/admin/import` | Admin only. Replaces all data with a backup JSON exported from Settings. User passwords are preserved by email when present in the backup export flow; imported users without a password keep their existing hash, new users get `password123` |

## Status codes

`200` ok, `201` created, `400` bad request, `401` missing/invalid token or credentials, `403` role not allowed, `404` unknown collection/record, `409` duplicate email, `503` database unavailable.
