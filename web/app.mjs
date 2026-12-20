import {deadline,calendarFile,byDeadline} from './calendar.mjs?v=deadlines';
import {selectRows, sourceLink, topicsFor} from './model.mjs';
const base = new URL('./', import.meta.url);
const $ = id => document.getElementById(id);
const group = $('group'), facet = $('facet'), query = $('query'), output = $('rows'), status = $('status');
const params = new URLSearchParams(location.search);
let rows = [], found = [], page = 0, serial = 0;
let horizon = ['30','eligible'].includes(params.get('deadline')) ? params.get('deadline') : '';
const take = 20;
const cached = new Map();

async function fetchJSON(path) {
  const response = await fetch(new URL(path, base));
  if (!response.ok) throw new Error('Download failed');
  return response.json();
}
function el(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}
function options(select, labels, first) {
  select.replaceChildren();
  if (first) select.add(new Option(first, ''));
  for (const label of labels) select.add(new Option(label, label));
}
function field(dl, label, value) {
  dl.append(el('dt', label), el('dd', String(value)));
}
const chosen = new Map();
const visibleChoices = [];
let checkedAt;
function updateCalendar() {
  for (const {box,jump} of visibleChoices) {
    box.checked=chosen.has(box.value);
    jump.hidden=!box.checked;
  }
  $('calendar-tools').hidden=!chosen.size;
  $('chosen').replaceChildren();
  for (const [key,row] of chosen) {
    const item=el('li'), remove=el('button','Remove');
    remove.type='button'; remove.className='secondary';
    remove.setAttribute('aria-label','Remove '+row[0]);
    remove.onclick=()=>{
      chosen.delete(key);
      updateCalendar();
      ($('chosen').querySelector('button') || $('deadline-title')).focus();
    };
    item.append(el('span',row[4]+' · '+row[0]),remove);
    $('chosen').append(item);
  }
  $('deadline-status').textContent=chosen.size ? chosen.size+' selected across search results.' : 'No deadlines selected.';
}
function calendarChoice(row,item) {
  const event=deadline(row,checkedAt);
  if (event.reason) {
    if (row[1]==='Accepting input'||row[1]==='Listed open, deadline passed') {
      const note=el('p','Calendar unavailable. '+event.reason);
      note.className='edition';
      item.append(note);
    }
    return;
  }
  const label=el('label'),box=el('input'),jump=el('a','View calendar ↑');
  label.className='pick-deadline';
  box.type='checkbox'; box.value=event.uid; box.checked=chosen.has(event.uid);
  box.setAttribute('aria-label','Include in calendar · '+row[0]);
  box.onchange=()=>{
    if (box.checked) chosen.set(event.uid,row);
    else chosen.delete(event.uid);
    updateCalendar();
  };
  label.append(box,el('span','Include '+event.end+' in calendar'));
  jump.href='#deadlines';jump.hidden=!box.checked;
  visibleChoices.push({box,jump});
  item.append(label,jump);
}
$('clear-calendar').onclick=()=>{
  chosen.clear();
  updateCalendar();
  $('deadline-title').focus();
};
$('download-calendar').onclick=()=>{
  const result=calendarFile(chosen.values(),checkedAt,Number($('reminder').value));
  if (!result.count) {
    $('deadline-status').textContent='None of the selected deadlines are still eligible. Reload to check the latest register.';
    return;
  }
  const a=el('a');
  a.href=URL.createObjectURL(new Blob([result.text],{type:'text/calendar;charset=utf-8'}));
  a.download='consultation-deadlines.ics';
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  const omitted=chosen.size-result.count;
  $('deadline-status').textContent='Exported '+result.count+' deadline'+(result.count===1?'':'s')+
    ' with '+result.reminders+' reminder'+(result.reminders===1?'':'s')+'.'+
    (omitted?' Omitted '+omitted+' entries that need review.':'');
};
function draw(cfg) {
  visibleChoices.length=0;
  output.replaceChildren();
  for (const row of found.slice(page * take, (page + 1) * take)) {
    const item = el('li'), title = el('h3', row[0]), details = el('dl');
    for (const i of cfg.show) {
      if (row[i] !== '' && row[i] != null) field(details, cfg.columns[i], row[i]);
    }
    item.append(title, details);
    for (const [i,label] of cfg.links || []) {
      const url = sourceLink(row[i]);
      if (url) { const a=el('a', label); a.href=url; item.append(a, document.createTextNode(' ')); }
    }
    if (cfg.detailFile && row[cfg.detailFile]) {
      const more=el('details'); more.append(el('summary',cfg.detailLabel));
      more.addEventListener('toggle', async () => {
        if (!more.open || more.dataset.loaded) return;
        more.dataset.loaded='yes';
        try {
          const key = String(row[cfg.detailFile]);
          const bucket = [...key].reduce((sum, c) => sum + c.codePointAt(0), 0) % 257;
          const detail = (await fetchJSON('data/details/'+bucket+'.json'))[key];
          const wrapper=el('div'); wrapper.className='scroll';
          const table=el('table'), head=el('tr');
          for (const label of cfg.detailColumns) head.append(el('th',label));
          const thead=el('thead');
          thead.append(head);const tbody=el('tbody');
          for (const entry of detail) {const tr=el('tr');for (const val of entry) tr.append(el('td', val === null ? 'Unreported' : val));tbody.append(tr);}
          table.append(thead,tbody);wrapper.append(table);more.append(wrapper);
        } catch {delete more.dataset.loaded;more.append(el('p','Could not load this history. Reopen to retry.'));}
      }); item.append(more);
    }
    calendarChoice(row,item);
    output.append(item);
  }
  status.textContent = found.length ? found.length.toLocaleString('en-CA')+(found.length===1?' match':' matches')+' · Showing '+(page*take+1)+'–'+Math.min((page+1)*take,found.length) : 'No matches. Try another search or change the filters.';
  $('prev').disabled=page===0; $('next').disabled=(page+1)*take>=found.length;
}
async function main() {
  const [cfg,index] = await Promise.all([fetchJSON('config.json'),fetchJSON('data/index.json')]);
  checkedAt=index.checked_at;
  $('deadline-title').tabIndex=-1;
  $('deadlines').hidden=false;
  $('calendar-link').hidden=false;
  updateCalendar();
  options(group,index.groups.map(i=>i.label),cfg.allowAll?'All '+cfg.groupLabel.toLowerCase():'');
  const requested=params.get('group'); const defaults=cfg.defaultGroup;
  const hasSearch=['q','facet','extra','scope'].some(k=>params.has(k));
  group.value=!requested&&cfg.allowAll&&hasSearch?'':index.groups.some(g=>g.label===requested)?requested:(index.groups.some(g=>g.label===defaults)?defaults:(cfg.allowAll?'':index.groups.at(-1).label));
  query.value=params.get('q')||'';
  function topicLink(q, all, label) {
    const a=document.createElement('a');
    const url=new URL(location.href);
    url.search=''; url.hash='status';
    if (!all && group.value) url.searchParams.set('group',group.value);
    else url.searchParams.set('scope','all');
    if (q) url.searchParams.set('q',q);
    a.href=url.href; a.textContent=label;
    // Keep a private selection while moving between local topics. Leave
    // standard link behaviour intact for new tabs and copied URLs.
    a.addEventListener('click',async event=>{
      if (!chosen.size || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      horizon='';
      query.value=q;
      if (all) group.value='';
      history.replaceState(null,'',url);
      await load('',false);
    });
    return a;
  }
  function showTopics() {
    const ideas=topicsFor(rows,cfg.topics || []);
    $('scope').textContent=(group.value || 'All statuses')+' · Counts cover this edition. Choosing a topic clears the department, report and deadline filters.';
    $('topics').replaceChildren(...ideas.map(({q,count})=>topicLink(q,false,q+' · '+count.toLocaleString('en-CA'))));
    $('ideas').hidden=!ideas.length;
    query.placeholder=ideas.length?'Try '+ideas[0].q:'Search any subject';
  }
  function filter(updateURL) {
    page=0;
    const extra = $('extra')?.value;
    const near = $('radius')?.value;
    const lat = $('latitude')?.value, lon = $('longitude')?.value;
    if (near && (!lat || !lon)) {status.textContent='Enter latitude and longitude to search within this radius.'; output.replaceChildren(); found=[]; $('next').disabled=true; $('prev').disabled=true; return;}
    const rad = degree => degree * Math.PI / 180;
    function inRadius(row) {
      if (!near) return true;
      if (!row[10] || !row[11]) return false;
      const a=Math.sin(rad(row[10]-Number(lat))/2)**2 + Math.cos(rad(Number(lat)))*Math.cos(rad(row[10]))*Math.sin(rad(row[11]-Number(lon))/2)**2;
      return 12742*Math.asin(Math.sqrt(Math.min(1,a)))<=Number(near);
    }
    found=selectRows(rows,query.value,facet.value,cfg.facetIndex,r=>(!extra||r[cfg.extraFacet]===extra)&&inRadius(r));
    const withDates=byDeadline(found,checkedAt);
    const short=withDates.filter(entry=>entry.days<30);
    for(const button of $('horizon').querySelectorAll('button')) {
      const range=button.dataset.window;
      const amount=range==='30'?short.length:range==='eligible'?withDates.length:found.length;
      button.textContent=button.dataset.title+' · '+amount.toLocaleString('en-CA');
      button.setAttribute('aria-pressed',String(horizon===range));
    }
    $('horizon').hidden=!!group.value && group.value!=='Accepting input';
    if($('horizon').hidden) horizon='';
    if(horizon) found=(horizon==='30'?short:withDates).map(entry=>entry.row);
    $('window-note').textContent=horizon
      ? 'Earliest first. Only entries with a valid calendar date and a direct federal link qualify. Check closing times with the department.'
      : 'Next 30 days includes today (UTC). Calendar entries need a dated deadline and a direct federal link.';
    if(updateURL) {
      const url=new URL(location.href);
      for(const [key,val] of [['group',group.value],['facet',facet.value],['q',query.value.trim()],['extra',extra]]) {
        if(val) url.searchParams.set(key,val); else url.searchParams.delete(key);
      }
      if(horizon) url.searchParams.set('deadline',horizon); else url.searchParams.delete('deadline');
      if(!group.value && cfg.allowAll) url.searchParams.set('scope','all'); else url.searchParams.delete('scope');
      history.replaceState(null,'',url);
    }
    draw(cfg);
    const q=query.value.trim();
    $('broaden').hidden=!!found.length || !(group.value || facet.value || extra);
    $('broaden').replaceChildren(topicLink(q,true,q?'Search all statuses for “'+q+'” without other filters':'Show all statuses without filters'));
    if (!updateURL && location.hash==='#status') status.focus();
  }
  async function load(selectedFacet='', updateURL=true, selectedExtra='') {
    const seq=++serial;
    $('ideas').hidden=true; $('broaden').hidden=true; $('horizon').hidden=true;
    status.textContent='Loading records…'; output.replaceChildren(); $('prev').disabled=true; $('next').disabled=true;
    try {
      const list=index.groups.filter(g=>!group.value||g.label===group.value);
      const data=await Promise.all(list.map(async g=>{
        if(!cached.has(g.file)) cached.set(g.file,await fetchJSON('data/'+g.file));
        return cached.get(g.file);
      }));
      if(seq!==serial)return;
      rows=data.flat(); const values=[...new Set(rows.map(r=>String(r[cfg.facetIndex]??'')).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
      options(facet,values,'All'); facet.value=values.includes(selectedFacet)?selectedFacet:'';
      if ($('extra')) {
        const choices=[...new Set(rows.map(r=>r[cfg.extraFacet]).filter(Boolean))].sort();
        options($('extra'),choices,'All'); $('extra').value=choices.includes(selectedExtra)?selectedExtra:'';
      }
      showTopics(); filter(updateURL);
    } catch { if(seq===serial){ rows=[];found=[];status.textContent='Could not load these records. Choose another group or reload to retry.'; } }
  }
  for (const button of $('horizon').querySelectorAll('button')) {
    button.dataset.title=button.textContent;
    button.addEventListener('click',()=>{horizon=button.dataset.window;filter(true);});
  }
  group.addEventListener('change',()=>{horizon='';load();});
  $('extra')?.addEventListener('change',()=>filter(true));
  facet.addEventListener('change',()=>filter(true));
  $('form').addEventListener('submit',e=>{e.preventDefault();filter(true);status.focus();});
  $('clear').addEventListener('click',()=>{horizon='';query.value='';facet.value='';if($('extra'))$('extra').value='';if($('radius'))$('radius').value='';filter(true);query.focus();});
  for(const [id,step] of [['prev',-1],['next',1]]) $(id).addEventListener('click',()=>{page+=step;draw(cfg);status.focus();});
  await load(params.get('facet')||'',false,params.get('extra')||'');
}
main().catch(()=>{status.textContent='The search index could not be loaded. The saved results below are available.';});
