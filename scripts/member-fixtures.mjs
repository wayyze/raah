import worker from '../dist/server/index.js';
export function trialRequest(request){
 const authorized=new Request(request,{headers:{'oai-authenticated-user-id':'test-account'}});
 const db={prepare:()=>({bind:()=>({first:async()=>({trial_end:4e9,customer:null})})})};
 return worker.fetch(authorized,{DB:db});
}
export function officialFixture(url,names){
 const host=new URL(url).hostname;
 if(host==='www.gov.uk')return Response.json({details:{attachments:[{url:'https://assets.publishing.service.gov.uk/media/test/2026-12-04.csv'}]}});
 if(host==='assets.publishing.service.gov.uk')return new Response('Organisation Name,Town/City,County,Type & Rating,Route\r\n'+names.map(n=>n+',London,,Worker (A rating),Skilled Worker').join('\r\n'));
}

