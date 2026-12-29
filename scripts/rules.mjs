// Decides which stories belong to which company, and how important they are.
const E = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// A name must start with a capital or digit in the story, so "reliance" the word is not Reliance the company.
const word = s => { const r = new RegExp('(?<![A-Za-z0-9])' + E(s).replace(/\s+/g, '\\s+') + '(?![A-Za-z0-9])', /^[A-Z0-9]{2,5}$|^[A-Z][a-z]+[A-Z]/.test(s) ? '' : 'i'); return { test: t => { const m = r.exec(t); return !!m && (!/^[A-Z]/.test(s) || [...t.matchAll(new RegExp(r.source, 'g' + r.flags))].some(x => /^[A-Z]/.test(x[0]))); } }; };
const TAIL = /\s+(energy|energies|power|solar|group|systems|solutions|tech|technologies|chemicals|limited|ltd)\.?$/i;
export const BATT = /batter(y|ies)|\bBESS\b|energy[- ]storage|storage (system|project|capacity|tender)|gigafactor|lithium|li-ion|sodium[- ]ion|\bcells?\b(?=.*(plant|factory|manufactur|GWh|batter))|\b[\d.,]+\s?(GWh|MWh)\b|\bACC\b/i;
const FACT = /\b(plants?|factor(y|ies)|gigafactor(y|ies)|manufactur\w*|assembly lines?|production lines?|unit|facility|facilities)\b/i;
const PLAN = /\b(plans?|to (set up|build|invest|establish|expand|start|make)|set(s|ting)? up|will (build|invest|set up)|invest(s|ment|ing)?|expan(d|ds|sion)|MoU|land|approv\w+|bids?|bidders?|incentive|PLI|proposes?|announces?|lays? foundation|foundation stone)\b/i;
const USE = /\b(orders?|wins?|won|bags?|commission\w*|inaugurat\w*|funding|raises?|partners?(hip)?|joint venture|JV|appoints?|tie-?up|acquir\w+|supply|contract|awarded|starts? production)\b/i;
const NOISE = /\b(share price|shares? (jump|rise|fall|surge|gain|slip|tank|soar|rall)\w*|stocks? (to|in|jump|rise|fall|surge)\w*|target price|multibagger|sensex|nifty|buy or sell|gmp|brokerages?|dividend|upper circuit)\b/i;
const INDIA = /\b(India\w*|Gujarat|Maharashtra|Karnataka|Tamil Nadu|Telangana|Andhra|Rajasthan|Uttar Pradesh|Madhya Pradesh|Odisha|Chhattisgarh|Haryana|Punjab|West Bengal|Assam|Kerala|Jharkhand|Bihar|Goa|Pune|Chennai|Hyderabad|Bengaluru|Bangalore|Mumbai|Hosur|Nagpur|Ahmedabad|Vadodara|Noida|crore|lakh)\b|₹/i;
const FARM = /\b(BESS|battery|storage) (tender|auction|project)|\b(tender|auction)\b/i;
export function matcher(companies) {
  const L = Object.entries(companies).map(([id, c]) => {
    const full = [c.name, ...String(c.aka || '').split(/[,;]/)].map(s => s.trim()).filter(Boolean), loose = new Set;
    for (const f of full) { const s = f.replace(TAIL, ''); if (s !== f && (s.length >= 6 || /\s/.test(s))) loose.add(s); }
    // Names of five letters or fewer are often ordinary words, so they always need a battery word beside them.
    return { id, not: String(c.not || '').split(/[,;]/).map(s => s.trim()).filter(Boolean).map(word), full: full.filter(f => f.length > 5).map(word), loose: [...loose, ...full.filter(f => f.length <= 5)].map(word) };
  });
  return (title, text) => {
    const all = title + '. ' + text, batt = BATT.test(all), topic = batt || (FACT.test(title) && PLAN.test(title));
    return L.filter(c => {
      if (c.not.some(r => r.test(title))) return false;
      if (c.full.some(r => r.test(title))) return topic;
      if (c.loose.some(r => r.test(title))) return BATT.test(title);
      return c.full.some(r => r.test(text)) && BATT.test(title);
    }).map(c => c.id);
  };
}
export const noise = t => NOISE.test(t);
export const signal = (title, text = '') => {
  const b = BATT.test(title + ' ' + text);
  if (b && FACT.test(title) && PLAN.test(title)) return 'hot';
  return b && (USE.test(title) || FACT.test(title) || PLAN.test(title)) ? 'useful' : 'fyi';
};
export const market = (title, text) => BATT.test(title) && FACT.test(title) && !FARM.test(title) && INDIA.test(title + ' ' + text) && !noise(title);
