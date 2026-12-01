// All money in integer cents (USD). No floating point on the payable path.
export const UNIT_CENTS = 9900;
export function parseQty(v){const n=Number(v);return v!==''&&v!==null&&Number.isInteger(n)&&n>=1&&n<=1000?n:null;}
export function priceCents(n,unit=UNIT_CENTS){
  if(!Number.isInteger(n)||n<1) throw new Error('invalid quantity');
  const gross=unit*n;
  const total=n===1?gross:Math.round(gross*99/100);
  return {gross,total,discount:gross-total};
}
export function toLkrCents(usdCents,rate){return Math.round(usdCents*Number(rate));}
export const fmt=(c)=>(c/100).toFixed(2);
