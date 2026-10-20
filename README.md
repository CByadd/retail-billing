# Retail Billing

Point-of-sale billing app: Spring Boot 4 (Java 25) API + React 19 UI, packaged as **one jar**.

- **Explore (POS):** category filter, item search, live stock, cart, customer details, cash or UPI (Razorpay), printable receipt; phone-friendly
- **Dashboard:** today's sales and order count, recent orders
- **Order history:** paginated, receipt reprint
- **Admin:** manage categories (add/edit/delete, colour + image), items (add/edit/delete, price, stock, image), users (ADMIN / cashier)
- **Stock:** taken atomically when an order is placed (two tills can never oversell); returned if a UPI payment is cancelled or fails
- JWT auth with roles, login lockout (5 failures per IP + email = 15 min), Flyway migrations, server-side pricing (client prices are never trusted), RFC 9457 error responses

## Run locally (no database needed)

The `dev` profile uses an embedded H2 file database in `backend/data/` and signs you in as
`admin@retail.local` with the password in `backend/src/main/resources/application-dev.properties`.

```bash
cd frontend && npm install && npm run build
```

```bash
cd backend && ./mvnw package -DskipTests && java -jar target/billing-0.0.1-SNAPSHOT.jar --spring.profiles.active=dev
```

Open http://localhost:8080.

For UI hot reload, keep the backend running and use `npm run dev` in `frontend/` (http://localhost:5173, proxies `/api`).

## Production (PostgreSQL)

Create the database once (`psql -U postgres -c "CREATE DATABASE retail_billing"`), then run the jar with:

| Variable | Required | Meaning |
|---|---|---|
| `DB_URL` | no | full JDBC URL; or give `DB_HOST` / `DB_PORT` / `DB_NAME` (defaults `localhost` / `5432` / `retail_billing`) |
| `DB_USERNAME` / `DB_PASSWORD` | yes | database credentials |
| `JWT_SECRET` | yes | 32+ random characters; if unset, every restart signs everyone out |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | first start | first admin account; if the password is unset one is generated and printed in the log once |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | no | enables UPI; without them only cash is offered |
| `RAZORPAY_WEBHOOK_SECRET` | with UPI | Razorpay Dashboard → Webhooks: URL `https://<your-host>/api/webhooks/razorpay`, event `order.paid`. Completes orders even if the till browser closed mid-payment |
| `TAX_RATE` | no | default `0.01` (1%) |
| `PORT` | no | HTTP port, default `8080` (Render sets it) |
| `APP_TIME_ZONE` | no | for "today" on the dashboard, default `Asia/Kolkata` |

Health check: `GET /actuator/health`. Put it behind HTTPS (reverse proxy) in production.

Behind a reverse proxy, also set `SERVER_FORWARD_HEADERS_STRATEGY=native` so the login lockout sees real client IPs (only when the proxy overwrites `X-Forwarded-For`; otherwise clients could spoof it).

After upgrading from a version without stock, existing items start at 0 stock: set stock in **Manage Items** before selling.

## Deploy: Vercel (UI) + Render (API + PostgreSQL)

```
browser ──► Vercel (React UI) ──/api, /uploads──► Render web service (Spring Boot) ──► Render PostgreSQL
```

Uploaded images are stored in PostgreSQL, so nothing is lost when Render's free instance restarts.

1. **Render:** Dashboard → New → **Blueprint** → choose this repo. `render.yaml` creates `retail-billing-api` and
   `retail-billing-db` (Singapore) and connects them. Enter `ADMIN_EMAIL` / `ADMIN_PASSWORD` when asked; Razorpay keys are optional.
2. Note the service URL. If it isn't `https://retail-billing-api.onrender.com`, update both URLs in `frontend/vercel.json`.
3. **Vercel:** Add New → Project → import this repo → **Root Directory: `frontend`** → Deploy.
4. Open the Vercel URL and sign in with the admin you set in step 1.
5. For UPI, point the Razorpay webhook at `https://<vercel-or-render-host>/api/webhooks/razorpay`.

Free-tier limits: the Render service sleeps after 15 idle minutes (first request then takes about a minute; the UI says
"Server is waking up"), and **the free database is deleted 30 days after creation** unless upgraded (Basic, about $6/month).
Behind Vercel all requests reach Render from Vercel's IPs, so the login lockout effectively applies per account.

## Tests

```bash
cd backend && ./mvnw test
```
