import test from 'node:test';
import assert from 'node:assert/strict';
import {deadline,calendarFile,byDeadline} from '../web/calendar.mjs';

const checked='2026-03-05T03:00:00Z';
const now=new Date('2026-03-06T11:00:00Z');
const sample=['Public comment','Accepting input','Department','2026-03-01','2026-03-31','','Unspecified','https://www.canada.ca/example','','REG-01'];
function row(index,value) {
  const result=[...sample];
  result[index]=value;
  return result;
}

test('calendar keeps only open consultations with a consistent window and direct federal link',()=>{
  for (const value of [row(1,'Closed'),row(1,'Listed open, deadline passed'),row(1,'Planned'),
    row(4,''),row(4,'2026-03-05'),row(4,'2026-02-30'),row(3,'2026-04-01'),row(3,'2026-03-10'),
    row(7,'https://canada.ca.example.org/'),row(7,'https://test:password@canada.ca/'),row(7,'N/A'),
    row(6,'Recorded as published'),row(9,'')]) {
    assert.ok(deadline(value,checked,now).reason);
  }
  assert.ok(deadline(row(7,'https://www.statcan.gc.ca/path/'),checked,now).uid);
  assert.equal(deadline(sample,checked,now).uid,deadline(row(4,'2026-04-10'),checked,now).uid);
  assert.equal(calendarFile([sample],checked,1,new Date('2026-04-01T00:00Z')).text,'');
});

test('all-day events have stable UID, source, provenance and only future reminders',()=>{
  const other=row(9,'REG-02');
  other[4]='2026-03-07';
  const result=calendarFile([sample,other,sample,row(1,'Closed')],checked,3,now);
  assert.equal(result.count,2);
  assert.equal(result.reminders,1);
  const text=result.text.replaceAll('\r\n ','');
  assert.match(text,/DTSTART;VALUE=DATE:20260331\r\n/);
  assert.match(text,/TRIGGER:-P3D/);
  assert.ok(text.includes('Register checked: '+checked));
  assert.ok(text.includes('Exported: 2026-03-06 UTC'));
  assert.ok(text.includes('URL:https://www.canada.ca/example'));
  assert.equal(calendarFile([sample,row(4,'2026-05-01')],checked,0,now).count,0);
});

test('text controls stay inside the event and UTF-8 lines fold cleanly',()=>{
  const result=calendarFile([row(0,'Québec'.repeat(25)+'\nATTACH:abc,;')],checked,0,now);
  assert.equal(result.reminders,0);
  assert.ok(result.text.split('\r\n').every(line=>Buffer.byteLength(line)<=75));
  assert.ok(result.text.replaceAll('\r\n ','').includes('Québec'.repeat(25)+'\\nATTACH:abc\\,\\;'));
});

test('deadline order uses midnight UTC and the same eligibility rules as export',()=>{
  const rows=[row(4,'2026-04-05'),row(4,'2026-04-04'),row(4,'2026-03-05'),
    row(4,'2026-03-06'),row(7,'https://invalid.example/test'),row(1,'Closed')];
  const upcoming=byDeadline(rows,checked,now);
  assert.deepEqual(upcoming.map(e=>e.days),[0,29,30]);
  assert.equal(upcoming[0].row,rows[3]);
  assert.equal(rows[0][4],'2026-04-05');
});
