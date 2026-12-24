// v534 (Ravi, 11 Dec — SEO): city and category pages for influencers — /influencers/jaipur, /influencers/delhi-ncr,
// /influencers/fashion, /influencers/finance … Each page: ~300-word intro, real creator cards, price range, FAQ and a
// "Post a brief" button. A page exists only when 10+ approved creators match it (else 404 + not in the sitemap).
// Everything here is pure and shared: the server builds the HTML Google reads from it, the app page shows the same thing.

export const MIN_CREATORS = 10;
export const PAGE_CARDS = 24;

/* ─── cities ──────────────────────────────────────────────────────────────────────────────────────────────── */
// match: lower-case names a creator may type in "city" (after trimming "India" / state words)
export const CITY_PAGES = {
  jaipur: {
    name: "Jaipur", match: ["jaipur", "pink city"],
    local: "Jaipur's creator scene has grown far beyond heritage reels. Alongside travel and palace content, the Pink City now has strong fashion, jewellery, wedding, food and business creators — many of them speaking to audiences across Rajasthan in Hindi and Hinglish. For brands this is a big advantage: Jaipur creators know local festivals, markets like Johari Bazar and Bapu Bazar, and the wedding season that drives so much shopping here, and their content feels natural to buyers in tier-2 and tier-3 towns as well as the metros.",
  },
  "delhi-ncr": {
    name: "Delhi NCR", match: ["delhi", "new delhi", "delhi ncr", "ncr", "noida", "greater noida", "gurgaon", "gurugram", "ghaziabad", "faridabad"],
    local: "Delhi NCR — Delhi, Noida, Gurugram, Ghaziabad and Faridabad — has one of the densest creator communities in India. You will find everything from street-food and cafe reviewers to corporate, finance and startup creators in Gurugram, and fashion and beauty creators who shop Sarojini, Lajpat Nagar and the big malls. NCR audiences are large, fast-moving and very responsive to offers, which makes the region a natural first market for D2C launches, restaurant openings, app installs and event promotions.",
  },
  mumbai: {
    name: "Mumbai", match: ["mumbai", "bombay", "navi mumbai", "thane"],
    local: "Mumbai is home to India's film, fashion and advertising industries, and its creators reflect that — polished fashion and beauty content, comedy and entertainment, food walks from Mohammed Ali Road to Bandra cafes, and a growing finance and business crowd from the city's offices. Mumbai creators are used to working with brands and agencies, deliver to tight timelines, and their audiences set trends that the rest of the country follows a few weeks later.",
  },
  bangalore: {
    name: "Bangalore", match: ["bangalore", "bengaluru", "banglore"],
    local: "Bangalore's creators mirror the city: tech, gadgets, startups, personal finance and productivity sit next to cafe culture, fitness, travel and weekend getaways to Coorg and Chikmagalur. Audiences here are young, working and comfortable buying online, so Bangalore creators work especially well for apps, SaaS tools, D2C products, fitness brands and anything aimed at early adopters with spending power.",
  },
  kolkata: {
    name: "Kolkata", match: ["kolkata", "calcutta", "howrah"],
    local: "Kolkata creators bring a strong sense of culture — food, festivals like Durga Puja, literature, music and fashion with a Bengali touch. Their audiences are loyal and very engaged in Bengali, Hindi and English, which makes the city a good fit for food and restaurant brands, sarees and ethnic wear, books, beauty and any brand that wants to win eastern India rather than just reach it.",
  },
  pune: {
    name: "Pune", match: ["pune", "pimpri", "chinchwad"],
    local: "Pune mixes a big student population with IT professionals, which shows in its creators: education and career content, tech, fitness, food and cafe reviews, travel to the Sahyadris and student-life humour. Pune audiences respond well to apps, courses, fitness and food brands, and creators here are often more affordable than in Mumbai while reaching a similar young, urban crowd.",
  },
  hyderabad: {
    name: "Hyderabad", match: ["hyderabad", "secunderabad"],
    local: "Hyderabad creators cover food (biryani and beyond), tech and startups, Telugu entertainment, fashion and family content. The city's audiences are fast-growing and comfortable with Telugu, Hindi and English, so Hyderabad creators are a strong pick for brands entering Telangana and Andhra Pradesh, for food and restaurant launches and for tech products.",
  },
  chennai: {
    name: "Chennai", match: ["chennai", "madras"],
    local: "Chennai creators are known for food, Tamil entertainment, tech, classical arts and traditional fashion such as silk sarees and jewellery. Audiences here trust local voices and often prefer Tamil content, so working with Chennai creators is one of the best ways for brands to build real trust in Tamil Nadu rather than relying on national campaigns alone.",
  },
  ahmedabad: {
    name: "Ahmedabad", match: ["ahmedabad", "amdavad", "gandhinagar"],
    local: "Ahmedabad creators blend business, food, fashion and festival content — Navratri season in particular is a huge moment for brands here. Gujarati audiences are value-conscious and loyal once they trust a recommendation, which makes the city's creators a great fit for D2C products, ethnic wear, snacks, finance and business tools.",
  },
  lucknow: {
    name: "Lucknow", match: ["lucknow"],
    local: "Lucknow creators bring the city's tehzeeb to food walks, chikankari fashion, poetry, comedy and family content. Their Hindi-first audiences across Uttar Pradesh are large and highly engaged, so Lucknow creators help brands reach one of India's biggest consumer markets in a voice people relate to.",
  },
  indore: {
    name: "Indore", match: ["indore"],
    local: "Indore, India's cleanest city and a famous food capital, has a lively creator scene around street food (Sarafa and Chappan Dukan), fashion, education and local business. Creators here reach central India's growing middle class at fair rates, which makes Indore a smart market for food, retail, education and app brands.",
  },
  chandigarh: {
    name: "Chandigarh", match: ["chandigarh", "mohali", "panchkula", "tricity"],
    local: "Chandigarh tricity creators — Chandigarh, Mohali and Panchkula — cover fashion, fitness, Punjabi music and entertainment, food and lifestyle. Audiences in Punjab and Haryana have strong buying power, and creators here are a natural fit for fashion, automobiles, fitness, food and premium lifestyle brands.",
  },
  surat: {
    name: "Surat", match: ["surat"],
    local: "Surat is India's textile and diamond hub, and its creators lean into fashion, ethnic wear, food and business content. They are a natural fit for clothing, saree and jewellery brands, as well as food and D2C products aimed at Gujarat's value-conscious but high-spending shoppers.",
  },
  bhopal: {
    name: "Bhopal", match: ["bhopal"],
    local: "Bhopal creators share the city of lakes through food, travel, education and lifestyle content, speaking to Hindi-first audiences across Madhya Pradesh. They are a good fit for local businesses, education brands and products expanding into central India.",
  },
  patna: {
    name: "Patna", match: ["patna"],
    local: "Patna creators are known for education and career guidance, comedy, food and Bhojpuri and Hindi entertainment. Their audiences across Bihar are large and very engaged, which makes them valuable for education, apps, FMCG and finance brands looking for reach beyond the metros.",
  },
  dehradun: {
    name: "Dehradun", match: ["dehradun", "mussoorie"],
    local: "Dehradun creators showcase the hills — travel, cafes, nature, fitness and student life — and reach audiences across Uttarakhand and the travellers who visit it. They suit travel, outdoor, hospitality, cafe and lifestyle brands especially well.",
  },
  guwahati: {
    name: "Guwahati", match: ["guwahati"],
    local: "Guwahati creators are the gateway to the North East — fashion with local textiles, food, travel, music and lifestyle content in Assamese, Hindi and English. They help brands reach a fast-growing, style-conscious audience that national campaigns often miss.",
  },
  kochi: {
    name: "Kochi", match: ["kochi", "cochin", "ernakulam"],
    local: "Kochi creators cover Kerala food, travel, Malayalam entertainment, fashion and lifestyle. Malayali audiences are highly digital and engaged, and creators here suit travel, food, fashion and gold and jewellery brands.",
  },
  nagpur: {
    name: "Nagpur", match: ["nagpur"],
    local: "Nagpur creators make food, education, comedy and lifestyle content for audiences across Vidarbha and central India, at rates that are usually friendlier than the big metros.",
  },
  udaipur: {
    name: "Udaipur", match: ["udaipur"],
    local: "Udaipur creators turn the city of lakes into travel, wedding, hospitality and lifestyle content — a natural fit for hotels, wedding and fashion brands.",
  },
};

/* ─── categories ──────────────────────────────────────────────────────────────────────────────────────────── */
export const CATEGORY_PAGES = {
  fashion: {
    name: "Fashion", match: ["fashion", "style", "styling", "clothing", "ethnic wear", "outfits", "modeling", "model"],
    local: "Fashion creators are the biggest single group of influencers in India, and the most-hired by D2C brands. They style outfits, run try-on hauls, review new drops and show how one piece works for college, office, weddings and festivals. A good fashion Reel does more than show the product — it answers the questions a buyer has about fit, fabric and price, which is why fashion creators move sales so directly for clothing, footwear, jewellery and accessories brands.",
  },
  beauty: {
    name: "Beauty", match: ["beauty", "makeup", "make up", "skincare", "skin care", "hair", "haircare", "cosmetics", "grooming"],
    local: "Beauty creators test products on camera — makeup looks, skincare routines, hair care and honest reviews — so their followers trust what they recommend. Beauty is one of the highest-converting categories on Instagram because people want to see a product on real skin before they buy. These creators work best for makeup, skincare, hair, fragrance, salons and grooming brands.",
  },
  finance: {
    name: "Finance", match: ["finance", "personal finance", "investing", "investment", "stock", "stocks", "trading", "stock market", "money", "crypto", "fintech", "insurance", "tax"],
    local: "Finance creators explain money in plain Hindi and English — saving, investing, mutual funds, stocks, credit cards, taxes and insurance. Their audiences come to learn, so they trust recommendations more than in almost any other category. Finance creators are a strong fit for fintech apps, brokers, banks, insurance, credit and money-management tools, as long as the brief stays honest and compliant.",
  },
  lifestyle: {
    name: "Lifestyle", match: ["lifestyle", "vlog", "vlogs", "vlogger", "daily vlog", "life"],
    local: "Lifestyle creators share their everyday life — routines, home, outfits, food, travel and small wins — so products fit naturally into their content. Their followers feel they know them personally, which makes lifestyle creators flexible partners for almost any consumer brand: home and kitchen, fashion, beauty, food, apps, gadgets and services.",
  },
  food: {
    name: "Food", match: ["food", "foodie", "food blogger", "cooking", "recipes", "recipe", "chef", "baking", "restaurant", "cafe"],
    local: "Food creators review restaurants and cafes, cook recipes and hunt down street food — and food content gets some of the highest saves and shares on Instagram. They are the go-to partners for restaurant and cafe launches, cloud kitchens, packaged foods, kitchen appliances and delivery apps, because a single good Reel can fill tables the same week.",
  },
  business: {
    name: "Business", match: ["business", "entrepreneur", "entrepreneurship", "startup", "startups", "marketing", "career", "motivation", "branding"],
    local: "Business creators talk about startups, marketing, sales, careers and building a brand — often with case studies of real Indian companies. Their audiences are founders, professionals and students who want to grow, which makes these creators a strong fit for B2B tools, SaaS, courses, finance products and services sold to small businesses.",
  },
  entertainment: {
    name: "Entertainment", match: ["entertainment", "comedy", "comedian", "memes", "meme", "acting", "actor", "skits", "humour", "humor", "funny"],
    local: "Entertainment and comedy creators get the widest reach on Instagram — skits, relatable humour, acting and trends that people watch again and share with friends. They are ideal when a brand wants awareness and recall, for example an app launch, a new product or a festive campaign, because a funny story carries the brand further than a plain ad.",
  },
  fitness: {
    name: "Fitness", match: ["fitness", "gym", "health", "fitness & health", "health & fitness", "yoga", "workout", "nutrition", "wellness", "sports"],
    local: "Fitness creators share workouts, diet tips, transformations and wellness routines, and their followers act on what they see. They suit sportswear, supplements, healthy food, fitness apps, gyms and wellness brands — especially when the creator actually uses the product in their routine. Fitness audiences notice when a product is only held up for the camera, so long-term partnerships and honest “I tried it for 30 days” content work far better here than one-off posts.",
  },
  travel: {
    name: "Travel", match: ["travel", "traveller", "traveler", "travel blogger", "tourism", "trips", "explore"],
    local: "Travel creators show destinations, stays, itineraries and budgets, and their content is saved by people planning their next trip. They are a strong fit for hotels and homestays, travel apps, airlines, luggage, cameras and tourism boards. Because travel Reels keep getting saved and searched for months, a good stay or itinerary video keeps sending bookings long after it is posted — much longer than a typical ad.",
  },
  tech: {
    name: "Tech", match: ["tech", "technology", "gadgets", "gadget", "mobile", "smartphones", "apps", "ai", "coding", "software"],
    local: "Tech creators review phones, gadgets, apps and AI tools, and explain technology in simple language. Buyers watch these reviews right before they purchase, which makes tech creators valuable for electronics, apps, software and accessories brands. Honest unboxings, comparisons and “is it worth it” videos are the formats that move sales, and the best tech creators are trusted precisely because they also say what a product does badly.",
  },
  education: {
    name: "Education", match: ["education", "educational", "edtech", "study", "students", "teacher", "learning", "exam", "upsc", "english"],
    local: "Education creators teach — exams, careers, languages, skills and general knowledge — to audiences that come to learn. They fit edtech apps, courses, coaching institutes, books and career platforms. Learners save and rewatch this content before exams and decisions, so a recommendation from a trusted teacher keeps working for months.",
  },
  art: {
    name: "Art", match: ["art", "artist", "artists", "painting", "drawing", "craft", "crafts", "diy", "music", "singer", "dance", "dancer", "photography"],
    local: "Art and music creators — painters, crafters, singers, dancers and photographers — make content that people watch for the skill itself. They suit stationery, art supplies, instruments, cameras, home decor and brands that want a creative, premium feel. Their audiences are loyal and comment a lot, and a product used inside a real artwork, song or performance is remembered far longer than a plain review.",
  },
  parenting: {
    name: "Parenting", match: ["parenting", "mom", "mother", "mommy", "kids", "family", "baby"],
    local: "Parenting and family creators share real life with kids — routines, tips, products and honest reviews — to audiences of parents who trust them deeply. They fit baby and kids products, food, education, home and health brands. Parents ask each other before they buy anything for their children, and these creators are the friend they ask — which is why their recommendations convert so well.",
  },
  gaming: {
    name: "Gaming", match: ["gaming", "gamer", "games", "esports"],
    local: "Gaming creators stream, review and play — and reach young, very engaged audiences. They fit gaming apps, gadgets, energy drinks and youth brands. Gaming audiences are mostly young men aged 16–30 who are hard to reach with normal ads, and they watch long streams, so a natural mention inside a game session can land better than a separate sponsored post.",
  },
};

/* ─── matching ────────────────────────────────────────────────────────────────────────────────────────────── */
const low = (s) => String(s ?? "").toLowerCase().trim();
const normCity = (s) => low(s).replace(/\(.*?\)/g, " ").replace(/,?\s*(india|rajasthan|maharashtra|karnataka|west bengal|uttar pradesh|haryana|gujarat|telangana|tamil nadu|kerala|punjab|madhya pradesh|bihar|uttarakhand|assam)\b/g, "").replace(/[^a-z ]+/g, " ").replace(/\s+/g, " ").trim();

const CITY_LOOKUP = (() => {
  const m = new Map();
  for (const [slug, c] of Object.entries(CITY_PAGES)) for (const name of c.match) m.set(name, slug);
  return m;
})();
/** The city page a creator belongs to (slug) or "". Pure. */
export function cityKeyOf(row) {
  const raw = normCity(row?.city);
  if (!raw) return "";
  if (CITY_LOOKUP.has(raw)) return CITY_LOOKUP.get(raw);
  // "Jaipur Rajasthan", "Noida Sector 62" … → the first known city word(s)
  for (const [name, slug] of CITY_LOOKUP) if (new RegExp(`(^| )${name}( |$)`).test(raw)) return slug;
  return "";
}

const CAT_LOOKUP = (() => {
  const m = new Map();
  for (const [slug, c] of Object.entries(CATEGORY_PAGES)) for (const name of c.match) m.set(name, slug);
  return m;
})();
/** The category pages a creator belongs to (slugs). Reads category, categories, niche, primary_niche, content_niches. Pure. */
export function categoryKeysOf(row) {
  const parts = [];
  const add = (v) => {
    if (v == null) return;
    if (Array.isArray(v)) return v.forEach(add);
    if (typeof v === "object") return;
    String(v).split(/[,/|;&+]|\band\b/i).forEach((p) => parts.push(low(p)));
  };
  add(row?.category); add(row?.categories); add(row?.niche); add(row?.primary_niche); add(row?.content_niches);
  const out = new Set();
  for (const p0 of parts) {
    const p = p0.replace(/[^a-z ]+/g, " ").replace(/\s+/g, " ").trim();
    if (!p) continue;
    if (CAT_LOOKUP.has(p)) { out.add(CAT_LOOKUP.get(p)); continue; }
    for (const w of p.split(" ")) if (CAT_LOOKUP.has(w)) out.add(CAT_LOOKUP.get(w));
  }
  return [...out];
}

/** "city" | "category" | null for a page slug. Pure. */
export function pageKind(slug) {
  const s = low(slug);
  if (CITY_PAGES[s]) return "city";
  if (CATEGORY_PAGES[s]) return "category";
  return null;
}

/* ─── numbers ─────────────────────────────────────────────────────────────────────────────────────────────── */
export const followersOf = (r) => Number(r?.followers_instagram || r?.ig_followers || r?.follower_count || r?.followers || 0) || 0;
export const reelRateOf = (r) => {
  const rc = (r && typeof r.rate_card === "object" && r.rate_card) || {};
  return Number(r?.rate_reel || r?.reel_rate || rc.reels || rc.reel || 0) || 0;
};
export const erOf = (r) => { const e = Number(r?.engagement_rate); return Number.isFinite(e) && e > 0 && e < 60 ? Math.round(e * 100) / 100 : null; };
const photoOf = (r) => { const p = String(r?.avatar_url || r?.photo || r?.profile_photo || "").trim(); return /^https:\/\//i.test(p) && p.length < 2000 ? p : ""; };
const handleOf = (r) => String(r?.instagram_handle || r?.handle || "").trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/^@+/, "").replace(/[/?#].*$/, "");

// Same bands as the Ybex Journal guide "Influencer rates in India" (per Instagram Reel, 2026)
export const TIERS = [
  { key: "nano", label: "Nano", range: "1K–10K followers", min: 0, max: 10_000, low: 2_000, high: 8_000 },
  { key: "micro", label: "Micro", range: "10K–100K followers", min: 10_000, max: 100_000, low: 8_000, high: 80_000 },
  { key: "mid", label: "Mid-tier", range: "100K–500K followers", min: 100_000, max: 500_000, low: 25_000, high: 150_000 },
  { key: "macro", label: "Macro", range: "500K–2M followers", min: 500_000, max: 2_000_000, low: 200_000, high: 800_000 },
  { key: "mega", label: "Top creators", range: "2M+ followers", min: 2_000_000, max: Infinity, low: 800_000, high: null },
];
export const tierOf = (f) => TIERS.find((t) => f >= t.min && f < t.max) || TIERS[0];

export function inr(n) {
  const v = Math.round(Number(n) || 0);
  if (v >= 100_000) { const l = v / 100_000; return `₹${(l >= 10 ? Math.round(l) : Math.round(l * 10) / 10).toLocaleString("en-IN")} lakh`; }
  return `₹${v.toLocaleString("en-IN")}`;
}
export function fmtFollowers(n) {
  const v = Number(n) || 0;
  if (v >= 1_000_000) return `${Math.round(v / 100_000) / 10}M`;
  if (v >= 1_000) return `${Math.round(v / 100) / 10}K`;
  return String(v);
}
const pct = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.round((sorted.length - 1) * p)))];

/* ─── page builder ────────────────────────────────────────────────────────────────────────────────────────── */
/** Rows → the creators of one page, best first (more followers, then engagement). Pure. */
export function creatorsFor(slug, rows) {
  const kind = pageKind(slug);
  if (!kind || !Array.isArray(rows)) return [];
  const s = low(slug);
  return rows
    .filter((r) => r && String(r.name || "").trim() && (kind === "city" ? cityKeyOf(r) === s : categoryKeysOf(r).includes(s)))
    .sort((a, b) => followersOf(b) - followersOf(a) || (erOf(b) || 0) - (erOf(a) || 0));
}

/** Every page that has MIN_CREATORS+ creators → [{ slug, kind, name, count }] (cities first, bigger first). Pure. */
export function livePages(rows) {
  const city = new Map(), cat = new Map();
  for (const r of rows || []) {
    if (!r || !String(r.name || "").trim()) continue;
    const c = cityKeyOf(r); if (c) city.set(c, (city.get(c) || 0) + 1);
    for (const k of categoryKeysOf(r)) cat.set(k, (cat.get(k) || 0) + 1);
  }
  const list = (m, kind, defs) => [...m.entries()].filter(([, n]) => n >= MIN_CREATORS).map(([slug, count]) => ({ slug, kind, name: defs[slug].name, count })).sort((a, b) => b.count - a.count);
  return [...list(city, "city", CITY_PAGES), ...list(cat, "category", CATEGORY_PAGES)];
}

const topCounts = (items, n) => {
  const m = new Map();
  for (const k of items) if (k) m.set(k, (m.get(k) || 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
};
const list3 = (arr) => (arr.length <= 1 ? arr.join("") : `${arr.slice(0, -1).join(", ")} and ${arr[arr.length - 1]}`);

/** One page: text, numbers, cards and FAQ. null when the slug is unknown or has fewer than MIN_CREATORS creators.
 *  markupPct: the % brands see on rate cards (0 in the split-fee model). Pure. */
export function buildInfluencerPage(slug, rows, { markupPct = 0, links = [] } = {}) {
  const kind = pageKind(slug);
  if (!kind) return null;
  const s = low(slug);
  const def = kind === "city" ? CITY_PAGES[s] : CATEGORY_PAGES[s];
  const all = creatorsFor(s, rows);
  if (all.length < MIN_CREATORS) return null;

  const mark = (v) => Math.round(v * (1 + (Number(markupPct) || 0) / 100));
  const rates = all.map(reelRateOf).filter((v) => v >= 300).map(mark).sort((a, b) => a - b);
  const ers = all.map(erOf).filter((v) => v != null).sort((a, b) => a - b);
  const tierCount = TIERS.map((t) => ({ ...t, count: all.filter((r) => tierOf(followersOf(r)).key === t.key).length })).filter((t) => t.count > 0);
  const reach = all.reduce((sum, r) => sum + followersOf(r), 0);
  const medianEr = ers.length ? pct(ers, 0.5) : null;
  const realRates = rates.length >= 3 ? { low: pct(rates, 0.1), median: pct(rates, 0.5), high: pct(rates, 0.9), count: rates.length } : null;
  const shown = tierCount.length ? tierCount : [TIERS[0]];
  const bandLow = Math.min(...shown.map((t) => t.low));
  const bandHigh = shown.some((t) => t.high == null) ? null : Math.max(...shown.map((t) => t.high));

  // what the other side looks like: top niches for a city page, top cities for a category page
  const others = kind === "city"
    ? topCounts(all.flatMap((r) => categoryKeysOf(r)), 4).map(([k]) => CATEGORY_PAGES[k].name.toLowerCase())
    : topCounts(all.map((r) => cityKeyOf(r)), 4).map(([k]) => CITY_PAGES[k].name);

  const who = kind === "city" ? `influencers in ${def.name}` : `${def.name.toLowerCase()} influencers in India`;
  const Who = kind === "city" ? `Influencers in ${def.name}` : `${def.name} influencers in India`;
  const n = all.length;
  const tierLine = list3(tierCount.slice().sort((a, b) => b.count - a.count).slice(0, 3).map((t) => `${t.count} ${t.label.toLowerCase()}`));

  const data = [
    `Right now Ybex lists ${n} verified ${who}, with a combined Instagram reach of about ${fmtFollowers(reach)} followers.`,
    tierLine ? `The mix is ${tierLine} creators, so you can pick a few big names for reach or several smaller creators for trust and better value.` : "",
    medianEr != null ? `The typical engagement rate across these creators is ${medianEr}%, and every creator card shows their own numbers pulled from Instagram — followers, engagement and reach — not screenshots.` : `Every creator card shows their own numbers pulled from Instagram, not screenshots.`,
    others.length ? (kind === "city" ? `The most common niches among ${def.name} creators on Ybex are ${list3(others)}.` : `Most of these creators are based in ${list3(others)}, so you can also target a city.`) : "",
    realRates ? `On their Ybex rate cards, a Reel from these creators usually costs ${inr(realRates.low)} to ${inr(realRates.high)}.` : "",
    kind === "city"
      ? `If you run a local business in ${def.name} — a cafe, boutique, salon, gym or showroom — a few local micro creators often bring more walk-ins than one big name, because their followers actually live nearby.`
      : `A good rule for ${def.name.toLowerCase()} campaigns: mix one or two bigger creators for reach with five to ten micro creators for trust, and let each one make the content in their own style instead of reading a script.`,
  ].filter(Boolean).join(" ");

  const how = `Hiring on Ybex is simple. Post a brief with your product, the kind of content you want and your budget — it is free to post. Creators who fit send you their pitch, or you can invite anyone from this page directly. Chat inside the app, agree on the deliverables, and pay through Ybex: the money is held safely and released to the creator only after you approve the content. No agency, no follow-ups on WhatsApp, and you always know what you are paying for.`;

  const intro = [def.local, data, how];

  const tierText = shown.map((t) => `${t.label} (${t.range}): ${inr(t.low)}${t.high ? `–${inr(t.high)}` : "+"}`).join("; ");
  const faqs = [
    {
      q: kind === "city" ? `How much do influencers in ${def.name} charge?` : `How much do ${def.name.toLowerCase()} influencers charge in India?`,
      a: `Rates depend mostly on followers. A rough guide per Instagram Reel: ${tierText}.${realRates ? ` On Ybex, the rate cards of ${realRates.count} of these creators put a typical Reel at ${inr(realRates.median)}, with most between ${inr(realRates.low)} and ${inr(realRates.high)}.` : ""} Views, engagement, niche and extras like usage rights decide where in the band a price lands.`,
    },
    {
      q: `How many ${who} are on Ybex?`,
      a: `${n} verified creators right now, and the list grows every week as the Ybex team approves new profiles. Every creator is checked before they appear here.`,
    },
    kind === "city"
      ? { q: `Which niches are popular among ${def.name} creators?`, a: others.length ? `On Ybex, ${def.name} creators most often make ${list3(others)} content. Use the filters on Explore to narrow down by niche, followers and engagement.` : `Fashion, lifestyle, food and business are common. Use the filters on Explore to narrow down by niche, followers and engagement.` }
      : { q: `Where are ${def.name.toLowerCase()} creators on Ybex based?`, a: others.length ? `Most are in ${list3(others)}, but many work with brands anywhere in India — content is shot where they are and shared online.` : `All over India — content is shot where they are and shared online.` },
    {
      q: `How do I hire ${who} on Ybex?`,
      a: `Post a free brief with your product, content type and budget, or invite a creator from their profile. Agree on the deliverables in chat, then pay through Ybex — the payment is held safely and released only after you approve the content.`,
    },
    {
      q: `Are the follower numbers real?`,
      a: `Ybex reads followers, engagement and reach from Instagram and the team reviews every profile before it goes live. For any creator you can also check the audience with the free fake follower checker before you pay.`,
    },
  ];

  const cards = all.slice(0, PAGE_CARDS).map((r) => {
    const f = followersOf(r);
    const rate = reelRateOf(r);
    return {
      id: String(r.user_id || r.id || ""),
      name: String(r.name || "").trim(),
      handle: handleOf(r),
      photo: photoOf(r),
      city: kind === "category" && cityKeyOf(r) ? CITY_PAGES[cityKeyOf(r)].name : String(r.city || "").trim(),
      niche: kind === "city" ? (categoryKeysOf(r).slice(0, 2).map((k) => CATEGORY_PAGES[k].name).join(" · ")) : def.name,
      followers: f,
      er: erOf(r),
      tier: tierOf(f).label,
      rate: rate >= 300 ? mark(rate) : null,
    };
  });

  const title = kind === "city" ? `Top Influencers in ${def.name} — Hire Verified Creators | Ybex` : `Top ${def.name} Influencers in India — Hire Verified Creators | Ybex`;
  const description = kind === "city"
    ? `${n} verified Instagram influencers in ${def.name} with real followers, engagement and rates. Compare creators, see price ranges and post a free brief on Ybex.`
    : `${n} verified ${def.name.toLowerCase()} influencers in India with real followers, engagement and rates. Compare creators, see price ranges and post a free brief on Ybex.`;

  return {
    slug: s, kind, name: def.name, title: title.length > 70 ? `${Who} | Ybex` : title, description,
    h1: kind === "city" ? `Influencers in ${def.name}` : `${def.name} influencers in India`,
    intro, count: n, reach, medianEr,
    price: { tiers: shown.map(({ key, label, range, low, high, count }) => ({ key, label, range, low, high, count: count || 0 })), low: bandLow, high: bandHigh, real: realRates },
    cards, faqs,
    related: (links || []).filter((l) => l.slug !== s).slice(0, 12),
  };
}

/** Words in the intro (the page's own text) — Ravi asked for ~300. Pure. */
export const introWords = (page) => (page?.intro || []).join(" ").split(/\s+/).filter(Boolean).length;
