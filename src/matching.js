import {contactLink} from './tracker.js';
export const tracks=[
 ['Facilities Coordinator','facilities,workplace,building maintenance,work orders,contractors,building management,property management,hard services,maintenance requests'],
 ['Operations Coordinator','operations,process improvement,suppliers,supplier coordination,service delivery,logistics,scheduling,inventory'],
 ['Project Coordinator','project coordination,project management,project planning,project schedules,stakeholders,project delivery,risk register,milestones'],
 ['Quality Assurance Coordinator','quality assurance,iso 9001,audit,corrective action,nonconformance,quality management,compliance'],
 ['Civil Engineer','civil engineering,civil engineer,structural design,autocad,structural steel,site engineering,concrete,drainage'],
 ['Software Engineer','software development,software engineer,programming,typescript,python,javascript,react,api development,backend'],
 ['Data Analyst','data analysis,sql,power bi,tableau,dashboards,data visualisation,statistics,analytics'],
 ['Graphic Designer','graphic design,typography,indesign,illustrator,visual identity,branding,layout design,print design'],
 ['Product Designer','product design,user research,usability,wireframes,prototyping,interaction design,user experience,figma'],
 ['Marketing Coordinator','marketing,campaigns,social media,copywriting,content strategy,email marketing,seo'],
 ['Account Manager','account management,client retention,customer success,customer relationships,sales pipeline,account growth'],
 ['People Operations Coordinator','human resources,onboarding,recruitment,employee relations,hris,people operations'],
 ['Finance Analyst','financial modelling,accounting,forecasting,financial analysis,budgeting,reconciliation,financial reporting'],
 ['Procurement Coordinator','procurement,purchasing,purchase orders,sourcing,tendering,vendor negotiation,supply chain'],
 ['Research Assistant','research methods,fieldwork,interviews,literature review,qualitative research,laboratory,data collection'],
 ['Community Coordinator','community engagement,community development,volunteers,outreach,public engagement,community events'],
 ['Hospitality Supervisor','hospitality,front of house,hotel operations,guest service,food service,restaurant,barista'],
 ['Education Coordinator','teaching,curriculum,classroom,lesson planning,learning programmes,student support,education'],
 ['Healthcare Assistant','patient care,clinical support,healthcare,vital signs,care plans,nursing'],
 ['Photographer','photography,photoshoots,lightroom,photo editing,portrait photography,studio lighting'],
 ['Business Analyst','business analysis,requirements gathering,process mapping,user stories,business requirements'],
 ['Electrical Engineer','electrical engineering,power systems,schematics,electrical design,pcb,circuit design'],
 ['Legal Assistant','legal research,case management,litigation,legal drafting,paralegal'],
 ['Retail Supervisor','retail,merchandising,point of sale,store management,stock control'],
 ['UX Writer','ux writing,content design,microcopy,interface copy,content guidelines']
].map(([title,keys])=>({title,keys:keys.split(',')}));
const stop=new Set('a an the to and or for in of on at as with from by this that i we you my our your role job jobs is was are be had have has worked working years year experience experienced great good strong skills team looking seeking ability able help work include including required company position applicant applicants candidate candidates successful will must would should preferred responsibilities duties opportunity support their they it vacancy apply about people ideal using used across tasks manager senior junior coordinator level professional employer within management excellent relevant preferred looking knowledge delivering provide providing staff also other statements demonstrate demonstrated proven possess current previous someone able looking'.split(' '));
export const normalize=(s='')=>s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{N}+#]+/gu,' ').trim();
export function tokens(s){return [...new Set(normalize(s).split(' ').filter(w=>w.length>2&&!stop.has(w)))];}
function has(s,k){return (' '+normalize(s)+' ').includes(' '+normalize(k)+' ');}
export function directions(experience) {
  return tracks.map(t=>({...t,hits:t.keys.filter(k=>has(experience,k))})).filter(t=>t.hits.length).sort((a,b)=>b.hits.length-a.hits.length).slice(0,4);
}
export function evidenceLines(text){return text.split(/\n+|(?<=[.!?])\s+(?=[A-Z])/).map(x=>x.trim()).filter(Boolean);}
export function evidence(text,description){
  const terms=new Set(tokens(description));
  return evidenceLines(text).map((line,i)=>({line,i,hits:tokens(line).filter(w=>terms.has(w))})).filter(a=>a.hits.length).sort((a,b)=>b.hits.length-a.hits.length||a.i-b.i);
}
const sponsorTerm=String.raw`(?:visa sponsorship|work (?:visa|permit)(?: sponsorship)?|skilled worker (?:visa|sponsorship)|sponsorship)`;
const sponsorshipSubject=/\b(?:sponsor(?:ship|ed|ing)?|work (?:permit|visa)|skilled worker visa)\b/i;
const cannotSponsor=new RegExp(String.raw`\b(?:cannot|can't|can not|won't|will not|do(?:es)? not|unable to|not (?:currently |presently |able to ))\s*(?:(?:currently|presently|be able to|offer|provide|support|facilitate|arrange|any|employment|a)\s+){0,5}(?:sponsor(?:ship)?|visa sponsorship|work (?:visa|permit))\b|\b(?:no|without(?: (?:requiring|needing))?)\s+(?:(?:employment|employer|company|visa)\s+){0,2}sponsorship\b|\b${sponsorTerm}\s+(?:(?:is|will be|can be|is currently|is presently)\s+)?(?:unavailable|(?:isn't|not|is not|cannot be|can't be|won't be|will not be)\s+(?:(?:currently|presently|being)\s+)*(?:available|offered|provided|supported|possible|eligible))\b`,'i');
const offersSponsor=new RegExp(String.raw`\b(?:offer(?:s)?|provid(?:e|es)|will provide|will offer)\s+(?:(?:employment|employer)\s+)?${sponsorTerm}\b|\b${sponsorTerm}\s+(?:(?:is|will be|currently|is currently)\s+)?(?:available|offered|provided)\b`,'i');
const conditionalSponsor=/\b(?:unless|exceptions?|except|depending|depends|if|only|in some cases|subject to|may|might|could|case.by.case|cannot guarantee|can't guarantee|not guaranteed|whether|eligibility varies)\b/i;
export function sponsorship(text){
  const rows=evidenceLines(text.replace(/\s*[;•]\s*|,?\s+but\s+/gi,'\n')).filter(line=>sponsorshipSubject.test(line)&&!/\b(?:event|brand|sports|corporate|marketing) sponsorship/i.test(line));
  const claims=rows.map(quote=>{
    const line=quote.replace(/[’‘]/g,"'");
    if(line.includes('?')||conditionalSponsor.test(line))return {status:'unclear',quote};
    if(cannotSponsor.test(line))return {status:'excluded',quote};
    if(offersSponsor.test(line)&&!/\b(?:not|no|never|without|unlikely|uncertain)\b/i.test(line))return {status:'offered',quote};
    return {status:'unclear',quote};
  });
  const definitive=claims.filter(c=>c.status!=='unclear');
  const kinds=new Set(definitive.map(c=>c.status));
  const qualified=claims.find(c=>c.status==='unclear'&&conditionalSponsor.test(c.quote)&&!c.quote.includes('?'));
  if(kinds.size>1 || (qualified&&definitive.length)){
    const other=qualified||definitive.find(c=>c.status!==definitive[0].status);
    return {status:'unclear',quote:definitive[0].quote+' '+other.quote};
  }
  return definitive[0]||claims[0]||{status:'unknown',quote:''};
}
const months=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
function calendarDate(year,month,day){
  const date=new Date(Date.UTC(+year,+month-1,+day));
  if(date.getUTCFullYear()!==+year||date.getUTCMonth()+1!==+month||date.getUTCDate()!==+day)return '';
  return date.toISOString().slice(0,10);
}
function explicitDate(value){
  const iso=value.match(/^(\d{4})-(\d{2})-(\d{2})\b/);
  if(iso)return calendarDate(iso[1],iso[2],iso[3]);
  const written=value.match(/^(?:(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]+)\.?|([a-z]+)\.?\s+(\d{1,2})(?:st|nd|rd|th)?),?\s+(\d{4})\b/i);
  if(written){
    const month=(written[2]||written[3]).toLowerCase();
    if(!/^(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)$/.test(month))return '';
    return calendarDate(written[5],months.indexOf(month.slice(0,3))+1,written[1]||written[4]);
  }
  const numeric=value.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})\b/);
  if(numeric&&(+numeric[1]>12||+numeric[2]>12||numeric[1]===numeric[2])){
    const [,a,b,y]=numeric;return +b>12?calendarDate(y,a,b):calendarDate(y,b,a);
  }
  return '';
}
export function closedEvidence(text,today=new Date().toISOString().slice(0,10)){
  const lines=evidenceLines(text);
  const closed=lines.find(x=>/\b(?:applications (?:for (?:this|the) (?:role|vacancy|position) )?(?:are|have) (?:now )?closed|(?:we are |this (?:role|vacancy|position) is )?no longer accepting applications|this (?:role|vacancy|position) has been filled)\b/i.test(x));
  if(closed)return closed;
  for(let i=0;i<lines.length;i++){
    const line=lines[i],matched=line.match(/\b(closing date|application deadline|applications close|apply by|last date to apply|end date)\b\s*[:–-]?\s*(.*)/i);
    if(!matched)continue;
    if(matched[1].toLowerCase()==='end date'&&!/\b(?:left to apply|application deadline|applications close|apply by)\b/i.test([lines[i-1],line,lines[i+1]].join(' ')))continue;
    const value=matched[2]||lines[i+1];
    const date=explicitDate(value||'');
    if(date&&date<today)return matched[2]?line:line+' '+value;
  }
  return '';
}
export function verdict(job,profile,place){
  const s=sponsorship(job.text||''), hits=evidence(profile.experience||'',(job.title||'')+' '+(job.text||''));
  const common=[...new Set(hits.flatMap(h=>h.hits))].slice(0,8);
  const closed=closedEvidence(job.text||'');
  let action='Review',reason='Compare the requirements with your experience before committing time.';
  if(job.status==='missing'){action='Skip';reason='The employer’s feed no longer lists this posting.';}
  else if(closed){action='Skip';reason='The advert gives closure or deadline evidence. '+closed.slice(0,240);}
  else if(job.status==='snapshot'){action='Check opening';reason='This is a saved copy. Recheck the employer listing before acting on it.';}
  else if(job.status==='listed'&&('registerStatus' in job)&&!job.register){action='Verify employer';reason='A UK sponsor licence could not be confirmed for this employer. This vacancy is excluded from the shortlist.';}
  else if(place?.sponsor&&s.status==='excluded'){action='Skip';reason='You need sponsorship in this location and the advert explicitly rules it out.';}
  else if(place?.sponsor&&s.status!=='offered'){action='Ask first';reason='You need sponsorship in this location. Ask whether the employer can offer it for this vacancy.';}
  else if(job.status!=='listed'){action='Check opening';reason='This text can be assessed, but the vacancy’s current availability needs checking on the employer’s site.';}
  else if(!profile.experience?.trim()){reason='Add a few lines of experience to compare your background with the vacancy.';}
  else if(common.length>=3 && job.text?.trim()){action='Consider applying';reason='The posting is listed and several terms in your experience appear in the advert. Review essential qualifications before applying.';}
  return {action,reason,s,common,hits};
}
export function contact(text){
  const emails=text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)||[];
  return [...new Set(emails)].filter(x=>!/noreply|no-reply|privacy|security|accessibility|accommodation|adjustment|dataprotection|example\./i.test(x)).filter(x=>{
    const lines=evidenceLines(text).filter(l=>l.includes(x));
    return lines.some(l=>!/accommodation|adjustment|disability|privacy|technical (?:issue|support)/i.test(l) && (/recruit|careers|talent|apply|application|hiring|questions about (?:this|the) (?:role|position)/i.test(l)));
  });
}
export function outreach(job,profile,result,market){
  const hello='Hello hiring team,', ending=profile.name?.trim()||'[Your name]';
  const intro='I’m interested in the '+job.title+' position'+(job.company?' at '+job.company:'')+'.';
  const req=market?.sponsor&&['unknown','unclear'].includes(result.s.status);
  const line=result.hits[0]?.line;
  const evidenceSentence=line?'One relevant example from my background is included below.\n\n'+line:'';
  return 'Subject: '+job.title+(req?' — sponsorship enquiry':' — application enquiry')+'\n\n'+hello+'\n\n'+intro+' '+(req?'Could you confirm whether you would consider an applicant who needs employer sponsorship for this particular vacancy?':'Could you share which experience the hiring team is prioritising for this position?')+(evidenceSentence?'\n\n'+evidenceSentence:'')+'\n\nThank you,\n'+ending;
}

export function advertisedContact(raw) {
  const markup=String(raw.html || raw.text || '').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/&quot;/gi,'"').replace(/&amp;/gi,'&');
  const lines=markup.replace(/<\/(?:p|div|li)>|<br\s*\/?>/gi,'\n')
    .replace(/<a\s[^>]*href=["'](mailto:[^"'?]+|https:\/\/(?:www\.)?linkedin\.com\/in\/[^"'?# ]+)["'][^>]*>/gi,' $1 ')
    .replace(/<[^>]*>/g,' ').split(/\n/);
  for(const line of lines){
    if(/accommodation|adjustment|disability|privacy|technical support|recruitment fraud|fraudulent/i.test(line))continue;
    const email=contact(line)[0];
    if(email && contactLink(email))return email;
    if(!/recruiter|hiring manager|talent acquisition|recruitment contact/i.test(line))continue;
    const profile=line.match(/https:\/\/(?:www\.)?linkedin\.com\/in\/[\w%-]+\/?/i)?.[0];
    if(profile && contactLink(profile))return contactLink(profile);
  }
  return '';
}
