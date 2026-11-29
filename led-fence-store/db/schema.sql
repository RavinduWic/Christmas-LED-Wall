CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
INSERT INTO settings(key,value) VALUES
 ('unit_cents','9900'),('usd_lkr','300'),('stock','100'),
 ('product_name','Premium LED Christmas Fence Lights'),
 ('product_desc','Transform your outdoor space into a magical Christmas wonderland with our Premium LED Christmas Fence Lights. Designed to create a beautiful festive atmosphere, these decorative lights are ideal for garden fences, outdoor boundaries, Christmas displays, and seasonal decorations. Bring warmth, brightness, and Christmas magic to your home.')
ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS orders(
 id SERIAL PRIMARY KEY, ref TEXT UNIQUE NOT NULL,
 name TEXT,email TEXT,phone TEXT,address TEXT,city TEXT,country TEXT,postal TEXT,
 qty INT NOT NULL CHECK(qty>0), total_usd_cents INT NOT NULL,
 pay_currency TEXT NOT NULL, pay_amount_cents INT NOT NULL, rate_used NUMERIC NOT NULL,
 status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN('Pending','Paid','Processing','Shipped','Delivered','Cancelled')),
 payment_ref TEXT, stock_deducted BOOLEAN NOT NULL DEFAULT FALSE,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS media(id SERIAL PRIMARY KEY, kind TEXT, url TEXT, sort INT DEFAULT 0);
CREATE TABLE IF NOT EXISTS messages(id SERIAL PRIMARY KEY,name TEXT,email TEXT,body TEXT,created_at TIMESTAMPTZ DEFAULT now());
