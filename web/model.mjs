export function fold(value) {
  return String(value ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('en-CA');
}

export function selectRows(rows, query, facet, facetIndex, extra = () => true) {
  const words = fold(query).trim().split(/\s+/u).filter(Boolean);
  return rows.filter(row => (!facet || String(row[facetIndex]) === facet) && extra(row) &&
    (!words.length || words.every(word => fold(row.filter(cell => typeof cell !== 'string' ||
      !/^https?:\/\//i.test(cell)).join(' ')).includes(word))));
}

export function sourceLink(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}

// Use the same matcher as the results, including accent folding and exclusion of URLs.
// Prefer recognizable subjects, then real titles if the register has moved on.
export function topicsFor(rows, topics, limit = 6) {
  const ideas = [], seen = new Set();
  const candidates = [...topics, ...rows.map(row => String(row[0]).trim().split(/\s+/u).slice(0,7).join(' '))];
  for (const q of candidates) {
    const key = fold(q).trim();
    if (ideas.length >= limit) break;
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const count = selectRows(rows, q, '', 2).length;
    if (count) ideas.push({q, count});
  }
  return ideas;
}
