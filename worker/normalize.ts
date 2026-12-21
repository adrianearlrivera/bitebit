import type { FoodCategory, FoodSpot, OpenStatus, QuestId } from '../shared/types';

export interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

const EARTH_RADIUS_KM = 6371;

export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.min(
    1,
    Math.max(
      0,
      Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2,
    ),
  );
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

export function sanitizeText(value: string | undefined): string {
  if (!value) return '';
  return value
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeWebsiteUrl(value: string | undefined): string | undefined {
  const cleaned = sanitizeText(value);
  if (!cleaned) return undefined;

  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(cleaned);
  const candidate = hasScheme ? cleaned : `https://${cleaned}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return undefined;
    }
    return candidate;
  } catch {
    return undefined;
  }
}

const CATEGORY_LABELS: Record<FoodCategory, string> = {
  ramen: 'Ramen & Noodles',
  pizza: 'Pizza',
  burger: 'Burgers',
  coffee: 'Coffee & Tea',
  bakery: 'Bakery & Pastries',
  taco: 'Tacos & Mexican',
  sushi: 'Sushi',
  boba: 'Bubble Tea',
  icecream: 'Ice Cream & Gelato',
  bento: 'Asian & Bento',
  bar: 'Bar & Pub',
  restaurant: 'Restaurant',
};

const RE_BOBA = /\b(bubble[\s_-]?tea|boba|milk[\s_-]?tea|tapioca|gong[\s_-]?cha|tiger[\s_-]?sugar|heytea|chatime|kung[\s_-]?fu[\s_-]?tea)\b/i;
const RE_RAMEN = /\b(ramen|noodles?|udon|soba|pho|phở|laksa|tsukemen|mazemen|tonkotsu|dan[\s_-]?dan)\b/i;
const RE_SUSHI = /\b(sushi|sashimi|omakase|nigiri|maki|poke|poké|chirashi|izakaya)\b/i;
const RE_PIZZA = /\b(pizza|pizzeria|pinsa|neapolitan)\b/i;
const RE_BURGER = /\b(burgers?|hamburgers?|smashburger|cheeseburger|sliders|five[\s_-]?guys|shake[\s_-]?shack|in-n-out)\b/i;
const RE_TACO = /\b(tacos?|taquer[ií]a|burritos?|mexican|tex[\s_-]?mex|quesadilla|enchilada|tortilla|cantina|birria)\b/i;
const RE_ICECREAM = /\b(ice[\s_-]?cream|gelato|sorbet|frozen[\s_-]?yogurt|froyo|soft[\s_-]?serve|desserts?|shaved[\s_-]?ice|bingsu|kakigori|sundae)\b/i;
const RE_BAKERY = /\b(bakery|pastry|pastries|p[aâ]tisserie|boulangerie|croissant|donuts?|doughnuts?|bagels?|cakes?|cupcakes?|cookies?|waffles?|cr[eê]pes?|churros?|macarons?|pretzels?|sourdough|bakehouse|panader[ií]a|confectionery)\b/i;
const RE_COFFEE = /\b(coffee|espresso|roastery|roasters|caf[eé]|matcha|tea[\s_-]?house|teahouse|latte|barista|cappuccino)\b/i;
const RE_BENTO = /\b(bento|donburi|katsu|teriyaki|onigiri|japanese|korean|bibimbap|dim[\s_-]?sum|dumplings?|gyoza|rice[\s_-]?bowl|thai|vietnamese|chinese|asian|curry)\b/i;
const RE_BAR = /\b(bar|pub|brewery|taproom|cocktails?|wine[\s_-]?bar|speakeasy|tavern|alehouse|biergarten|gastropub)\b/i;
const RE_SWEET = /\b(dessert|sweet|cake|donut|doughnut|gelato|ice[\s_-]?cream|chocolate|waffle|cr[eê]pe|pastry|bakery|boba|bubble[\s_-]?tea|churro|macaron|cupcake|cookie)\b/i;

export function detectCategory(tags: Record<string, string>): FoodCategory {
  const amenity = (tags.amenity ?? '').toLowerCase();
  const shop = (tags.shop ?? '').toLowerCase();
  const cuisine = (tags.cuisine ?? '').toLowerCase();
  const name = (tags.name ?? '').toLowerCase();
  const combined = `${cuisine} ${name}`;

  if (RE_BOBA.test(combined)) return 'boba';
  if (RE_RAMEN.test(combined)) return 'ramen';
  if (RE_SUSHI.test(combined)) return 'sushi';
  if (RE_PIZZA.test(combined)) return 'pizza';
  if (RE_BURGER.test(combined)) return 'burger';
  if (RE_TACO.test(combined)) return 'taco';
  if (amenity === 'ice_cream' || RE_ICECREAM.test(combined)) return 'icecream';
  if (shop === 'bakery' || shop === 'pastry' || shop === 'confectionery' || RE_BAKERY.test(combined)) {
    return 'bakery';
  }
  if (amenity === 'cafe' || shop === 'coffee' || shop === 'tea' || RE_COFFEE.test(cuisine)) {
    return 'coffee';
  }
  if (RE_BENTO.test(combined)) return 'bento';
  if (amenity === 'bar' || amenity === 'pub' || amenity === 'biergarten' || RE_BAR.test(cuisine)) {
    return 'bar';
  }
  if (RE_COFFEE.test(name)) return 'coffee';
  if (RE_BAR.test(name) && !/\b(salad|sushi|juice|raw|oyster|espresso|coffee|taco|noodle)\s+bar\b/i.test(name)) {
    return 'bar';
  }

  return 'restaurant';
}

const DAY_INDEX: Record<string, number> = {
  su: 0,
  mo: 1,
  tu: 2,
  we: 3,
  th: 4,
  fr: 5,
  sa: 6,
};

function parseTimeToMinutes(hhmm: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 29 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function parseDaysSpec(spec: string): Set<number> | null {
  const days = new Set<number>();
  const parts = spec.split(',').map((p) => p.trim().toLowerCase()).filter(Boolean);
  if (parts.length === 0) return null;

  for (const part of parts) {
    if (part === 'ph' || part === 'sh') {
      continue;
    }
    const rangeMatch = /^([a-z]{2})\s*-\s*([a-z]{2})$/.exec(part);
    if (rangeMatch) {
      const start = DAY_INDEX[rangeMatch[1]];
      const end = DAY_INDEX[rangeMatch[2]];
      if (start === undefined || end === undefined) return null;
      let d = start;
      for (let i = 0; i < 7; i++) {
        days.add(d);
        if (d === end) break;
        d = (d + 1) % 7;
      }
      continue;
    }
    const single = DAY_INDEX[part];
    if (single !== undefined) {
      days.add(single);
      continue;
    }
    return null;
  }

  return days.size > 0 ? days : null;
}

interface TimeRange {
  start: number;
  end: number;
}

function parseTimeRanges(spec: string): TimeRange[] | null {
  const trimmed = spec.trim().toLowerCase();
  if (trimmed === 'off' || trimmed === 'closed') {
    return [];
  }
  const ranges: TimeRange[] = [];
  const parts = trimmed.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return null;

  for (const part of parts) {
    const match = /^(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})$/.exec(part);
    if (!match) return null;
    const start = parseTimeToMinutes(match[1]);
    const end = parseTimeToMinutes(match[2]);
    if (start === null || end === null) return null;
    ranges.push({ start, end });
  }

  return ranges;
}

/**
 * Best-effort parser for common OSM opening_hours strings.
 * Uses longitude to estimate local solar timezone offset since Workers run in UTC.
 */
export function parseOpenStatus(
  openingHours: string | undefined,
  lon: number,
  now: Date = new Date(),
): OpenStatus {
  if (!openingHours) return 'unknown';
  const raw = openingHours.trim();
  if (!raw) return 'unknown';

  const lower = raw.toLowerCase();
  if (lower === '24/7' || lower === 'mo-su 00:00-24:00') return 'open';
  if (lower === 'closed' || lower === 'off') return 'closed';

  // Estimate local time from longitude (15 degrees per hour)
  const offsetHours = Math.max(-12, Math.min(14, Math.round(lon / 15)));
  const localMs = now.getTime() + offsetHours * 60 * 60 * 1000;
  const localDate = new Date(localMs);
  const today = localDate.getUTCDay();
  const yesterday = (today + 6) % 7;
  const nowMinutes = localDate.getUTCHours() * 60 + localDate.getUTCMinutes();

  const rules = raw.split(';').map((r) => r.trim()).filter(Boolean);
  let matchedAnyRule = false;
  let status: OpenStatus = 'unknown';

  for (const rule of rules) {
    // Strip trailing comments in quotes if any
    const cleaned = rule.replace(/"[^"]*"/g, '').trim();
    if (!cleaned) continue;

    // Pattern 1: Pure time range(s) with no day prefix (applies to all days)
    if (/^\d{1,2}:\d{2}/.test(cleaned)) {
      const ranges = parseTimeRanges(cleaned);
      if (!ranges) continue;
      matchedAnyRule = true;
      const isOpen = ranges.some(({ start, end }) => {
        if (end >= start) {
          return nowMinutes >= start && nowMinutes < end;
        }
        // Overnight span (e.g. 18:00-02:00)
        return nowMinutes >= start || nowMinutes < end;
      });
      status = isOpen ? 'open' : 'closed';
      continue;
    }

    // Pattern 2: Day spec followed by time range(s) or 'off'/'closed'
    const ruleMatch = /^([a-z,\-\s]+?)\s+(\d{1,2}:\d{2}.*|off|closed)$/i.exec(cleaned);
    if (!ruleMatch) continue;

    const days = parseDaysSpec(ruleMatch[1]);
    const ranges = parseTimeRanges(ruleMatch[2]);
    if (!days || ranges === null) continue;

    if (days.has(today)) {
      matchedAnyRule = true;
      if (ranges.length === 0) {
        status = 'closed';
      } else {
        const isOpenToday = ranges.some(({ start, end }) => {
          if (end >= start) {
            return nowMinutes >= start && nowMinutes < end;
          }
          return nowMinutes >= start;
        });
        status = isOpenToday ? 'open' : 'closed';
      }
    }

    // Check spillover from yesterday's overnight shift
    if (days.has(yesterday) && ranges.length > 0) {
      const openFromYesterday = ranges.some(({ start, end }) => {
        if (end < start) {
          return nowMinutes < end;
        }
        if (end > 24 * 60) {
          return nowMinutes < end - 24 * 60;
        }
        return false;
      });
      if (openFromYesterday) {
        matchedAnyRule = true;
        status = 'open';
      }
    }
  }

  return matchedAnyRule ? status : 'unknown';
}

function isOpenLate(openingHours: string | undefined): boolean {
  if (!openingHours) return false;
  const lower = openingHours.toLowerCase();
  if (lower.includes('24/7')) return true;

  // Look for closing times in HH:MM-HH:MM patterns
  const regex = /(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(openingHours)) !== null) {
    const startH = Number(match[1]);
    const endH = Number(match[3]);
    const endM = Number(match[4]);
    // Open past 22:00, or overnight (closing 00:00..05:00 when opening >= 12:00)
    if (endH >= 22 && (endH > 22 || endM > 0)) return true;
    if (endH < startH && endH <= 5) return true;
  }
  return false;
}

export function assignQuests(
  category: FoodCategory,
  tags: Record<string, string>,
): QuestId[] {
  const quests = new Set<QuestId>();
  const amenity = (tags.amenity ?? '').toLowerCase();
  const shop = (tags.shop ?? '').toLowerCase();
  const combined = `${tags.cuisine ?? ''} ${tags.name ?? ''}`;

  if (
    category === 'coffee' ||
    category === 'bakery' ||
    category === 'ramen' ||
    category === 'bar' ||
    amenity === 'cafe' ||
    amenity === 'pub' ||
    tags.outdoor_seating === 'yes' ||
    tags.fireplace === 'yes'
  ) {
    quests.add('cozy');
  }

  if (
    amenity === 'fast_food' ||
    amenity === 'food_court' ||
    category === 'burger' ||
    category === 'taco' ||
    category === 'pizza' ||
    category === 'bento' ||
    category === 'boba' ||
    tags.takeaway === 'yes' ||
    tags.takeaway === 'only'
  ) {
    quests.add('quick');
  }

  if (
    category === 'bakery' ||
    category === 'icecream' ||
    category === 'boba' ||
    shop === 'confectionery' ||
    shop === 'pastry' ||
    RE_SWEET.test(combined)
  ) {
    quests.add('sweet');
  }

  if (
    category === 'bar' ||
    amenity === 'bar' ||
    amenity === 'pub' ||
    isOpenLate(tags.opening_hours)
  ) {
    quests.add('late');
  }

  return Array.from(quests);
}

function titleCase(str: string): string {
  return sanitizeText(str)
    .replace(/[_-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : ''))
    .join(' ');
}

function buildCuisineLabel(tags: Record<string, string>, category: FoodCategory): string {
  const rawCuisine = tags.cuisine?.trim();
  if (!rawCuisine) {
    return CATEGORY_LABELS[category];
  }
  const parts = rawCuisine
    .split(/[;,]/)
    .map((s) => titleCase(s))
    .filter((s) => s.length > 0 && s.toLowerCase() !== 'regional');

  const unique: string[] = [];
  for (const part of parts) {
    if (!unique.some((u) => u.toLowerCase() === part.toLowerCase())) {
      unique.push(part);
    }
    if (unique.length >= 2) break;
  }

  return unique.length > 0 ? unique.join(' · ') : CATEGORY_LABELS[category];
}

function buildAddress(tags: Record<string, string>): string {
  const fullAddr = sanitizeText(tags['addr:full']);
  if (fullAddr) {
    return fullAddr;
  }

  const streetPart = [tags['addr:housenumber'], tags['addr:street']]
    .map((v) => sanitizeText(v))
    .filter(Boolean)
    .join(' ');

  const areaPart = sanitizeText(
    tags['addr:suburb'] ??
      tags['addr:neighbourhood'] ??
      tags['addr:quarter'] ??
      tags['addr:place'],
  );

  const cityPart = sanitizeText(
    tags['addr:city'] ?? tags['addr:town'] ?? tags['addr:village'],
  );

  const segments: string[] = [];
  for (const seg of [streetPart, areaPart, cityPart]) {
    if (seg && !segments.some((s) => s.toLowerCase() === seg.toLowerCase())) {
      segments.push(seg);
    }
  }

  return segments.join(', ');
}

function buildTags(tags: Record<string, string>): string[] {
  const result: string[] = [];
  const add = (label: string) => {
    if (result.length >= 4) return;
    if (!result.some((t) => t.toLowerCase() === label.toLowerCase())) {
      result.push(label);
    }
  };

  if (tags['diet:vegan'] === 'only') {
    add('100% Vegan');
  } else if (tags['diet:vegan'] === 'yes') {
    add('Vegan');
  }

  if (tags['diet:vegetarian'] === 'only') {
    add('Vegetarian');
  } else if (tags['diet:vegetarian'] === 'yes') {
    add('Vegetarian');
  }

  if (tags['diet:halal'] === 'yes' || tags['diet:halal'] === 'only') {
    add('Halal');
  }

  if (tags['diet:gluten_free'] === 'yes' || tags['diet:gluten_free'] === 'only') {
    add('Gluten-Free');
  }

  if (tags.outdoor_seating === 'yes') {
    add('Outdoor Seating');
  }

  if (tags.takeaway === 'yes' || tags.takeaway === 'only') {
    add('Takeaway');
  }

  if (tags.internet_access === 'wlan' || tags.internet_access === 'yes' || tags.wifi === 'yes') {
    add('Wi-Fi');
  }

  if (tags.delivery === 'yes') {
    add('Delivery');
  }

  if (tags.cuisine && result.length < 4) {
    const cuisines = tags.cuisine
      .split(/[;,]/)
      .map((s) => titleCase(s))
      .filter((s) => s.length > 0 && s.length <= 22);
    for (const c of cuisines) {
      add(c);
    }
  }

  return result;
}

function spotRichnessScore(spot: FoodSpot): number {
  let score = 0;
  if (spot.address) score += 2;
  if (spot.openingHours) score += 2;
  if (spot.website) score += 1;
  if (spot.phone) score += 1;
  score += spot.tags.length;
  return score;
}

export function normalizeElements(
  elements: OverpassElement[],
  centerLat: number,
  centerLon: number,
  now: Date = new Date(),
): FoodSpot[] {
  const deduped = new Map<string, { spot: FoodSpot; rawDist: number }>();

  for (const el of elements) {
    const tags = el.tags;
    if (!tags) continue;

    const name = sanitizeText(tags.name);
    if (!name) continue;

    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (
      typeof lat !== 'number' ||
      typeof lon !== 'number' ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      lat < -90 ||
      lat > 90 ||
      lon < -180 ||
      lon > 180
    ) {
      continue;
    }

    const rawDist = distanceKm(centerLat, centerLon, lat, lon);
    const category = detectCategory(tags);
    const amenity = sanitizeText(tags.amenity ?? tags.shop) || 'restaurant';
    const openingHours = sanitizeText(tags.opening_hours) || undefined;
    const phone = sanitizeText(tags.phone ?? tags['contact:phone']) || undefined;
    const website = sanitizeWebsiteUrl(tags.website ?? tags['contact:website']);

    const spot: FoodSpot = {
      id: `${el.type}-${el.id}`,
      name,
      category,
      amenity,
      cuisineLabel: buildCuisineLabel(tags, category),
      address: buildAddress(tags),
      lat,
      lon,
      distanceKm: Math.round(rawDist * 100) / 100,
      openStatus: parseOpenStatus(openingHours, lon, now),
      ...(openingHours ? { openingHours } : {}),
      ...(phone ? { phone } : {}),
      ...(website ? { website } : {}),
      tags: buildTags(tags),
      quests: assignQuests(category, tags),
      googleMapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name} ${lat},${lon}`)}`,
      appleMapsUrl: `https://maps.apple.com/?q=${encodeURIComponent(name)}&ll=${lat},${lon}`,
    };

    const dedupeKey = `${name.toLowerCase().replace(/\s+/g, ' ')}:${lat.toFixed(4)}:${lon.toFixed(4)}`;
    const existing = deduped.get(dedupeKey);
    if (!existing || spotRichnessScore(spot) > spotRichnessScore(existing.spot)) {
      deduped.set(dedupeKey, { spot, rawDist });
    }
  }

  return Array.from(deduped.values())
    .sort((a, b) => a.rawDist - b.rawDist)
    .map((entry) => entry.spot);
}
