"""Normalize the Privy Council Office consultation register and deadline flags."""
from datetime import date
import json
from store_data import publish, table

def collect(source, config, stage):
    schema = json.loads(source.get('consultschema.json', config['inputs']['dictionary']).read_bytes())
    fields = {f['id']: f.get('choices', {}) for f in schema['resources'][0]['fields']}
    now = date.today().isoformat()
    records = []
    with table(source.get('consult.csv', config['inputs']['consultations'])) as rows:
        for r in rows:
            code = r['status']
            end = r['end_date']
            start = r['start_date']
            if code == 'O' and (not end or end >= now) and (not start or start <= now):
                group = 'Accepting input'
            elif code == 'P' or (code == 'O' and start > now):
                group = 'Planned'
            elif code == 'O':
                group = 'Listed open, deadline passed'
            else:
                group = fields['status'].get(code, {}).get('en', {'C':'Closed'}.get(code, code or 'Unspecified'))
            report = {'Y':'Recorded as published', 'N':'Not recorded as published'}.get(r['report_available_online'], 'Unspecified')
            subjects = ', '.join(fields['subjects'].get(s.strip(), {}).get('en', s.strip()) for s in r['subjects'].split(',') if s.strip())
            records.append([r['title_en'].strip() or r['title_fr'].strip(),group,r['owner_org_title'].split(' | ')[0],start,end,subjects,report,r['profile_page_en'] or r['profile_page_fr'],r['report_link_en'] or r['report_link_fr'],r['registration_number']])
    records.sort(key=lambda r: (r[4] or '9999', r[0]) if r[1]=='Accepting input' else (''.join(chr(57-(ord(c)-48)) if c.isdigit() else c for c in r[3]),r[0]))
    return records,'Federal register checked '+now

if __name__ == '__main__': publish(collect)
