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
2. Project name `erp-system-backend`. The live production URL for this deployment is `https://erp-system-backend-bay.vercel.app` (Vercel added a suffix because the plain name was taken).
3. Environment variables (Production):

| Variable | Value |
| --- | --- |
| `MONGODB_URI` | Atlas connection string above |
| `JWT_SECRET` | Long random secret used to sign login tokens |
| `FRONTEND_ORIGIN` | Optional. Comma-separated allowed origins, for example `https://ziaeldeep137.github.io`. Leave unset to allow all origins (demo) |
| `FRONTEND_URL` | Optional. Frontend URL used to build password reset links, default `https://ziaeldeep137.github.io/erp-system/` |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `MAIL_FROM` | Optional. Enables password reset emails (see below) |
| `CALLMEBOT_PHONE` / `CALLMEBOT_APIKEY` | Optional. Enables free WhatsApp admin alerts (see below) |
| `PORT` | Only for local runs, default `4000` |

4. Deploy, then verify `GET https://erp-system-backend-bay.vercel.app/api/health` returns `{"ok":true,"database":"connected",...}`. The first request also auto-seeds the demo companies if the database is empty.

### Multi-tenant migration on an existing database

Deploying the multi-tenant backend over the existing single-company Atlas data needs no manual steps: on boot, if `companies` is empty but data exists, the backend creates a default company from the old settings, backfills `companyId` on all documents/users/settings, and creates the superadmin (`superadmin@erp.local` / `super123`) plus HR/accountant demo users if missing. It is idempotent and deletes nothing. Still, take an Atlas backup/snapshot before deploying, and change the superadmin and demo passwords immediately after. Existing demo logins (admin/manager/employee/teacher `@erp.local`) keep working inside the migrated company.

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
MONGODB_URI="mongodb+srv://..." node seed.js --reset   # wipe + reseed 3 demo companies
```

## 3. Frontend on GitHub Pages

The repository root is the frontend (`index.html`, `assets/`). GitHub Pages serves it from branch `main`, folder `/ (root)` at https://ziaeldeep137.github.io/erp-system/.

The API address is one obvious line in `index.html`:

```html
<script>
window.ERP_API_URL = "https://erp-system-backend-bay.vercel.app";
</script>
```

Change that line if the backend URL changes, then push. Asset URLs carry a `?v=` cache-bust version; bump it when frontend files change so phones load the new version.

## 4. Verify after deploy

1. `GET /api/health` is ok.
2. Open the frontend, log in with `admin@erp.local` / `admin123` (or the one-click demo button).
3. Dashboard shows seeded KPIs and charts; create a sales invoice and confirm product stock drops and a stock movement appears; open Reports and export a CSV.
4. Log in as employee and confirm delete buttons are gone and only permitted modules show.

## 5. Password reset emails (SMTP, optional)

Forgot-password works without email configuration, but the reset link can only reach the user when SMTP is set. Any SMTP provider works; Gmail needs an App Password (Google Account → Security → App passwords), not the normal account password:

| Variable | Example |
| --- | --- |
| `SMTP_HOST` | `smtp.gmail.com` |
| `SMTP_PORT` | `587` (STARTTLS) or `465` (SSL) |
| `SMTP_USER` | `you@gmail.com` |
| `SMTP_PASS` | Gmail App Password (16 characters) |
| `MAIL_FROM` | `ERP System <you@gmail.com>` |

Set them in Vercel → Project → Settings → Environment Variables, then redeploy. Reset tokens are stored hashed, expire after 1 hour, and are single-use. The endpoint always answers with the same generic message, so it never reveals whether an email is registered.

## 6. WhatsApp admin alerts (CallMeBot, optional and free)

CallMeBot sends free WhatsApp messages to your own number only (personal use; it cannot message other people). When configured, the backend alerts the admin on new sales invoices, low stock after a sale, and password reset requests. Sending is fire-and-forget and never blocks or fails a request.

1. Open https://www.callmebot.com/blog/free-api-whatsapp-messages/ and note the current bot number shown there (it changes from time to time).
2. Save that number in your phone contacts and send it this exact WhatsApp message: `I allow callmebot to send me messages`
3. The bot replies with your personal API key.
4. In Vercel environment variables set `CALLMEBOT_PHONE` to your number with country code (for example `+201234567890`) and `CALLMEBOT_APIKEY` to the key from the bot, then redeploy.

Keep the API key secret like a password; never commit it to git. For sending WhatsApp messages to customers or all users (for example OTP codes), the official Meta WhatsApp Cloud API is the right route later — authentication template messages are paid per delivered message.

The in-app WhatsApp buttons (`wa.me` links on customers, suppliers, employees, students, teachers, and the profile menu) need no configuration; set the company number in Settings → Company WhatsApp Number.

## Security notes

- Never commit real `MONGODB_URI`, `JWT_SECRET`, `SMTP_PASS`, or `CALLMEBOT_APIKEY` values; only `backend/.env.example` placeholders live in git.
- Demo accounts are public by design for training. Before real business use, change demo passwords or delete demo users, set `FRONTEND_ORIGIN`, and rotate `JWT_SECRET`.
