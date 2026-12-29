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

// Industry tab: every story about BESS or cell making, sorted into India and International.
const STORE = /\bBESS\b|batter(y|ies)[- ](energy[- ])?storage|energy[- ]storage|storage (system|project|capacity|tender|plant)|grid[- ]scale|\d\s?[GM]Wh/i;
const CELL = /batter(y|ies) cells?|(?<!solar |PV |fuel )\bcell (plant|factory|manufactur\w*|production|maker|line|capacity)|gigafactor|\bACC\b|li(thium)?[- ]ion|sodium[- ]ion|solid[- ]state batter|cathode|\banodes?\b|electrolyte|(prismatic|cylindrical|pouch) cells?|batter(y|ies) (material|plant|factory|factories|manufactur\w*|production|maker|makers|giant)|\bLFP\b/i;
const MAKE = /\b(factor(y|ies)|gigafactor(y|ies)|manufactur\w*|assembly|production|produce[sd]?|cell plants?|battery plants?|(BESS|battery|cell|lithium)[\w -]{0,20} (plant|facility|unit)|pilot line|production line)\b/i;
const PROJ = /\b(tenders?|auctions?|commission\w*|PPA|project|projects|MWh|GWh|bids?|awarded|wins?|orders?|connect(s|ed)|energis\w+|energiz\w+|under construction|breaks ground|operational|developer)\b/i;
const INDIAN = /\b(INR|Rs\.?|SECI|NTPC|NHPC|SJVN|GUVNL|MSEDCL|NVVN|MNRE|CEA|CERC|Ministry of (Power|Heavy)|Adani|Tata|Reliance|Waaree|Ola Electric|Exide|Amara Raja|JSW|ACME|ReNew|Avaada|Vikram Solar|Premier Energies|Kerala|Ladakh|Delhi|Bikaner|Khavda)\b/;
const ABROAD = /\b(US|USA|U\.S\.|UK|EU|America\w*|United (States|Kingdom)|Europe\w*|China|Chinese|German\w*|France|French|Spain|Spanish|Ital(y|ian)|Poland|Polish|Hungar\w*|Sweden|Swedish|Norw\w*|Finland|Finnish|Denmark|Danish|Netherlands|Dutch|Belgi\w*|Austria\w*|Swiss|Switzerland|Portug\w*|Greece|Greek|Bulgaria\w*|Romania\w*|Czech|Slovak\w*|Serbia\w*|Ukrain\w*|Turk\w*|Ireland|Scotland|Australia\w*|Japan\w*|Korea\w*|Taiwan\w*|Vietnam\w*|Thai\w*|Malaysia\w*|Indonesia\w*|Philippin\w*|Singapore|Canad\w*|Mexic\w*|Brazil\w*|Chile\w*|Argentin\w*|Colombia\w*|Peru|Saudi|UAE|Abu Dhabi|Dubai|Oman|Israel\w*|Egypt\w*|Morocc\w*|South Africa\w*|Kenya|Nigeria|Pakistan|Bangladesh|Sri Lanka|Nepal|Texas|California|Nevada|Arizona|Michigan|Ohio|Queensland|New South Wales|Victoria|Ontario|CATL|BYD|LG Energy|Samsung SDI|SK On|Northvolt|Tesla|Hithium|EVE Energy|Gotion|Fluence|Panasonic)\b/;
const HOME = new Set(['Mercom India', 'pv magazine India', 'Renewable Watch', 'Business Standard', 'Saur Energy', 'SolarQuarter', 'EVreporter']);
export function industry(title, text, source, known) {
  if (noise(title) || !(STORE.test(title) || CELL.test(title) || /batter(y|ies)/i.test(title) || (/\bstorage\b/i.test(title) && STORE.test(text)))) return null;
  const seg = [STORE.test(title) && 'BESS', CELL.test(title) && 'Cell'].filter(Boolean);
  if (!seg.length) { if (STORE.test(text)) seg.push('BESS'); if (CELL.test(text)) seg.push('Cell'); }
  if (!seg.length && PROJ.test(title) && !/\b(EVs?|electric|vehicles?|cars?|bus(es)?|swap\w*|scooters?|recycl\w*)\b/i.test(title)) seg.push('BESS');
  if (!seg.length) return null;
  const type = MAKE.test(title) ? 'factory' : PROJ.test(title) ? 'project' : 'other';
  const here = INDIA.test(title) || INDIAN.test(title), away = ABROAD.test(title);
  const india = here || (!away && (known || HOME.has(source) || INDIA.test(text)));
  return india || type !== 'other' ? { seg, type, india } : null;
}
