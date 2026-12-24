// v577 (Ravi, approved prototype): the questions Eva asks right after a new account is made, and what is saved.
// Pure — the screen is src/pages/app/AppEvaSetup.jsx.
import { CATEGORIES_WITH_SUBS, INDIAN_CITIES, CITY_TO_STATE } from "./constants";

/** Creators: every niche and sub-niche the app matches campaigns with. { label, group } — group is the saved niche. */
export const CREATOR_CATEGORIES = (() => {
  const seen = new Set(), out = [];
  for (const [g] of Object.entries(CATEGORIES_WITH_SUBS)) { seen.add(g.toLowerCase()); out.push({ label: g, group: g }); }
  for (const [g, subs] of Object.entries(CATEGORIES_WITH_SUBS)) for (const s of subs) { if (seen.has(s.toLowerCase())) continue; seen.add(s.toLowerCase()); out.push({ label: s, group: g }); }
  return out;
})();

// Brands: what they sell → the business type the server knows (lib/brandSignup.js), the industry, and creator niches.
const B = (label, type, group, niches) => ({ label, type, group, niches });
export const BRAND_CATEGORIES = [
  B("Skincare", "d2c", "Beauty", ["Beauty"]), B("Cosmetics", "d2c", "Beauty", ["Beauty"]), B("Skin & hair care", "d2c", "Beauty", ["Beauty"]),
  B("Salon & spa", "salon", "Beauty", ["Beauty", "Lifestyle"]), B("Skin clinic", "salon", "Beauty", ["Beauty"]), B("Dental / health clinic", "salon", "Health", ["Fitness & Health"]), B("Barber shop", "salon", "Beauty", ["Beauty", "Fashion"]),
  B("Clothing", "d2c", "Fashion", ["Fashion"]), B("Ethnic wear", "d2c", "Fashion", ["Fashion"]), B("Footwear", "d2c", "Fashion", ["Fashion"]), B("Jewellery", "shop", "Fashion", ["Fashion"]), B("Bags & accessories", "d2c", "Fashion", ["Fashion"]),
  B("Café", "cafe", "Food", ["Food"]), B("Restaurant", "cafe", "Food", ["Food"]), B("Bakery & sweets", "cafe", "Food", ["Food"]), B("Snacks & packaged food", "d2c", "Food", ["Food"]), B("Pickles & spices", "d2c", "Food", ["Food"]), B("Cloud kitchen", "cafe", "Food", ["Food"]),
  B("Mobile app", "app", "Tech", ["Technology"]), B("Electronics & gadgets", "shop", "Tech", ["Technology"]), B("Software / SaaS", "app", "Tech", ["Technology", "Business & Startups"]), B("Gaming", "app", "Tech", ["Gaming"]),
  B("Gym & fitness", "shop", "Fitness", ["Fitness & Health"]), B("Supplements & nutrition", "d2c", "Fitness", ["Fitness & Health"]), B("Wellness & ayurveda", "d2c", "Health", ["Spiritual & Wellness", "Fitness & Health"]),
  B("Home decor", "d2c", "Home", ["Lifestyle"]), B("Furniture", "shop", "Home", ["Lifestyle"]), B("Kitchenware", "d2c", "Home", ["Food", "Lifestyle"]), B("Real estate", "shop", "Property", ["Real Estate"]), B("Interior design", "shop", "Home", ["Lifestyle"]),
  B("Hotel & homestay", "shop", "Travel", ["Travel"]), B("Travel agency", "shop", "Travel", ["Travel"]), B("Education & coaching", "shop", "Education", ["Education"]), B("Online courses", "app", "Education", ["Education"]),
  B("Kids & toys", "d2c", "Kids", ["Parenting"]), B("Pet products", "d2c", "Pets", ["Lifestyle"]), B("Cars & bikes", "shop", "Auto", ["Automotive"]), B("Finance & insurance", "app", "Finance", ["Finance & Investing"]), B("Events & weddings", "shop", "Events", ["Lifestyle", "Fashion"]), B("Photography", "shop", "Events", ["Art & Design"]), B("Gifts & flowers", "shop", "Gifts", ["Lifestyle"]), B("Books & stationery", "shop", "Education", ["Books"]), B("Sports goods", "shop", "Sports", ["Sports"]), B("Music & movies", "app", "Entertainment", ["Music", "Comedy"]),
  B("Marketing agency", "agency", "Agency", []),
];
const INDUSTRY = { Beauty: "Beauty", Health: "Health", Fashion: "Fashion", Food: "Food", Tech: "Tech", Fitness: "Fitness", Home: "Home", Property: "Real Estate", Travel: "Travel", Education: "Education", Kids: "Kids", Pets: "Pets", Auto: "Automotive", Finance: "Finance", Events: "Events", Gifts: "Retail", Sports: "Sports", Entertainment: "Entertainment", Agency: "Marketing" };

export const CITY_OPTIONS = INDIAN_CITIES.map((c) => ({ label: c, group: CITY_TO_STATE[c] || "" }));
export const ALL_INDIA = "All India";

/** Rows for what is typed: starts-with first, then a word inside. Pure. */
export function matchOptions(options, typed) {
  const q = String(typed || "").trim().toLowerCase();
  if (!q) return options;
  const a = [], b = [];
  for (const o of options) { const l = o.label.toLowerCase(); if (l.startsWith(q)) a.push(o); else if (l.split(/[\s/&-]+/).some((w) => w.startsWith(q)) || String(o.group || "").toLowerCase().startsWith(q)) b.push(o); }
  return [...a, ...b];
}

export const digits = (v) => String(v || "").replace(/\D/g, "");
export const money = (v) => { const d = digits(v).slice(0, 7); return d ? Number(d).toLocaleString("en-IN") : ""; };
/** Amount chips near what creators of this size usually type first — only a shortcut, never saved by itself. Pure. */
export function rateChips(followers) {
  const f = Number(followers) || 0;
  if (f >= 500000) return [15000, 25000, 40000];
  if (f >= 100000) return [6000, 10000, 15000];
  if (f >= 30000) return [3000, 5000, 8000];
  return [2000, 3000, 4000];
}
const REAL_NAME = (n) => { const t = String(n || "").trim(); return t.length >= 2 && !t.startsWith("@") && !t.includes("@") && !/^(creator|brand|user|new user)$/i.test(t) && !/^\+?\d[\d\s]+$/.test(t) ? t : ""; };
export const realName = REAL_NAME;

/** v577 (Ravi): whoever joined with a mobile number is asked for an email, whoever joined with email / Google for a mobile
 *  number. The email is proved with a code; the number is a contact number, so no code. phone-91…@ybex.io is the made-up address of a phone-only account. Pure. */
export const needsEmail = (user) => { const e = String(user?.email || "").trim(); return !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) || /^phone-\d{6,15}@ybex\.io$/i.test(e); };
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export function contactQuestion(role, user = {}, { askPhone = true } = {}) {
  if (needsEmail(user)) return { id: "email", kind: "email", title: "What's your email?", sub: role === "brand" ? "For invoices and deal updates." : "For payment receipts and deal updates.", placeholder: "you@example.com" };
  if (digits(user?.phone).length < 10 && askPhone) return { id: "phone", kind: "phone", title: "What's your mobile number?", sub: role === "brand" ? "Creators reach you here. It stays private." : "Brands reach you here. It stays private.", placeholder: "Mobile number" };
  return null;
}

/** The questions for this account. Things we already know are not asked. Pure. */
export function questionsFor(role, { user = {}, pre = null, brandName = "", askPhone = true } = {}) {
  const contact = contactQuestion(role, user, { askPhone: askPhone || role === "brand" });
  if (role === "brand") {
    const known = REAL_NAME(brandName) || REAL_NAME(pre?.name);
    return [
      !known && { id: "company", kind: "text", title: "What's your brand's name?", sub: "Creators will see this name.", placeholder: "Brand name", max: 80 },
      { id: "category", kind: "list", title: "What's your category or niche?", sub: "Like skincare, salon, café or clothing.", placeholder: "Type your category", options: BRAND_CATEGORIES },
      { id: "where", kind: "list", title: "Where should your creators be from?", sub: "Pick a city, or go all India.", placeholder: "Type a city", options: [{ label: ALL_INDIA, group: "" }, ...CITY_OPTIONS] },
      { id: "budget", kind: "money", title: "What's your budget for one video?", sub: "A rough number is fine.", placeholder: "Amount", chips: [2000, 5000, 10000] },
      contact,
    ].filter(Boolean);
  }
  return [
    { id: "city", kind: "list", title: "Which city are you in?", sub: "So brands near you can find you.", placeholder: "Type your city", options: CITY_OPTIONS },
    { id: "category", kind: "list", title: "What's your category or niche?", sub: "Like beauty, food or travel.", placeholder: "Type your category", options: CREATOR_CATEGORIES },
    { id: "rate", kind: "money", title: "How much do you charge for one reel?", sub: "A rough amount is fine. You can change it later.", placeholder: "Amount", chips: rateChips(pre?.followers) },
    contact,
  ].filter(Boolean);
}

/** What a creator's answers become on PATCH /creators/me. Pure. */
export function creatorPayload(a) {
  const cat = CREATOR_CATEGORIES.find((c) => c.label.toLowerCase() === String(a.category || "").trim().toLowerCase());
  const niche = cat?.group || String(a.category || "").trim();
  const city = String(a.city || "").trim();
  return { city, ...(CITY_TO_STATE[city] ? { state: CITY_TO_STATE[city] } : {}), category: niche, primary_niche: niche, rate_reel: Number(digits(a.rate)) || 0 };
}

/** What a brand's answers become on POST /auth/onboard (same fields as the brand onboarding screen). Pure. */
export function brandPayload(a, { user = {}, pre = null, brandName = "" } = {}) {
  const typed = String(a.category || "").trim();
  const cat = BRAND_CATEGORIES.find((c) => c.label.toLowerCase() === typed.toLowerCase());
  const phone = (digits(a.phone) || digits(user?.phone)).slice(-10);
  const name = String(a.company || REAL_NAME(brandName) || REAL_NAME(pre?.name) || "").trim();
  const budget = Number(digits(a.budget)) || 0;
  return {
    company_name: name, is_agency: cat?.type === "agency", business_type: cat?.type || "shop",
    industry: cat ? INDUSTRY[cat.group] || cat.group : typed.slice(0, 60),
    description: "", gender_focus: "All genders",
    instagram_handle: pre?.username || "", instagram_connected: Boolean(pre?.username && pre?.name), instagram_followers: Number(pre?.followers) || 0,
    ...(pre?.username && !pre?.name ? { instagram_tried: pre.username } : {}),
    ...(pre?.bio ? { instagram_bio: String(pre.bio).slice(0, 600) } : {}),
    social_platform: "instagram", social_handle: pre?.username || "",
    logo_url: /^(https?:\/\/|\/)/.test(String(pre?.photo_url || "")) ? pre.photo_url : "",
    budget_range: budget ? `₹${budget.toLocaleString("en-IN")} per video` : "", preferred_niches: (cat?.niches || []).join(", "),
    representative_name: REAL_NAME(user?.name) && REAL_NAME(user?.name) !== name ? user.name : "", representative_designation: "", representative_mobile: phone ? `+91 ${phone}` : "",
    onboarded_at: new Date().toISOString(), onboarding_completed: true,
  };
}
export const brandNiches = (category) => BRAND_CATEGORIES.find((c) => c.label.toLowerCase() === String(category || "").trim().toLowerCase())?.niches || [];

/** The admin's home-screen creators for Eva's row: with a photo only; this brand's niche first, then real names before "@handle"
 *  names, then the bigger reach. Pure. */
export function rankPicks(picks, fits = new Set()) {
  const score = (p) => (fits.has(String(p.id)) ? 2 : 0) + (/^@/.test(String(p.name || "")) ? 0 : 1);
  return (Array.isArray(picks) ? picks : []).filter((p) => p?.id && p.name && p.picture)
    .sort((a, b) => score(b) - score(a) || (Number(b.avg_reach) || 0) - (Number(a.avg_reach) || 0));
}

/** The lines that take turns under Eva's offer to a new brand. Only what the server counted; small numbers stay out. Pure. */
export function trustLines(d) {
  const lakh = Math.floor((Number(d?.total) || 0) / 100000), live = Number(d?.live_campaigns) || 0, ugc = Number(d?.ugc_week) || 0;
  return [
    "You pay only when you like the work.",
    lakh >= 1 && `Campaigns worth over ₹${lakh} lakh on Ybex so far.`,
    ugc >= 10 && `Creators delivered ${ugc} UGC videos in the last 7 days.`,
    live >= 5 && `${live} campaigns are live on Ybex right now.`,
  ].filter(Boolean);
}
