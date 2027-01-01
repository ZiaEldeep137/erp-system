# نظام ERP متكامل — ERP System

نظام تخطيط موارد مؤسسات (ERP) متكامل بالعربية، بيجمع إدارة المخزون والمبيعات والمشتريات والموارد البشرية والمشاريع والمهام، وكمان إدارة مدرسية (طلاب ومعلمين وفصول ودرجات ورسوم) ومحاسبة (مصروفات وإيرادات) وتقارير، في مكان واحد يناسب الشركات والمحلات والمدارس.

البيانات حقيقية ومش محلية: الواجهة بتكلم باك إند Node.js + Express شغال على Vercel، وكل البيانات محفوظة في MongoDB Atlas. المتصفح بيحتفظ بس بتوكن تسجيل الدخول. وفي المستقبل هنطوّره بميزات ذكاء اصطناعي فوق نفس طبقة الـAPI والتقارير النظيفة دي.

## Live Links

- Frontend: https://ziaeldeep137.github.io/erp-system/
- Backend API: https://erp-system-backend.vercel.app
- Health check: https://erp-system-backend.vercel.app/api/health

## Demo Accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | admin@erp.local | admin123 |
| Manager | manager@erp.local | manager123 |
| Employee | employee@erp.local | employee123 |
| Teacher | teacher@erp.local | teacher123 |

The login screen also has one-click demo buttons. On first connection to an empty database the backend auto-seeds Arabic demo data (products, customers, invoices, employees, students, grades, accounting) so the system is populated immediately.

## Features

- Dashboard with KPIs, sales charts, recent invoices, low-stock alerts and activity log
- Inventory: products, categories, warehouses, stock movements with automatic adjustments
- Sales and purchase invoices with items, discount, tax, printable view, automatic stock and partner balance updates
- Customers and suppliers with pending balances
- HR: employees, departments, attendance, payroll with automatic net, projects and tasks
- School: students, teachers, classes, grades, fee payments with automatic payment status
- Accounting: expenses, revenues, profit summary
- Reports with date filter, CSV export and print view
- Role-based access (admin / manager / employee / teacher), JWT auth, bcrypt password hashing
- Settings, JSON backup export/import, demo reset (admin)
- Arabic RTL responsive UI, dark/light theme

## Architecture

```
index.html + assets/          Frontend (GitHub Pages), API client in assets/js/data.js
backend/src/index.js          Express API, exported for Vercel serverless
backend/src/models.js         Mongoose models for every collection
backend/src/seed.js           Auto-seed, reset, import logic
backend/src/seedData.js       Arabic demo dataset
backend/seed.js               Manual seed script
backend/vercel.json           Vercel routing to src/index.js
docs/                         Full documentation
```

The API base URL is one line in `index.html`:

```html
<script>
window.ERP_API_URL = "https://erp-system-backend.vercel.app";
</script>
```

## Documentation

- [docs/README.md](docs/README.md) — overview and architecture
- [docs/API.md](docs/API.md) — every endpoint with examples
- [docs/DATABASE.md](docs/DATABASE.md) — MongoDB collections, fields, relations
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — MongoDB Atlas + Vercel deployment
- [docs/USER_GUIDE.md](docs/USER_GUIDE.md) — دليل المستخدم بالعربية

## Run Locally

Backend (needs a MongoDB Atlas connection string):

```bash
cd backend
npm install
MONGODB_URI="mongodb+srv://<username>:<password>@<cluster>.mongodb.net/erp-system" JWT_SECRET="change-me" npm start
```

Frontend: serve the repository root with any static server and point `window.ERP_API_URL` in `index.html` at your backend, for example `http://localhost:4000`.

Environment variables are documented in `backend/.env.example` and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Never commit real secrets.

## Future AI

No AI features ship today and there are no fake AI buttons. The clean REST API plus `/api/dashboard`, `/api/reports/summary` and the activity log are the attach points for a future AI assistant (company numbers Q&A, low-stock prediction, automatic report summaries).
