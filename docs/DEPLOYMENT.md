# Deployment Documentation

Two deployments: backend on Vercel, database on MongoDB Atlas, frontend on GitHub Pages.

## 1. MongoDB Atlas

1. Create a free cluster (M0) at https://cloud.mongodb.com.
2. Database Access: create a database user with read/write access (for example `erp-app`) and a strong password.
3. Network Access: allow access from anywhere (`0.0.0.0/0`) because Vercel serverless functions have dynamic IPs. The database user password is the protection layer; keep it secret.
4. Copy the connection string and set the database name to `erp-system`:

```
mongodb+srv://<username>:<password>@<cluster>.mongodb.net/erp-system?retryWrites=true&w=majority
```

## 2. Backend on Vercel

The `backend/` folder is a self-contained Vercel project. `backend/vercel.json` builds `src/index.js` with `@vercel/node` and routes every request to the Express app, which is exported for serverless (`module.exports = app`) and only listens on a port when run directly.

1. Import the GitHub repository in Vercel, set Root Directory to `backend`.
2. Project name `erp-system-backend` gives the URL `https://erp-system-backend.vercel.app`.
3. Environment variables (Production):

| Variable | Value |
| --- | --- |
| `MONGODB_URI` | Atlas connection string above |
| `JWT_SECRET` | Long random secret used to sign login tokens |
| `FRONTEND_ORIGIN` | Optional. Comma-separated allowed origins, for example `https://ziaeldeep137.github.io`. Leave unset to allow all origins (demo) |
| `PORT` | Only for local runs, default `4000` |

4. Deploy, then verify `GET https://erp-system-backend.vercel.app/api/health` returns `{"ok":true,"database":"connected",...}`. The first request also auto-seeds the demo data if the database is empty.

Local backend run:

```bash
cd backend
npm install
MONGODB_URI="mongodb+srv://..." JWT_SECRET="..." npm start
```

Manual seed / reset:

```bash
cd backend
MONGODB_URI="mongodb+srv://..." npm run seed
MONGODB_URI="mongodb+srv://..." node seed.js --reset
```

## 3. Frontend on GitHub Pages

The repository root is the frontend (`index.html`, `assets/`). GitHub Pages serves it from branch `main`, folder `/ (root)` at https://ziaeldeep137.github.io/erp-system/.

The API address is one obvious line in `index.html`:

```html
<script>
window.ERP_API_URL = "https://erp-system-backend.vercel.app";
</script>
```

Change that line if the backend URL changes, then push. Asset URLs carry a `?v=` cache-bust version; bump it when frontend files change so phones load the new version.

## 4. Verify after deploy

1. `GET /api/health` is ok.
2. Open the frontend, log in with `admin@erp.local` / `admin123` (or the one-click demo button).
3. Dashboard shows seeded KPIs and charts; create a sales invoice and confirm product stock drops and a stock movement appears; open Reports and export a CSV.
4. Log in as employee and confirm delete buttons are gone and only permitted modules show.

## Security notes

- Never commit real `MONGODB_URI` or `JWT_SECRET` values; only `backend/.env.example` placeholders live in git.
- Demo accounts are public by design for training. Before real business use, change demo passwords or delete demo users, set `FRONTEND_ORIGIN`, and rotate `JWT_SECRET`.
