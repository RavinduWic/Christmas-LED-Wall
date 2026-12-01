import 'dotenv/config';import express from 'express';import pg from 'pg';import crypto from 'crypto';
import nodemailer from 'nodemailer';import multer from 'multer';import fs from 'fs';
import {priceCents,parseQty,toLkrCents,fmt} from './lib/pricing.js';
const e=process.env,app=express(),db=new pg.Pool({connectionString:e.DATABASE_URL});
const md5=s=>crypto.createHash('md5').update(s).digest('hex').toUpperCase();
const SECRET=()=>md5(e.PAYHERE_MERCHANT_SECRET||'');
fs.mkdirSync('public/uploads',{recursive:true});
const up=multer({dest:'public/uploads',limits:{fileSize:60e6}});
app.use(express.urlencoded({extended:false}));app.use(express.json());app.use(express.static('public'));
const mail=e.SMTP_URL?nodemailer.createTransport(e.SMTP_URL):null;
const settings=async()=>Object.fromEntries((await db.query('SELECT * FROM settings')).rows.map(r=>[r.key,r.value]));
const admin=(q,s,n)=>q.get('x-admin-token')===e.ADMIN_TOKEN&&e.ADMIN_TOKEN?n():s.status(401).json({error:'unauthorized'});

app.get('/api/config',async(q,s)=>{const c=await settings();
 s.json({name:c.product_name,desc:c.product_desc,unitCents:+c.unit_cents,rate:+c.usd_lkr,stock:+c.stock,
 media:(await db.query('SELECT kind,url FROM media ORDER BY sort,id')).rows});});

// Server recomputes price from DB settings; client totals are never trusted.
app.post('/api/checkout',async(q,s)=>{
 const b=q.body,qty=parseQty(b.qty),c=await settings();
 if(!qty)return s.status(400).json({error:'Invalid quantity'});
 for(const f of['name','email','phone','address','city','country','postal'])if(!String(b[f]||'').trim())return s.status(400).json({error:`Missing ${f}`});
 if(qty>+c.stock)return s.status(409).json({error:'Not enough stock'});
 const {total}=priceCents(qty,+c.unit_cents),cur=e.PAYHERE_CURRENCY||'LKR';
 const pay=cur==='LKR'?toLkrCents(total,c.usd_lkr):total, ref='LED'+Date.now().toString(36).toUpperCase()+crypto.randomBytes(2).toString('hex').toUpperCase();
 await db.query(`INSERT INTO orders(ref,name,email,phone,address,city,country,postal,qty,total_usd_cents,pay_currency,pay_amount_cents,rate_used)
  VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,[ref,b.name,b.email,b.phone,b.address,b.city,b.country,b.postal,qty,total,cur,pay,c.usd_lkr]);
 const amount=fmt(pay),[first,...rest]=b.name.trim().split(' ');
 const fields={merchant_id:e.PAYHERE_MERCHANT_ID,return_url:`${e.BASE_URL}/?order=${ref}&result=return`,cancel_url:`${e.BASE_URL}/?order=${ref}&result=cancel`,
  notify_url:`${e.BASE_URL}/api/payhere/notify`,order_id:ref,items:c.product_name+' x'+qty,currency:cur,amount,
  first_name:first,last_name:rest.join(' ')||'-',email:b.email,phone:b.phone,address:b.address,city:b.city,country:b.country,
  hash:md5(e.PAYHERE_MERCHANT_ID+ref+amount+cur+SECRET())};
 s.json({action:e.PAYHERE_SANDBOX==='false'?'https://www.payhere.lk/pay/checkout':'https://sandbox.payhere.lk/pay/checkout',fields,ref});});

// Server-to-server notification: the ONLY place an order becomes Paid.
app.post('/api/payhere/notify',async(q,s)=>{
 const b=q.body,sig=md5(b.merchant_id+b.order_id+b.payhere_amount+b.payhere_currency+b.status_code+SECRET());
 if(b.merchant_id!==e.PAYHERE_MERCHANT_ID||sig!==String(b.md5sig||'').toUpperCase())return s.sendStatus(400);
 const cl=await db.connect();try{await cl.query('BEGIN');
  const o=(await cl.query('SELECT * FROM orders WHERE ref=$1 FOR UPDATE',[b.order_id])).rows[0];
  if(!o){await cl.query('ROLLBACK');return s.sendStatus(404);}
  if(b.status_code==='2'&&o.status==='Pending'&&!o.stock_deducted){ // idempotent: duplicates are no-ops
   if(fmt(o.pay_amount_cents)!==Number(b.payhere_amount).toFixed(2)||o.pay_currency!==b.payhere_currency){await cl.query('ROLLBACK');return s.sendStatus(400);}
   await cl.query("UPDATE orders SET status='Paid',payment_ref=$2,stock_deducted=true WHERE id=$1",[o.id,b.payment_id]);
   await cl.query("UPDATE settings SET value=GREATEST(value::int-$1,0)::text WHERE key='stock'",[o.qty]);
   await cl.query('COMMIT');
   const t=`Thanks ${o.name}! Order ${o.ref}: ${o.qty} x LED Fence Lights, paid ${o.pay_currency} ${fmt(o.pay_amount_cents)}. Payment ref: ${b.payment_id}.`;
   mail?mail.sendMail({from:e.MAIL_FROM,to:o.email,subject:'Order confirmation '+o.ref,text:t}).catch(console.error):console.log('[email]',t);
  }else if(['-1','-2','-3'].includes(b.status_code)&&o.status==='Pending'){await cl.query("UPDATE orders SET status='Cancelled' WHERE id=$1",[o.id]);await cl.query('COMMIT');}
  else await cl.query('COMMIT');
  s.sendStatus(200);}catch(x){await cl.query('ROLLBACK');console.error(x);s.sendStatus(500);}finally{cl.release();}});

app.get('/api/order/:ref',async(q,s)=>{const o=(await db.query('SELECT ref,qty,status,payment_ref,pay_currency,pay_amount_cents,created_at FROM orders WHERE ref=$1',[q.params.ref])).rows[0];o?s.json(o):s.sendStatus(404);});
app.post('/api/contact',async(q,s)=>{const{name,email,body}=q.body;if(!name||!email||!body)return s.sendStatus(400);await db.query('INSERT INTO messages(name,email,body) VALUES($1,$2,$3)',[name,email,body]);s.json({ok:true});});

// Admin
app.get('/api/admin/summary',admin,async(q,s)=>{
 const o=(await db.query('SELECT * FROM orders ORDER BY id DESC')).rows;
 const paid=o.filter(x=>['Paid','Processing','Shipped','Delivered'].includes(x.status));
 s.json({orders:o,settings:await settings(),revenueUsdCents:paid.reduce((a,x)=>a+x.total_usd_cents,0),units:paid.reduce((a,x)=>a+x.qty,0),paidCount:paid.length});});
app.post('/api/admin/order/:id/status',admin,async(q,s)=>{
 if(!['Pending','Paid','Processing','Shipped','Delivered','Cancelled'].includes(q.body.status))return s.sendStatus(400);
 await db.query('UPDATE orders SET status=$1 WHERE id=$2',[q.body.status,q.params.id]);s.json({ok:true});});
app.post('/api/admin/settings',admin,async(q,s)=>{
 const ok=['unit_cents','usd_lkr','stock','product_name','product_desc'];
 for(const[k,v]of Object.entries(q.body))if(ok.includes(k))await db.query('INSERT INTO settings VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=$2',[k,String(v)]);s.json({ok:true});});
app.post('/api/admin/media',admin,up.single('file'),async(q,s)=>{
 const kind=q.file.mimetype.startsWith('video')?'video':'image';
 await db.query('INSERT INTO media(kind,url) VALUES($1,$2)',[kind,'/uploads/'+q.file.filename]);s.json({ok:true});});
app.listen(process.env.PORT||3000,()=>console.log('http://localhost:3000'));
