import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {registerMatches,registeredJobs} from '../src/register.js';
import {billingGate,membership} from '../src/billing.js';
const header='Organisation Name,Town/City,County,Type & Rating,Route';
const route='Worker (A rating),Skilled Worker';
test('official legal names and declared trading names match, unrelated employers do not',()=>{
 const csv=[header,'Everest Kitchen Ltd T/A Gurkha Swindon,Swindon,Wiltshire,'+route,'F-Secure (UK) Limited,Gerrards Cross,Buckinghamshire,'+route].join('\r\n');
 const result=registerMatches(csv,['Gurkha Swindon','F-Secure (UK) Ltd','F-Secure'],{published:'2026-12-04'});
 assert.equal(result.size,2);assert.equal(result.get('gurkha swindon').name,'Everest Kitchen Ltd T/A Gurkha Swindon');assert.equal(result.get('f-secure (uk) ltd').published,'2026-12-04');
});
test('two licensees sharing a trading name cannot verify a brand-only advert',()=>{
 const csv=[header,'A Ltd T/A North,London,,'+route,'B Ltd T/A North,Bristol,,'+route].join('\n');
 assert.equal(registerMatches(csv,['North'],{}).size,0);
});
test('CSV keeps quoted commas and multiple routes; register outage withholds every candidate',async()=>{
 const csv=[header,'"Studio, Ltd",London,,'+route,'"Studio, Ltd",London,,Temporary Worker (A rating),Creative Worker'].join('\n');
 assert.equal(registerMatches(csv,['Studio, Ltd'],{}).get('studio ltd').routes.length,2);
 const result=await registeredJobs([{company:'Studio, Ltd'}],async()=>new Response('',{status:503}));
 assert.equal(result.registerStatus,'unavailable');assert.equal(result.eligible.length,0);assert.equal(result.withheld,1);
});
function database(){
 const conn=new DatabaseSync(':memory:');conn.exec(readFileSync('drizzle/0000_memberships.sql','utf8'));
 return {prepare(sql){return {bind(...values){const stmt=conn.prepare(sql);return {first:async()=>stmt.get(...values),run:async()=>stmt.run(...values)};}};}};
}
function req(path,post=false,user='visitor'){
 return new Request('https://atlas.test'+path,{method:post?'POST':'GET',headers:{Origin:'https://atlas.test',...(user?{'oai-authenticated-user-id':user}:{})}});
}
test('one server-owned seven-day trial per account across browsers, including concurrent starts',async()=>{
 const env={DB:database()},start=1000000,end=start+604800;
 await Promise.all([billingGate(req('/account/start',true),env,start),billingGate(req('/account/start',true),env,start+20)]);
 assert.equal((await membership(env,'visitor',end-1)).end,end);
 assert.equal(await billingGate(req('/api/search'),env,end-1),null);
 await billingGate(req('/account/start',true),env,end+1);
 assert.equal((await billingGate(req('/api/search'),env,end+1)).status,402);
 assert.equal((await billingGate(req('/app.js',false,''),env,start)).status,401);
 assert.equal((await membership(env,'other',end)).status,'new');
});
test('checkout validates £10 monthly price and only verifiable active subscriptions restore access',async t=>{
 const env={DB:database(),STRIPE_SECRET_KEY:'test-only',STRIPE_PRICE_ID:'price_test'};await billingGate(req('/account/start',true),env,0);
 let paid=false,amount=999;const checkout=[];
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  const u=new URL(url);const result=x=>Response.json(x);
  if(u.pathname.endsWith('/prices/price_test'))return result({id:'price_test',active:true,currency:'gbp',unit_amount:amount,recurring:{interval:'month',interval_count:1,usage_type:'licensed'}});
  if(u.pathname.endsWith('/customers'))return result({id:'cus_test'});
  if(u.pathname.endsWith('/subscriptions')){assert.equal(u.searchParams.get('customer'),'cus_test');assert.equal(u.searchParams.get('price'),'price_test');return result({data:paid?[{id:'sub_test'}]:[]});}
  if(u.pathname.endsWith('/checkout/sessions')&&!options.body)return result({data:[]});
  if(u.pathname.endsWith('/checkout/sessions')){checkout.push(options.body);return result({url:'https://checkout.stripe.com/test'});}
  throw Error('Unexpected path');
 });
 const now=700000;
 assert.equal((await billingGate(req('/account/checkout',true),env,now)).status,503);
 amount=1000;assert.equal((await billingGate(req('/account/checkout',true),env,now)).status,303);
 assert.equal(checkout[0].get('mode'),'subscription');assert.equal(checkout[0].get('line_items[0][price]'),'price_test');
 assert.equal((await billingGate(req('/api/search'),env,now)).status,402);
 paid=true;assert.equal(await billingGate(req('/api/search'),env,now),null);
});

