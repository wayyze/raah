import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import app from '../dist/server/index.js';
import {advertisedContact} from '../src/matching.js';
import {validApplication} from '../src/tracker.js';
import {searchJobs} from '../src/feeds.js';
import {officialFixture} from './member-fixtures.mjs';

const application={id:'opening-1',title:'Designer',company:'Company',location:'Berlin',contact:'',applied:'2026-12-01',status:'Awaiting reply',followup:'2026-12-08'};
test('application API isolates accounts, preserves duplicate confirmations and rejects stale edits',async()=>{
 const db=new DatabaseSync(':memory:');
 for(const file of ['0000_memberships','0001_applications','0002_listing'])db.exec(readFileSync('drizzle/'+file+'.sql','utf8'));
 for(const user of ['alice','bob'])db.prepare('INSERT INTO memberships(user_id,trial_end) VALUES(?,?)').run(user,Date.now()/1000+3600);
 const DB={prepare(sql){return {bind(...args){const q=db.prepare(sql);return {first:()=>q.get(...args),run:()=>({meta:q.run(...args)}),all:()=>({results:q.all(...args)})};}};}};
 const request=(user,method='GET',body,origin='https://atlas.test')=>app.fetch(new Request('https://atlas.test/api/applications',{method,headers:{origin,'oai-authenticated-user-id':user},body:body?JSON.stringify(body):undefined}),{DB});
 assert.equal((await request('', 'GET')).status,401);
 assert.equal((await request('alice','POST',application,'https://foreign.test')).status,403);
 const first=(await (await request('alice','POST',application)).json()).application;
 assert.equal(first.version,1);
 const duplicate=(await (await request('alice','POST',{...application,title:'duplicate'})).json()).application;
 assert.deepEqual(first,duplicate);
 assert.equal((await (await request('bob')).json()).applications.length,0);
 assert.equal((await request('bob','PUT',{...first,status:'Replied',followup:''})).status,409);
 assert.equal((await request('alice','PUT',{...first,status:'Replied',followup:''})).status,200);
 assert.equal((await request('alice','PUT',first)).status,409);
 await request('bob','POST',{...application,title:'Bob’s role'});
 const rows=(await (await request('alice')).json()).applications;
 assert.equal(rows.length,1);assert.equal(rows[0].status,'Replied');assert.equal(rows[0].followup,'');
 db.close();
});
test('accept only valid application dates and recruiter email or profile addresses',()=>{
 for(const info of [{applied:'2026-02-30'},{contact:'javascript:bad'},{contact:'https://linkedin.com.example.org/in/fake'},{contact:'https://www.linkedin.com/search/results/people/'},{status:'Rejected'}])assert.equal(validApplication({...application,...info}),false);
 assert.equal(advertisedContact({html:'<p>Recruiter: <a href="https://www.linkedin.com/in/recruiter-name">Alex</a></p>'}),'https://www.linkedin.com/in/recruiter-name');
 assert.equal(advertisedContact({html:'For disability accommodation during recruitment write to assistance@firm.test.'}),'');
});
test('search omits sponsor-matched openings without a direct recruitment contact',async()=>{
 const result=await searchJobs('Designer','',async url=>{
   const official=officialFixture(url,['Figma']);if(official)return official;
   const job=(id,content)=>({id,title:'Designer',content,absolute_url:'https://job-boards.greenhouse.io/figma/jobs/'+id});
   if(new URL(url).pathname.endsWith('/figma/jobs'))return Response.json({jobs:[job(1,'Apply online'),job(2,'For recruitment enquiries email careers@firm.test.')]});
   return Response.json({jobs:[],content:[]});
 });
 assert.equal(result.jobs.length,1);assert.equal(result.jobs[0].recruiterContact,'careers@firm.test');assert.equal(result.withoutContact,1);
});
test('explicit mode needs affirmative advert evidence and general discovery bypasses the UK register',async()=>{
 const listings=['We provide visa sponsorship for this role.','Visa sponsorship is not available.','No mention of immigration.'].map((text,i)=>({id:i+1,title:'Designer',content:text+'\nFor recruitment enquiries contact careers@firm.test.',absolute_url:'https://job-boards.greenhouse.io/figma/jobs/'+(i+1)}));
 const fetcher=async url=>Response.json(new URL(url).pathname.endsWith('/figma/jobs')?{jobs:listings}:{jobs:[],content:[]});
 const explicit=await searchJobs('Designer','',fetcher,'explicit');
 assert.equal(explicit.jobs.length,1);assert.match(explicit.jobs[0].sponsorQuote,/provide visa sponsorship/);
 const general=await searchJobs('Designer','',fetcher,'general');assert.equal(general.jobs.length,3);assert.ok(general.jobs.every(j=>j.matchText && j.recruiterContact));
});
test('pilot permits discovery without a trial and blocks checkout even with a configured merchant',async()=>{
 const headers={'oai-authenticated-user-id':'pilot'};
 assert.equal((await app.fetch(new Request('https://test.invalid/api/access',{headers}),{})).status,200);
 assert.equal((await app.fetch(new Request('https://test.invalid/account/checkout',{headers,method:'POST'}),{STRIPE_SECRET_KEY:'unused'})).status,403);
});
