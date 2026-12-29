// Reads public news feeds, keeps stories about the watchlist, and saves them locked.
// This log is public on GitHub: never print company names or titles here.
import { open, save, newSalt } from './lock.mjs';
import { matcher, noise, signal, market, industry } from './rules.mjs';
import { pathToFileURL } from 'node:url';

export const FEEDS = [ // name, address, can older pages be read
  ['Mercom India', 'https://www.mercomindia.com/feed', 0],
  ['pv magazine India', 'https://www.pv-magazine-india.com/feed/', 1],
  ['ESS News', 'https://www.ess-news.com/feed/', 1],
  ['Energy-Storage.news', 'https://www.energy-storage.news/feed/', 1],
  ['Renewable Watch', 'https://renewablewatch.in/feed/', 1],
  ['GreentechLead', 'https://greentechlead.com/feed', 1],
  ['Business Standard', 'https://www.business-standard.com/rss/companies-101.rss', 0],
  ['Saur Energy', 'https://www.saurenergy.com/rss', 0],
  ['electrive', 'https://www.electrive.com/feed/', 1],
  ['SolarQuarter', 'https://solarquarter.com/feed/', 1],
  ['EVreporter', 'https://evreporter.com/feed/', 1],
  ['Batteries News', 'https://batteriesnews.com/feed/', 1],
  ['Battery-News', 'https://www.battery-news.de/en/feed/', 1],
  ['BatteryTechOnline', 'https://www.batterytechonline.com/rss.xml', 0],
];
const DAY = 864e5, KEEP = 200, wait = ms => new Promise(r => setTimeout(r, ms));
const ist = t => new Date(+t + 330 * 6e4).toISOString().slice(0, 10);
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', hellip: '…' };
const dec = s => s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => { try { return e[0] === '#' ? String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()] ?? m; } catch { return m; } });
const plain = s => dec(dec(String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
export function items(xml) {
  return [...xml.matchAll(/<item[\s>]([\s\S]*?)<\/item>/gi)].map(([, b]) => {
    const g = t => b.match(new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`, 'i'))?.[1] || '';
    const t = Date.parse(plain(g('pubDate')));
    return { title: plain(g('title')).slice(0, 200), url: plain(g('link')) || plain(g('guid')), date: t ? ist(t) : '', text: plain(g('description')).replace(/The post .* appeared first on .*$/i, '').slice(0, 1200) };
  }).filter(i => i.title && /^https?:\/\//.test(i.url));
}
export const norm = u => { try { const x = new URL(u); return x.host.replace(/^(www|m|amp)\./, '') + x.pathname.replace(/\/(amp)?\/?$/, '') + (x.searchParams.get('p') ? '?p=' + x.searchParams.get('p') : ''); } catch { return ''; } };
export const hash = s => { let h = 5381; for (const c of s) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };
const short = s => { const w = s.split(' '); return w.length > 30 ? w.slice(0, 30).join(' ') + '…' : s; };
const get = async u => { const r = await fetch(u, { headers: { 'user-agent': 'TeamNewsReader/1.0 (feed reader)', accept: 'application/rss+xml, application/xml, application/json, text/xml, */*' }, signal: AbortSignal.timeout(30000) }); if (!r.ok) throw Error(r.status); return r.text(); };

export function sort(list, state, companies, now = Date.now()) {
  const who = matcher(companies), from = ist(now - KEEP * DAY), today = ist(now), titles = new Set(Object.values(state.news).map(n => n.title.toLowerCase()));
  let n = 0, m = 0;
  state.industry ||= {};
  const seen = new Set(Object.values(state.industry).map(n => n.title.toLowerCase()));
  for (const [k, n] of Object.entries(state.news)) if (!state.industry[k]) list.push({ ...n, text: n.summary, id: k });
  for (const i of list) {
    if (!i.date || i.date < from || i.date > today || noise(i.title)) continue;
    const ids = who(i.title, i.text), k = hash(norm(i.url)), old = state.news[k];
    const f = !i.kind || i.kind === 'news' ? industry(i.title, i.text, i.source, ids.length > 0) : null, j = i.id || k;
    if (f && !state.industry[j] && !seen.has(i.title.toLowerCase())) { seen.add(i.title.toLowerCase()); state.industry[j] = { title: i.title, url: i.url, source: i.source, date: i.date, summary: i.text.split(' ').slice(0, 22).join(' ') + (i.text.split(' ').length > 22 ? '…' : ''), ...f, found: now }; }
    if (i.id) continue;
    if (old) { for (const c of ids) if (!old.companies.includes(c)) old.companies.push(c); continue; }
    if (ids.length) {
      if (titles.has(i.title.toLowerCase())) continue; titles.add(i.title.toLowerCase()); delete state.market[k];
      state.news[k] = { companies: ids, kind: i.kind || 'news', title: i.title, url: i.url, source: i.source, date: i.date, signal: signal(i.title, i.text), summary: short(i.text), action: '', unsure: false, found: now }; n++;
    } else if (!i.kind && market(i.title, i.text) && !state.market[k]) { state.market[k] = { title: i.title, url: i.url, source: i.source, date: i.date, summary: short(i.text), found: now }; m++; }
  }
  for (const K of ['news', 'market', 'industry']) for (const [k, v] of Object.entries(state[K])) if (v.date ? v.date < from : now - v.found > KEEP * DAY) delete state[K][k];
  const world = Object.entries(state.industry).filter(([, v]) => !v.india).sort((a, b) => b[1].date.localeCompare(a[1].date));
  for (const [k] of world.slice(1500)) delete state.industry[k]; // keeps the file small
  return [n, m];
}

async function main() {
  const pw = process.env.SITE_PASSWORD, prev = process.env.SITE_PASSWORD_OLD, dir = new URL('../data/', import.meta.url).pathname;
  if (!pw) return console.log('::warning::SITE_PASSWORD is not set, so news was not updated.');
  if (pw.length < 14) { console.log('::error::SITE_PASSWORD must have at least 14 characters.'); process.exitCode = 1; return; }
  const load = async f => { try { return { ...await open(dir + f, pw), moved: false }; } catch (e) { if (prev) return { ...await open(dir + f, prev), moved: true }; throw e; } };
  let C, N;
  try { C = await load('companies.lock'); N = await load('news.lock'); } catch { console.log('::error::The password does not open the data files. Check SITE_PASSWORD.'); process.exitCode = 1; return; }
  const state = { news: {}, market: {}, leads: {}, checked: {}, ...N.data }, now = Date.now(), ids = Object.keys(C.data), fresh = !state.back, wide = fresh || !state.wide, list = [], down = [];
  for (const [name, url, pages] of FEEDS) {
    try {
      for (let p = 1; p <= (pages ? wide ? 25 : 2 : 1); p++) {
        let L; try { L = items(await get(p > 1 ? url + '?paged=' + p : url)); } catch (e) { if (p > 1) break; throw e; }
        list.push(...L.map(i => ({ ...i, source: name })));
        if (!L.length || (L.at(-1).date && L.at(-1).date < ist(now - KEEP * DAY))) break;
        await wait(1200);
      }
    } catch { down.push(name); }
  }
  // GDELT: free news search, one request every five seconds. Once a day, and for new companies.
  if (new Date().getUTCHours() < 5 || fresh || process.env.FULL) for (const id of ids) {
    const c = C.data[id], names = [c.name, ...String(c.aka || '').split(/[,;]/)].map(s => s.trim()).filter(s => s.length > 5);
    if (!names.length) continue;
    const q = (names.length > 1 ? '(' + names.map(s => `"${s}"`).join(' OR ') + ')' : `"${names[0]}"`) + ' (battery OR BESS OR gigafactory) sourcelang:english';
    await wait(6000);
    try {
      const r = JSON.parse(await get(`https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(q)}&mode=artlist&format=json&maxrecords=40&sort=datedesc&timespan=${state.checked[id] && !fresh ? '7d' : '3months'}`));
      for (const a of r.articles || []) { const s = String(a.seendate); list.push({ title: plain(a.title).replace(/\s+([,.:;%’'])/g, '$1').slice(0, 200), url: a.url, source: a.domain, date: /^\d{8}/.test(s) ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : '', text: '' }); }
      state.gdelt = now;
    } catch { state.miss = (state.miss || 0) + 1; if (state.miss > 5) { down.push('GDELT'); break; } }
  }
  delete state.miss;
  // YouTube interviews: only when a free YT_KEY secret is added. One search per company per day.
  const yt = process.env.YT_KEY;
  if (yt && (new Date().getUTCHours() < 5 || !state.yt)) {
    for (const id of ids.slice(0, 90)) try {
      const after = new Date(now - (state.yt ? 10 : 180) * DAY).toISOString();
      const r = JSON.parse(await get(`https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=8&order=date&relevanceLanguage=en&publishedAfter=${after}&q=${encodeURIComponent(`"${C.data[id].name}" battery interview`)}&key=${yt}`));
      for (const v of r.items || []) list.push({ kind: 'video', title: plain(v.snippet.title), url: 'https://www.youtube.com/watch?v=' + v.id.videoId, source: plain(v.snippet.channelTitle), date: ist(Date.parse(v.snippet.publishedAt)), text: plain(v.snippet.description) });
    } catch { down.push('YouTube'); break; }
    if (!down.includes('YouTube')) state.yt = now;
  }
  if (!list.length) return console.log('::warning::No feed could be read this time. Old news is kept.');
  const [n, m] = sort(list, state, C.data, now);
  for (const id of ids) state.checked[id] = now;
  state.updated = now; state.back = state.wide = true; state.down = down;
  const salt = N.moved ? newSalt() : N.salt;
  await save(dir + 'news.lock', state, pw, salt);
  if (C.moved) await save(dir + 'companies.lock', C.data, pw, salt);
  console.log(`${list.length} items read, ${n} new stories, ${m} market stories, ${Object.keys(state.industry).length} industry stories kept. Sources not reached: ${down.join(', ') || 'none'}.`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
