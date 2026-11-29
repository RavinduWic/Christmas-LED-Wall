# Lumière Noël – Christmas LED Fence store

Node/Express + PostgreSQL + PayHere. Frontend is a single HTML page (Tailwind CDN) in `public/`; admin at `/admin.html`.

## Run locally
1. `createdb ledstore && psql ledstore -f db/schema.sql`
2. `cp .env.example .env` and fill in `DATABASE_URL`, `ADMIN_TOKEN`, PayHere sandbox credentials.
3. `npm install && npm test && npm start` then open http://localhost:3000
4. PayHere must reach `BASE_URL/api/payhere/notify`: expose localhost with a tunnel (e.g. ngrok) and set `BASE_URL` to it.

## PayHere setup
Create a sandbox account at sandbox.payhere.lk, add your domain under Domains & Credentials, copy Merchant ID and Merchant Secret into `.env`. Keep `PAYHERE_SANDBOX=true` until a full test payment succeeds, then set false with live credentials. Confirm which settlement currency your account supports (`PAYHERE_CURRENCY`). Orders become Paid only via the verified md5sig notification, with amount and currency checked; duplicate notifications are no-ops.

## Deploy
Vercel is serverless, so this Express server fits better on Render, Railway or Fly.io with managed Postgres (Supabase, Neon). Set the same env vars, run `db/schema.sql`, and note uploads in `public/uploads` need persistent storage (use a volume or S3/Supabase Storage).

## Not yet done
Real product media, final specs/policies text, live-payment testing, and a Next.js/React port if you require that stack.

## Push to GitHub
```
git init && git add . && git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/<you>/<repo>.git
git push -u origin main
```
`.env` is git-ignored: never commit real keys.
