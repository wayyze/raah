import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {preferredMarket} from '../src/locations.js';
import {getListing} from '../src/feeds.js';
import {trialRequest,officialFixture} from './member-fixtures.mjs';
import {sponsorship,closedEvidence} from '../src/matching.js';

const places=[{id:'london',place:'London, United Kingdom',sponsor:true},{id:'berlin',place:'Berlin, Germany',sponsor:false}];
const profile={name:'Test Applicant',target:'Facilities Coordinator',experience:'Managed contractors and maintenance work orders.\nI designed packaging and typography in InDesign.',markets:places};
const fm='Facilities Coordinator',designer='Junior Graphic Designer';
const items=[
 {id:101,title:fm,location:{name:'London, UK'},content:'Coordinate contractors and maintenance work orders.'},
 {id:102,title:fm,location:{name:'London, UK'},content:'Manage building services. Visa sponsorship is not currently available.'},
 {id:103,title:fm,location:{name:'London, ON, Canada'},content:'Coordinate work orders.'},
 {id:201,title:designer,location:{name:'Berlin, Germany'},content:'Develop packaging and typography in InDesign.'}
].map(j=>({...j,content:j.content+'\nFor recruitment questions contact talent@company.test.',absolute_url:'https://job-boards.greenhouse.io/figma/jobs/'+j.id}));
function responseFixture(url,settings={}){
 const path=new URL(url).pathname;
 if(settings.outage)return new Response('',{status:503});
 const register=officialFixture(url,['Figma']);if(register)return register;
 if(path.endsWith('/figma/jobs'))return Response.json({jobs:[...items,items[0],null]});
 if(path.includes('/figma/jobs/')){
  const id=Number(path.split('/').at(-1)),job=items.find(j=>j.id===id);
  return settings.closed||!job?new Response('',{status:404}):Response.json(job);
 }
 if(path.endsWith('/jobs'))return Response.json({jobs:[]});
 return Response.json({content:[]});
}
const script=(await readFile('Career-Atlas.html','utf8')).match(/<script>([\s\S]*?)<\/script>/)[1];
function createDesk(stored={profile,saved:[]},settings={},extras={}){
 const handlers={},winEvents={},nodes=new Map(),local=new Map([['career-atlas:v1',JSON.stringify(stored)]]);
 const node=id=>{
  if(!nodes.has(id))nodes.set(id,{value:'',id:id.replace('#',''),isConnected:true,dataset:{},clientWidth:0,clientHeight:0,focus(){},addEventListener:(key,cb)=>handlers[id+key]=cb});
  return nodes.get(id);
 };
 const loc={hash:'#workspace'},window={addEventListener:(k,cb)=>winEvents[k]=cb};
 const document={querySelector:node,querySelectorAll:()=>[],createElement:()=>({set innerHTML(s){this.value=s;}})};
 const context={document,window,localStorage:{getItem:k=>local.get(k),setItem:(k,v)=>local.set(k,v)},location:loc,fetch:async url=>responseFixture(url,settings),Response,Request,AbortSignal,URL,URLSearchParams,Intl,Date,crypto:globalThis.crypto,ResizeObserver:class{observe(){}},requestAnimationFrame(){},setTimeout:()=>1,clearTimeout(){},...extras};
 new vm.Script(script).runInNewContext(context);
 return {node,window,settings,view:()=>node('#app').innerHTML,state:()=>JSON.parse(local.get('career-atlas:v1')),nav(hash){loc.hash=hash;winEvents.hashchange();},
  click:dataset=>handlers['#appclick']({target:{closest:()=>({dataset})}}),
  input(id,value,data={}){const el=node('#'+id);el.value=value;el.dataset=data;handlers['#appinput']({target:el});},
  change:async(id,value,dataset)=>handlers['#appchange']({target:{id,value,dataset}}),
  importFile:async file=>handlers['#appchange']({target:{id:'import-cv',files:[file],dataset:{}}}),
  submit:id=>handlers['#appsubmit']({preventDefault(){},target:{id}})};
}
test('London and Berlin scenarios exercise search, assessment, saved roles and rechecks in the standalone app',async()=>{
 const desk=createDesk();await desk.click({tab:'search'});
 desk.input('query',fm);desk.input('location',places[0].place);await desk.submit('search-form');
 assert.match(desk.view(),/2 matching openings/);assert.doesNotMatch(desk.view(),/London, ON/);
 desk.input('location',places[1].place);await desk.click({inspect:'0'});assert.match(desk.view(),/Ask first/);assert.match(desk.view(),/Sponsorship required/);
 await desk.click({go:'save'});assert.equal(desk.state().saved.length,1);
 desk.nav('#saved');await desk.change('stage-0','Applied',{stage:'0'});await desk.change('date-0','2099-12-12',{date:'0'});desk.input('note-0','Contacted recruiter',{note:'0'});
 await desk.click({reopen:'0'});desk.nav('#workspace');assert.match(desk.view(),/Saved copy · availability unverified/);
 desk.settings.closed=true;await desk.click({go:'recheck'});assert.match(desk.view(),/Listing unavailable/);
 const saved=desk.state().saved[0];assert.equal(saved.stage,'Applied');assert.equal(saved.note,'Contacted recruiter');assert.equal(saved.followup,'2099-12-12');assert.equal(saved.status,'missing');
 desk.settings.closed=false;await desk.click({tab:'search'});desk.input('query',designer);desk.input('location',places[1].place);await desk.submit('search-form');
 assert.match(desk.view(),/1 matching opening/);await desk.click({inspect:'0'});assert.match(desk.view(),/Consider applying/);assert.match(desk.view(),/Sponsorship not required/);
 await desk.click({go:'cv'});assert.match(desk.node('#cv-output').innerHTML,/typography/);
});
test('a total outage is distinct from an empty search and removes previous results',async()=>{
 const settings={},desk=createDesk({profile,saved:[]},settings);await desk.click({tab:'search'});desk.input('query',designer);desk.input('location','Berlin');await desk.submit('search-form');assert.match(desk.view(),/1 matching opening/);
 settings.outage=true;await desk.submit('search-form');assert.match(desk.view(),/Sources unavailable/);assert.match(desk.view(),/0 of 9/);assert.doesNotMatch(desk.view(),/data-inspect/);
 settings.outage=false;desk.input('location','Seoul');await desk.submit('search-form');assert.match(desk.view(),/No matches in these feeds/);assert.match(desk.view(),/9 of 9/);
});
test('data created before new profile fields existed still loads with its saved roles',()=>{
 const desk=createDesk({profile:{name:'Test'},saved:[{id:'old',title:'Earlier role',stage:'Saved'}]});desk.nav('#saved');assert.match(desk.view(),/Earlier role/);desk.nav('#profile');assert.match(desk.view(),/Experience or master CV/);
});
test('a manually pasted unsupported listing remains unverified and the original link is preserved',async()=>{
 const desk=createDesk();desk.input('job-url','https://example.org/vacancy');await desk.submit('check-form');assert.match(desk.node('#check-status').textContent,/pasted description/);desk.input('paste-title',designer);desk.input('paste-company','Sample Studio');desk.input('paste-text','Packaging design and typography in print media.');await desk.change('check-market','berlin',{});await desk.submit('check-form');assert.match(desk.view(),/Check opening/);assert.match(desk.view(),/availability unverified/);await desk.click({go:'save'});assert.equal(desk.state().saved[0].url,'https://example.org/vacancy');
});
for(const [line,classification] of [
 ['Visa sponsorship is not currently available.','excluded'],['We can’t provide visa sponsorship.','excluded'],['Sponsorship will not be offered.','excluded'],['We cannot guarantee that visa sponsorship is available.','unclear'],['Visa sponsorship may be possible.','unclear'],['We provide visa sponsorship for this role.','offered'],['Do you require visa sponsorship?','unclear'],['We hold a sponsor licence.','unclear'],['Our event sponsorship budget is increasing.','unknown']
])test('sponsorship evidence: '+line,()=>assert.equal(sponsorship(line).status,classification));
for(const [line,closed] of [
 ['End Date: November 5, 2026 (5 days left to apply)',true],['Closing date:\n5th November 2026',true],['Application deadline: 30/11/2026',true],['Applications close Dec 4, 2026',false],['Closing date: 2026-02-31',false],['Application deadline: 03/04/2026',false],['Contract end date: November 5, 2026',false],['Applications close December 18, 2026.',false]
])test('deadline interpretation: '+line.replace(/\n/g,' '),()=>assert.equal(Boolean(closedEvidence(line,'2026-12-04')),closed));


test('market matching uses the listing when searching a city, a country or worldwide',()=>{
 for(const q of ['London','United Kingdom',''])assert.equal(preferredMarket(places,'London, UK',q),'london');
 assert.equal(preferredMarket(places,'London, ON, Canada','London'),'');
 assert.equal(preferredMarket(places,'Berlin, Germany',''),'berlin');
});
test('TXT import can be saved and a fresh session reloads the profile',async()=>{
 const desk=createDesk();
 desk.nav('#profile');desk.node('#person-name').value='Pat';desk.node('#target').value='Designer';
 await desk.importFile({name:'test.txt',size:45,text:async()=>'I use typography and InDesign.'});
 assert.equal(desk.node('#experience').value,'I use typography and InDesign.');
 await desk.submit('profile-form');const fresh=createDesk(desk.state());fresh.nav('#profile');assert.match(fresh.view(),/I use typography and InDesign/);
});
test('invalid and oversized documents leave existing CV text intact',async()=>{
 const desk=createDesk();desk.nav('#profile');desk.node('#experience').value='Original';
 await desk.importFile({name:'empty.docx',size:0,arrayBuffer:async()=>new ArrayBuffer(0)});assert.match(desk.node('#toast').textContent,/Invalid DOCX/);
 await desk.importFile({name:'huge.docx',size:5000001});assert.match(desk.node('#toast').textContent,/under 5 MB/);assert.equal(desk.node('#experience').value,'Original');
});
test('edited CV and outreach survive saving and reloading the same role',async()=>{
 const desk=createDesk();desk.input('job-url',items[3].absolute_url);await desk.submit('check-form');await desk.click({go:'save'});
 desk.input('email-draft','Private email draft');desk.input('cv-draft','My revised CV');
 const fresh=createDesk(desk.state());fresh.nav('#saved');await fresh.click({reopen:'0'});fresh.nav('#workspace');assert.match(fresh.view(),/Private email draft/);await fresh.click({go:'cv'});assert.match(fresh.node('#cv-output').innerHTML,/My revised CV/);
});
test('served Worker and standalone use the same location rules and feed contract',async t=>{
 t.mock.method(globalThis,'fetch',async u=>responseFixture(u));const desk=createDesk();
 for(const [q,l] of [[fm,'London, United Kingdom'],[designer,'Berlin']]){
  const path='/api/search?'+new URLSearchParams({q,location:l});const hosted=await (await trialRequest(new Request('https://test.invalid'+path))).json();const local=await desk.window.atlasLocalLookup(path);
  assert.deepEqual(hosted.jobs.map(j=>j.id),Array.from(local.jobs,j=>j.id));assert.ok(hosted.total>0);
 }
 const closed=await trialRequest(new Request('https://test.invalid/api/check?url='+encodeURIComponent('https://job-boards.greenhouse.io/figma/jobs/999')));
 assert.equal((await closed.json()).status,'missing');
 assert.equal((await trialRequest(new Request('https://test.invalid/api/search?q=a'))).status,400);
 assert.equal((await trialRequest(new Request('https://test.invalid/locations.js'))).status,200);
});
test('Lever EU posting checks return its hosted listing and source text',async()=>{
 const id='12345678-1234-1234-1234-123456789abc',url='https://jobs.eu.lever.co/studio/'+id;
 const j=await getListing(url,async endpoint=>{assert.equal(new URL(endpoint).hostname,'api.eu.lever.co');return Response.json({id,text:designer,categories:{location:'Berlin'},hostedUrl:url,descriptionPlain:'Work in print.',lists:[{content:'Typography and design.'}]});});
 assert.equal(j.status,'listed');assert.equal(j.url,url);assert.match(j.html,/Typography/);
});

test('opening a search result, confirming once, editing and reloading an application',async()=>{
 const d=createDesk();
 await d.click({tab:'search'});d.input('query',fm);d.input('location','London, UK');await d.submit('search-form');
 assert.match(d.view(),/talent@company.test/);
 await d.click({startSearch:'0'});d.nav('#applications');
 assert.match(d.view(),/Did you apply/);assert.equal(d.state().applications.length,0);
 const id=d.state().pending[0].id;
 await d.click({confirm:id});await d.click({confirm:id});d.nav('#applications');
 let row=d.state().applications[0];
 assert.equal(d.state().applications.length,1);assert.equal(row.contact,'talent@company.test');
 assert.equal(Date.parse(row.followup)-Date.parse(row.applied),7*86400000);
 await d.change('','2024-02-25',{record:id,field:'applied'});
 assert.equal(d.state().applications[0].followup,'2024-03-03');
 await d.change('','2024-03-05',{record:id,field:'followup'});
 await d.change('','https://www.linkedin.com/in/test-recruiter/',{record:id,field:'contact'});
 await d.change('','Rejected',{record:id,field:'status'});
 row=d.state().applications[0];assert.equal(row.followup,'');assert.equal(row.status,'Rejected');
 const reloaded=createDesk(d.state());reloaded.nav('#applications');assert.match(reloaded.view(),/LinkedIn profile/);assert.doesNotMatch(reloaded.view(),/Overdue/);
});
test('legacy applied bookmarks retain an unknown submission date and a custom follow-up',()=>{
 const d=createDesk({profile,saved:[{id:'legacy',title:'Old application',stage:'Applied',followup:'2027-02-01'}]});
 assert.equal(d.state().applications[0].applied,'');assert.equal(d.state().applications[0].followup,'2027-02-01');
});
