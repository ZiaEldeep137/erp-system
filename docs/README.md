# ERP System Documentation

نظام ERP متكامل بالعربية للشركات والمحلات والمدارس: مخزون ومبيعات ومشتريات وموارد بشرية وإدارة مدرسية ومحاسبة وتقارير، ببيانات حقيقية على MongoDB Atlas وباك إند على Vercel.

## Live links

- Frontend: https://ziaeldeep137.github.io/erp-system/
- Backend API: https://erp-system-backend-bay.vercel.app
- Health check: https://erp-system-backend-bay.vercel.app/api/health

## Architecture

```
Browser (GitHub Pages frontend)
  index.html + assets/css/style.css + assets/js/data.js (API client) + assets/js/app.js (UI)
        |
        | HTTPS + JWT
        v
Vercel (backend/ Express serverless)
  backend/src/index.js  -> routes, auth, business rules
  backend/src/models.js -> Mongoose models
  backend/src/seed.js   -> auto-seed, reset, import
  backend/src/seedData.js -> Arabic demo dataset
        |
        v
MongoDB Atlas (database: erp-system)
```

The frontend stores no business data locally. Browser storage holds only the JWT auth token, the chosen UI language (Arabic/English), and the theme preference. On login the frontend calls `GET /api/bootstrap` and keeps an in-memory cache for fast rendering; every create/update/delete goes to the API and the cache is reloaded from the server, so stock, balances and fees always reflect server-side rules.

## Documents

- [API.md](API.md) — every endpoint, auth, request/response examples
- [DATABASE.md](DATABASE.md) — MongoDB collections, fields and relations
- [DEPLOYMENT.md](DEPLOYMENT.md) — MongoDB Atlas + Vercel deployment steps and env vars
- [USER_GUIDE.md](USER_GUIDE.md) — دليل المستخدم بالعربية لكل موديول

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | admin@erp.local | admin123 |
| Manager | manager@erp.local | manager123 |
| Employee | employee@erp.local | employee123 |
| Teacher | teacher@erp.local | teacher123 |

## Accounts, language and WhatsApp

The UI is bilingual (Arabic RTL / English LTR) with a toggle in the top bar and on the login screen. The avatar menu offers profile editing (name, email, WhatsApp phone, job title, department, photo), change password, WhatsApp contact, and logout. Forgot/reset password works by emailed link when SMTP env vars are set; optional CallMeBot env vars enable free WhatsApp admin alerts to the admin's own number. See [DEPLOYMENT.md](DEPLOYMENT.md) sections 5 and 6.

## Future AI

No AI features ship today and there are no fake AI buttons. AI features attach later on top of the same REST API and the dashboard/reports aggregates (`/api/dashboard`, `/api/reports/summary`) plus the `activity` collection, for example a smart assistant answering questions about company numbers, low-stock prediction, and automatic report summaries.
