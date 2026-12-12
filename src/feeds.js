import {advertisedContact,sponsorship} from './matching.js';
import {registeredJobs} from './register.js';
import {regionMatch} from './locations.js';
const boards = [
  ['smart','AECOM','AECOM'], ['smart','TurnerTownsend','Turner & Townsend'],
  ['smart','AccorHotel','Accor'], ['smart','PublicisGroupe','Publicis Groupe'],
  ['smart','Visa','Visa'], ['smart','H&MGroup','H&M Group'],
  ['green','figma','Figma'], ['green','canonical','Canonical'],
  ['green','gitlab','GitLab']
];
const validPart = /^[a-zA-Z0-9_&.-]{1,100}$/;
const regions = new Intl.DisplayNames(['en'], {type:'region'});
function safeUrl(value) {
  try { const u=new URL(value); return u.protocol==='https:' && !u.username && !u.password ? u.href : ''; } catch { return ''; }
}
function normalized(value='') { return value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim(); }
function place(location={}) {
  if (!location || typeof location !== 'object') return '';
  const code=location.country?.toUpperCase();
  const country=/^[A-Z]{2}$/.test(code) ? regions.of(code) : location.country;
  return [...new Set([location.city,location.region,country].filter(Boolean))].join(', ') || (location.remote?'Remote':'');
}
async function readJSON(url,fetcher=fetch) {
  const response=await fetcher(url,{headers:{Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(8500)});
  if(!response.ok){const err=new Error('Provider responded '+response.status);err.status=response.status;throw err;}
  return response.json();
}
export function identify(value) {
  const link=safeUrl(value); if(!link) return null;
  const u=new URL(link), bits=u.pathname.split('/').filter(Boolean).map(x=>{try{return decodeURIComponent(x)}catch{return ''}});
  let [company,id]=bits,kind='';
  if(['jobs.smartrecruiters.com','www.smartrecruiters.com'].includes(u.hostname)){
    kind='smart'; id=id?.match(/^(\d{6,})(?:-|$)/)?.[1];
  } else if(['boards.greenhouse.io','job-boards.greenhouse.io','job-boards.eu.greenhouse.io'].includes(u.hostname)){
    kind=u.hostname.includes('.eu.')?'greeneu':'green';
    if(company==='embed' && bits[1]==='job_app'){company=u.searchParams.get('for');id=u.searchParams.get('token');}
    else id=bits[1]==='jobs'?bits[2]:null;
    if(!/^\d+$/.test(id||'')) return null;
  } else if(['jobs.lever.co','jobs.eu.lever.co'].includes(u.hostname)){
    kind=u.hostname.includes('.eu.')?'levereu':'lever';
    if(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id||'')) return null;
  }
  if(!kind || !id || !validPart.test(company||'') || ['.','..'].includes(company)) return null;
  return {kind,company,id};
}
function endpoint(kind,company,id='') {
  const c=encodeURIComponent(company), suffix=id?'/'+encodeURIComponent(id):'';
  if(kind==='smart')return 'https://api.smartrecruiters.com/v1/companies/'+c+'/postings'+suffix;
  if(kind.startsWith('green'))return 'https://boards-api.'+(kind==='greeneu'?'eu.':'')+'greenhouse.io/v1/boards/'+c+'/jobs'+suffix;
  return 'https://api.'+(kind==='levereu'?'eu.':'')+'lever.co/v0/postings/'+c+suffix+'?mode=json';
}
function normalizeJob(kind,company,name,j,detail=false){
  let title,location,url,html='';
  if(kind==='smart'){
    title=j.name;location=place(j.location);name=j.company?.name||name;
    url=safeUrl(j.postingUrl)||'https://jobs.smartrecruiters.com/'+encodeURIComponent(company)+'/'+j.id;
    if(detail)html=Object.entries(j.jobAd?.sections||{}).filter(([k])=>k!=='companyDescription').map(([,v])=>v.text).filter(Boolean).join('\n');
  }else if(kind.startsWith('green')){
    title=j.title;location=j.location?.name||'';url=safeUrl(j.absolute_url);html=j.content||'';
  }else{
    title=j.text;location=j.categories?.location||'';url=safeUrl(j.hostedUrl);
    html=[j.descriptionPlain,...(j.lists||[]).map(a=>a.content),j.additionalPlain].filter(Boolean).join('\n');
  }
  return {id:[kind,company,j.id].join('/'),title,company:name,location,url,html:html.slice(0,85000),source:kind==='smart'?'SmartRecruiters':kind.startsWith('green')?'Greenhouse':'Lever',checkedAt:new Date().toISOString(),status:'listed',feed:{kind,company,id:String(j.id)}};
}
export async function getListing(value,fetcher=fetch){
  const parts=identify(value);
  if(!parts)return {status:'unsupported'};
  const {kind,company,id}=parts;
  try {
    const j=await readJSON(endpoint(kind,company,id),fetcher);
    if(!j.id || !(j.name||j.title||j.text))return {status:'unavailable'};
    const name=boards.find(b=>b[1].toLowerCase()===company.toLowerCase())?.[2]||company;
    const job=normalizeJob(kind,company,name,j,true);
    const check=await registeredJobs([job],fetcher);
    return {...job,register:check.eligible[0]?.register||null,registerStatus:check.registerStatus};
  } catch(err){return {status:[404,410].includes(err.status)?'missing':'unavailable'};}
}
export async function searchJobs(query,location,fetcher=fetch,mode="licensed") {
  const wanted=normalized(query).split(' ').filter(Boolean);
  const results=await Promise.allSettled(boards.map(async ([kind,company,name])=>{
    let url=endpoint(kind,company);
    if(kind==='green')url+='?content=true';
    if(kind==='smart')url+='?'+new URLSearchParams({q:query,limit:'100'});
    const data=await readJSON(url,fetcher);
    const arr=kind==='smart'?data.content:data.jobs;
    if(!Array.isArray(arr))throw new Error('Invalid provider data');
    return arr.filter(j=>j && j.id!=null && typeof (kind==='smart'?j.name:j.title)==='string').map(j=>normalizeJob(kind,company,name,j)).filter(j=> j.url && j.title && regionMatch(location,j.location) && wanted.every(w=>normalized(j.title).includes(w)));
  }));
  const openings=results.flatMap(r=>r.status==='fulfilled'?r.value:[]);
  const unique=new Map();
  for(const job of openings){if(!unique.has(job.id))unique.set(job.id,job);}
  const all=[...unique.values()].sort((a,b)=>Number(normalized(b.title)===normalized(query))-Number(normalized(a.title)===normalized(query))||a.title.localeCompare(b.title));
  const {eligible, ...registry}=['explicit','general'].includes(mode)?{eligible:all}:await registeredJobs(all,fetcher);
  const candidates=eligible.slice(0,30), jobs=[];
  for(let offset=0;offset<candidates.length;offset+=6){
    const batch=await Promise.all(candidates.slice(offset,offset+6).map(async job=>{
      let recruiterContact=advertisedContact(job);
      let description=job.html||'';
      if(!description){
        const {kind,company,id}=job.feed;
        try{
          const data=await readJSON(endpoint(kind,company,id),fetcher);
          if(String(data.id)!==id)return null;
          const detail=normalizeJob(kind,company,job.company,data,true);
          if(detail.company!==job.company)return null;
          recruiterContact=advertisedContact(detail);description=detail.html;
        }catch{return null;}
      }
      const matchText=description.replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/<[^>]+>/g,' ').slice(0,36000);
      const evidence=mode==='explicit'?sponsorship(matchText):null;
      if(evidence && evidence.status!=='offered')return null;
      return recruiterContact?{...job,html:undefined,recruiterContact,sponsorQuote:evidence?.quote,matchText:mode==='general'?matchText:undefined}:null;
    }));
    jobs.push(...batch.filter(Boolean));
  }
  return {...registry,jobs,total:jobs.length,contactChecked:candidates.length,withoutContact:candidates.length-jobs.length,checked:results.filter(r=>r.status==='fulfilled').length,sources:boards.length,failed:boards.filter((_,i)=>results[i].status==='rejected').map(b=>b[2]),queriedAt:new Date().toISOString()};
}
