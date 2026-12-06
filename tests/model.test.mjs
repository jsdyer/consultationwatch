import test from 'node:test';
import assert from 'node:assert/strict';
import {selectRows,sourceLink} from '../web/model.mjs';
test('search supports new records, accents, extra words and exact facets',()=>{
 const rows=[['Montréal','QC','2023',51],['Halifax','NS','2025',17],['Other','QC','2025',27]];
 assert.deepEqual(selectRows(rows,'montreal 51','2023',2),[rows[0]]);
 assert.deepEqual(selectRows(rows,'','2025',2),rows.slice(1));
 assert.deepEqual(selectRows(rows,'other','',2),[rows[2]]);
});
test('external source links must use a public web scheme',()=>{
 assert.equal(sourceLink('javascript:alert(1)'),'');
 assert.equal(sourceLink('https://user:pw@example.org/'),'');
 assert.equal(sourceLink('https://example.org/'),'https://example.org/');
});

import {topicsFor} from '../web/model.mjs';
test('topics follow the loaded edition, omit empty searches and count using the actual matcher',()=>{
 const rows=[['Study permits in Québec','open'],['Study grants','open'],['Rail','open','https://example.com/plastic']];
 const ideas=topicsFor(rows,['plastic','study','Study','quebec'],3);
 assert.deepEqual(ideas.slice(0,2),[{q:'study',count:2},{q:'quebec',count:1}]);
 for(const {q,count} of ideas) assert.equal(selectRows(rows,q,'',2).length,count);
 assert.deepEqual(topicsFor([],['study']),[]);
 assert.equal(topicsFor([['A future subject']],['plastic'])[0].q,'A future subject');
});
