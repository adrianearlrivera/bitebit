export type FoodCategory =
  | 'ramen'
  | 'pizza'
  | 'burger'
  | 'coffee'
  | 'bakery'
  | 'taco'
  | 'sushi'
  | 'boba'
  | 'icecream'
  | 'bento'
  | 'bar'
  | 'restaurant';

export type SpriteName =
  | FoodCategory
  | 'gacha'
  | 'heart'
  | 'star'
  | 'compass'
  | 'sparkles';

export type QuestId = 'cozy' | 'quick' | 'sweet' | 'late';

export type OpenStatus = 'open' | 'closed' | 'unknown';

export interface FoodSpot {
  id: string;
  name: string;
  category: FoodCategory;
  amenity: string;
  cuisineLabel: string;
  address: string;
  lat: number;
  lon: number;
  distanceKm: number;
  openStatus: OpenStatus;
  openingHours?: string;
  phone?: string;
  website?: string;
  tags: string[];
  quests: QuestId[];
  googleMapsUrl: string;
  appleMapsUrl: string;
}

export interface PlacesResponse {
  spots: FoodSpot[];
  center: { lat: number; lon: number };
  radiusMeters: number;
  cachedAt: string;
  source: string;
}

export interface GeocodeResult {
  label: string;
  shortName: string;
  lat: number;
  lon: number;
  country?: string;
}

export interface GeocodeResponse {
  results: GeocodeResult[];
}

export interface ReverseGeocodeResponse {
  label: string;
  lat: number;
  lon: number;
}

export interface FoodDexEntry {
  spot: FoodSpot;
  savedAt: string;
  stamped: boolean;
  stampedAt?: string;
  note?: string;
}
