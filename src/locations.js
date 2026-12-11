const aliases={'uk':'united kingdom','gb':'united kingdom','uae':'united arab emirates','us':'united states','usa':'united states','nyc':'new york'};
function canonicalPlace(value) {
  return value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(' ').map(word=>aliases[word]||word).join(' ');
}
export function regionMatch(want,actual) {
  const full=' '+canonicalPlace(actual)+' ';
  return !want || want.split(',').map(canonicalPlace).filter(Boolean).every(part=>full.includes(' '+part+' '));
}
export function preferredMarket(markets,location,query=''){
  if(!location)return '';
  const candidates=markets.filter(m=>regionMatch(m.place,location));
  const exact=candidates.find(m=>canonicalPlace(m.place)===canonicalPlace(query));
  if(exact)return exact.id;
  const ordered=candidates.sort((a,b)=>canonicalPlace(b.place).length-canonicalPlace(a.place).length);
  if(ordered.length>1 && !regionMatch(ordered[1].place,ordered[0].place))return '';
  return ordered[0]?.id||'';
}
