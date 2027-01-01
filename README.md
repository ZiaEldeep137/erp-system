# ERP System — Business, Inventory, HR, School & Accounting

A complete, bilingual (Arabic / English) ERP system that brings inventory, sales, purchases, human resources, projects, school management, accounting, and reporting together in one place — built for companies, shops, and schools.

No local data: the frontend talks to a real Node.js + Express backend on Vercel, and every record lives in MongoDB Atlas. The browser only keeps the login token, the chosen language, and the theme. An AI layer is planned on top of the same clean API and reporting data.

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

## Demo Accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | admin@erp.local | admin123 |
| Manager | manager@erp.local | manager123 |
| Employee | employee@erp.local | employee123 |
| Teacher | teacher@erp.local | teacher123 |

The login screen also has one-click demo buttons. On first connection to an empty database, the backend auto-seeds demo data (products, customers, invoices, employees, students, grades, accounting) so the system is populated immediately. Change these passwords before any real use.

## Features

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

### Accounting & Reports
- Expenses and revenues with a live profit summary
- Reports page with date-range filtering: profit summary and margin, sales, top products, purchases, inventory and low stock, attendance and payroll, school fees and grades, expenses by category, revenues by source, and module totals
- CSV export for every report section and a clean print view

### Accounts, Language & WhatsApp
- **Arabic / English toggle** in the top bar and on the login screen; the whole UI switches language and direction (RTL ⇄ LTR) and the choice is remembered
- **Profile menu** from the account avatar: edit name, email, phone (WhatsApp number), job title, department, and profile photo (resized in the browser, stored on the user record), change password, WhatsApp contact, and logout
- **Forgot / reset password:** request a reset link by email (SMTP), open the link, set a new password; tokens are hashed, expire after 1 hour, and are single-use. Admins can also reset any user's password from the Users page
- **WhatsApp:** `wa.me` contact buttons on customers, suppliers, employees, students, and teachers, plus a company WhatsApp number in Settings
- **Optional CallMeBot alerts:** free WhatsApp notifications to the admin's own number on new sales invoices, low stock after a sale, and password reset requests (see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md))

### System
- Role-based access (admin / manager / employee / teacher) enforced in the UI and the API
- JWT authentication, bcrypt password hashing, duplicate-email protection
- Company settings (name, currency, tax rate, theme, WhatsApp number)
- JSON backup export/import and demo data reset (admin only)
- Responsive layout, dark/light theme, Flexbox-only CSS

## Architecture

```
GitHub Pages (frontend)          Vercel (backend)              MongoDB Atlas
index.html + assets/      ───►   Express + Mongoose API  ───►  erp-system database
assets/js/data.js  API client    backend/src/index.js          24 collections
assets/js/app.js   SPA + i18n    backend/src/models.js
                                 backend/src/seed.js  auto-seed / reset / import
```

- The frontend is a single-page app; after login it bootstraps all collections from `GET /api/bootstrap` into memory, and every create/update/delete goes through the API, so stock, balances, and fees are always server truth.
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
npm run seed           # seed if empty
node seed.js --reset   # wipe and reseed demo data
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

## Documentation

- [docs/API.md](docs/API.md) — every endpoint, auth, and examples
- [docs/DATABASE.md](docs/DATABASE.md) — collections, fields, and relations
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — Atlas + Vercel + GitHub Pages, SMTP, and CallMeBot setup
- [docs/USER_GUIDE.md](docs/USER_GUIDE.md) — Arabic user guide per module

## Roadmap: AI Layer

Planned next, on top of the existing API and reports (not included yet):

- AI assistant that answers questions about company numbers (sales, stock, fees, payroll)
- Low-stock and cash-flow predictions from invoice and expense history
- Automatic written summaries for the reports page

## License

MIT — free to use, copy, and build on. Demo accounts and demo data are public by design; change passwords and secrets before real use.
