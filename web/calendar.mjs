import {sourceLink} from './model.mjs';

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + 'T00:00:00Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0,10)===value;
}

export function deadline(row, checkedAt, now = new Date()) {
  const [title,status,office,start,end,,report,source,,id] = row;
  const checked = checkedAt?.slice(0,10);
  const today = now.toISOString().slice(0,10);
  if (status !== 'Accepting input') return {reason:'The register does not show an active window.'};
  if (!validDate(checked) || !validDate(end)) return {reason:'The register check or deadline needs a valid date.'};
  if (end < today || end < checked) return {reason:'The stated deadline has passed.'};
  if ((start && (!validDate(start) || start > today || start > checked || start > end)) ||
      report === 'Recorded as published') return {reason:'Check the opening date or published report with the department.'};
  if (![title,office,id].every(x=>typeof x==='string' && x.trim())) return {reason:'Incomplete registration details.'};
  const url = sourceLink(source);
  // Restrict exported links to federal domains. The register sometimes
  // supplies page titles, preview hosts or tracking redirects in this field.
  if (!url || !/^https:\/\/(?:[\w-]+\.)*(?:canada|gc)\.ca\//i.test(url)) {
    return {reason:'No direct federal participation link could be identified.'};
  }
  const uid = encodeURIComponent(JSON.stringify([office.trim(),id.trim()])) + '@consultationwatch.coolcode.ca';
  return {uid,title,office,id,end,url};
}

const escapeText = value=>value.replaceAll('\\','\\\\').replace(/\r\n?|\n/g,'\\n').replace(/[,;]/g,'\\$&');

// Preserve full Unicode characters when folding lines at 75 octets.
function fold(text) {
  const encoder = new TextEncoder();
  let result='', width=0;
  for (const char of text) {
    const size=encoder.encode(char).length;
    if (width+size>75) { result+='\r\n '; width=1; }
    result+=char;
    width+=size;
  }
  return result;
}

export function calendarFile(rows, checkedAt, advance, now = new Date()) {
  if (![0,1,3,7,14].includes(advance)) throw Error('Invalid reminder.');
  const stamp=now.toISOString().slice(0,19).replace(/[-:]/g,'')+'Z';
  const earliest = new Date(now.getTime()+advance*86400000).toISOString().slice(0,10);
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//CoolCode.ca//Consultation Watch//EN','CALSCALE:GREGORIAN'];
  const events=new Map(), conflicts=new Set();
  for (const row of rows) {
    const event=deadline(row,checkedAt,now);
    if (!event.uid) continue;
    if (events.has(event.uid) && JSON.stringify(events.get(event.uid))!==JSON.stringify(event)) conflicts.add(event.uid);
    events.set(event.uid,event);
  }
  for (const uid of conflicts) events.delete(uid);
  let reminders=0;
  for (const e of events.values()) {
    const summary=escapeText('Consultation closes · '+e.title);
    const info=escapeText(e.office+' · '+e.id+'\nConfirm the closing time and submission process with the department.\n'+
      e.url+'\nRegister checked: '+checkedAt+'\nExported: '+now.toISOString().slice(0,10)+' UTC');
    lines.push('BEGIN:VEVENT','UID:'+e.uid,'DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+e.end.replaceAll('-',''),
      'TRANSP:TRANSPARENT','SUMMARY:'+summary,'DESCRIPTION:'+info,'URL:'+e.url);
    if (advance && e.end > earliest) {
      lines.push('BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:-P'+advance+'D','DESCRIPTION:'+summary,'END:VALARM');
      reminders++;
    }
    lines.push('END:VEVENT');
  }
  const text=events.size ? [...lines,'END:VCALENDAR',''].map(fold).join('\r\n') : '';
  return {text,count:events.size,reminders};
}

// Reuse the export rules, including the federal link and the register's check date.
export function byDeadline(rows, checkedAt, now = new Date()) {
  const midnight = Date.parse(now.toISOString().slice(0,10)+'T00:00:00Z');
  const matches = [];
  for (const row of rows) {
    if (row[1] !== 'Accepting input') continue;
    const event = deadline(row, checkedAt, now);
    if (event.uid) matches.push({row, days:(Date.parse(event.end+'T00:00:00Z')-midnight)/86400000});
  }
  return matches.sort((a,b)=>a.days-b.days);
}
