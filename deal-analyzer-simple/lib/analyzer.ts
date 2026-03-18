export const fmt$ = (n: number | null | undefined) =>
  n != null && !isNaN(n) ? "$" + Math.round(n).toLocaleString() : "—";

export const fmtN = (n: number | null | undefined) =>
  n != null ? Math.round(n).toLocaleString() : "—";

export const parseNum = (v: string | number) => {
  const n = parseFloat(String(v).replace(/[$,]/g, ""));
  return isNaN(n) ? null : n;
};

export const MARKETS = [
  { label: "National Average",          key: "national",     mult: 1.00 },
  { label: "Northeast (NY/NJ/CT/MA)",   key: "northeast",    mult: 1.35 },
  { label: "Mid-Atlantic (PA/MD/DC)",   key: "midatl",       mult: 1.20 },
  { label: "Southeast (FL/GA/SC/NC)",   key: "southeast",    mult: 0.90 },
  { label: "Midwest (OH/MI/IL/IN)",     key: "midwest",      mult: 0.88 },
  { label: "South Central (TX/OK)",     key: "southcentral", mult: 0.92 },
  { label: "Mountain West (CO/UT/AZ)",  key: "mountain",     mult: 1.05 },
  { label: "Pacific Northwest (WA/OR)", key: "pacnw",        mult: 1.30 },
  { label: "California",               key: "california",    mult: 1.50 },
  { label: "Southwest (NV/NM)",        key: "southwest",     mult: 1.00 },
  { label: "Gulf Coast (LA/MS/AL)",    key: "gulf",          mult: 0.85 },
  { label: "Appalachia (WV/KY/TN)",    key: "appalachia",    mult: 0.80 },
] as const;

export type MarketKey = (typeof MARKETS)[number]["key"];

export const REPAIR_CATALOG = {
  light: [
    { id: "paint_int",   label: "Interior Paint",         low: 1800, high: 4500,  def: 2800 },
    { id: "carpet",      label: "Carpet Replacement",     low: 2,    high: 5,     def: 3,   perSqft: true },
    { id: "clean",       label: "Deep Clean",             low: 300,  high: 800,   def: 500  },
    { id: "landscape",   label: "Landscaping / Curb",     low: 400,  high: 1200,  def: 700  },
    { id: "fixtures",    label: "Light Fixtures / Fans",  low: 500,  high: 1500,  def: 900  },
    { id: "hardware",    label: "Door Hardware / Locks",  low: 200,  high: 600,   def: 350  },
    { id: "touch_paint", label: "Touch-Up Paint (ext)",   low: 300,  high: 900,   def: 550  },
    { id: "gutters",     label: "Gutter Clean / Repair",  low: 150,  high: 500,   def: 300  },
  ],
  medium: [
    { id: "kitchen_cab", label: "Kitchen Cabinet Refresh",low: 2500,  high: 7000,  def: 4500 },
    { id: "countertop",  label: "Countertops (laminate)", low: 1200,  high: 3500,  def: 2200 },
    { id: "flooring",    label: "LVP Flooring",           low: 3,     high: 7,     def: 5,   perSqft: true },
    { id: "bath_update", label: "Bathroom Update (x2)",   low: 3000,  high: 8000,  def: 5000 },
    { id: "appliances",  label: "Appliances (set)",       low: 2000,  high: 5000,  def: 3200 },
    { id: "hvac_tune",   label: "HVAC Service / Repair",  low: 500,   high: 2500,  def: 1200 },
    { id: "windows",     label: "Windows (partial)",      low: 1500,  high: 5000,  def: 3000 },
    { id: "paint_ext",   label: "Exterior Paint",         low: 2000,  high: 6000,  def: 3500 },
    { id: "deck",        label: "Deck Repair / Stain",    low: 800,   high: 3000,  def: 1500 },
    { id: "driveway",    label: "Driveway Repair/Seal",   low: 500,   high: 2000,  def: 1000 },
  ],
  heavy: [
    { id: "roof",         label: "Roof Replacement",       low: 8000,  high: 18000, def: 12000 },
    { id: "hvac_full",    label: "HVAC Full Replace",      low: 5000,  high: 12000, def: 8000  },
    { id: "kitchen_gut",  label: "Kitchen Full Remodel",   low: 15000, high: 40000, def: 25000 },
    { id: "bath_remod",   label: "Bathrooms Full Remodel", low: 8000,  high: 20000, def: 13000 },
    { id: "foundation",   label: "Foundation Repair",      low: 5000,  high: 25000, def: 12000 },
    { id: "electric",     label: "Electrical Panel/Update",low: 3000,  high: 10000, def: 6000  },
    { id: "plumbing",     label: "Plumbing (major)",       low: 3000,  high: 12000, def: 7000  },
    { id: "flooring_all", label: "Flooring (whole house)", low: 4,     high: 9,     def: 6,   perSqft: true },
    { id: "siding",       label: "Siding / Exterior",      low: 8000,  high: 22000, def: 14000 },
    { id: "septic",       label: "Septic System",          low: 3000,  high: 15000, def: 8000  },
    { id: "windows_all",  label: "Windows (full replace)", low: 6000,  high: 18000, def: 11000 },
  ],
} as const;

export function buildItems(sqft = 1500, mult = 1.0) {
  const out: Record<string, any[]> = {};
  for (const [tier, items] of Object.entries(REPAIR_CATALOG)) {
    out[tier] = (items as any[]).map((i) => ({
      ...i,
      checked: false,
      low:   Math.round(i.low  * mult),
      high:  Math.round(i.high * mult),
      price: i.perSqft ? Math.round(i.def * mult * sqft) : Math.round(i.def * mult),
    }));
  }
  return out as { light: any[]; medium: any[]; heavy: any[] };
}

export function calcMAO(arv: number, repair: number) {
  const wMao   = Math.round(arv * 0.7 - repair);
  const assign = Math.round(wMao * 0.1);
  const wmao   = wMao - assign;
  const ac     = Math.round(arv * 0.06);
  const nf     = Math.round(arv * 0.1);
  const novMao = Math.round(arv * 0.9 - ac - nf - repair);
  return { wMao, assign, wmao, ac, nf, novMao };
}

export function calcDefaultRepairs(sqft: number, mult: number) {
  return {
    light:  Math.round(sqft * 10 * mult),
    medium: Math.round(sqft * 30 * mult),
    heavy:  Math.round(sqft * 60 * mult),
  };
}

export function deriveLowARV(prices: number[]): number | null {
  if (prices.length < 1) return null;
  const sorted = [...prices].sort((a, b) => a - b);
  const lower  = sorted.slice(0, Math.ceil(sorted.length / 2));
  return Math.round(lower.reduce((a, v) => a + v, 0) / lower.length);
}

export function priceColor(price: number, min: number, max: number) {
  if (!price || min === max) return "#888";
  const t = (price - min) / (max - min);
  return `hsl(${Math.round(t * 120)},75%,38%)`;
}
