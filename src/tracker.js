export const applicationStatuses = ['Awaiting reply', 'No reply', 'Replied', 'Interview', 'Offer', 'Rejected', 'Withdrawn', 'Closed'];
export function awaitingReply(status) {
  return status === 'Awaiting reply' || status === 'No reply';
}
export function calendarDay(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
}
export function validDay(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const date = new Date(day+'T12:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === day;
}
export function nextChase(day) {
  if (!validDay(day)) return '';
  const date = new Date(day+'T12:00:00Z');
  date.setUTCDate(date.getUTCDate()+7);
  return date.toISOString().slice(0,10);
}
export function contactLink(value) {
  if (typeof value !== 'string' || value.length > 500) return '';
  if (/^[\w.+%-]+@[\w.-]+\.[a-z]{2,}$/i.test(value)) return 'mailto:'+value;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && /^(www\.)?linkedin\.com$/.test(url.hostname) && !url.username && !url.password && !url.port && /^\/in\/[\w%-]+\/?$/.test(url.pathname))
      return 'https://www.linkedin.com'+url.pathname;
  } catch {}
  return '';
}
export function validApplication(row) {
  if (!row || !['id','title','company','location','contact','applied','status','followup'].every(k=>typeof row[k]==='string')) return false;
  if (row.url && (typeof row.url!=='string' || row.url.length>2500 || !/^https:\/\//i.test(row.url)))return false;
  return row.id.length>0 && row.id.length<=8192 && row.title.trim().length>0 && row.title.length<=500 &&
    row.company.length<=500 && row.location.length<=500 && (!row.contact || !!contactLink(row.contact)) &&
    applicationStatuses.includes(row.status) && (!row.applied || validDay(row.applied)) &&
    (!row.followup || (validDay(row.followup) && awaitingReply(row.status) && row.followup>=row.applied));
}
