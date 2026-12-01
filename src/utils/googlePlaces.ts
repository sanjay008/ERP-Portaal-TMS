/**
 * Google Places / Geocoding helpers for the delivery "location" field.
 * - reverseGeocodeGoogle: readable address with building / society name.
 * - autocompletePlaces + getPlaceDetails: suggestions while typing (+ lat/lng).
 *
 * Uses the company Google key (`project_google_maps_api_key`). Places API (New)
 * is tried first; the legacy Places endpoints are the fallback. Every helper
 * has a timeout and never throws (returns '' / [] / null on failure).
 */

export type LatLng = { latitude: number; longitude: number };

export type PlaceSuggestion = {
  placeId: string;
  main: string;
  secondary: string;
  description: string;
};

export type PlaceDetails = {
  latitude: number;
  longitude: number;
  address: string;
};

const LANGUAGE = 'nl';
const REQUEST_TIMEOUT_MS = 4000;

async function requestJson(
  url: string,
  init: RequestInit | undefined,
  timeoutMs: number = REQUEST_TIMEOUT_MS,
): Promise<any | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function createPlacesSessionToken(): string {
  let token = '';
  for (let i = 0; i < 32; i += 1) {
    token += Math.floor(Math.random() * 16).toString(16);
  }
  return token;
}

function pickComponent(components: any[], ...types: string[]): string {
  for (const type of types) {
    const found = components.find((c: any) => c?.types?.includes(type));
    const value = String(found?.long_name ?? '').trim();
    if (value) return value;
  }
  return '';
}

function joinUnique(parts: string[]): string {
  const seen = new Set<string>();
  const out: string[] = [];
  parts.forEach((part) => {
    const text = String(part ?? '').trim();
    if (!text) return;
    const key = text.toLowerCase();
    if ([...seen].some((s) => s === key || s.includes(key) || key.includes(s))) {
      return;
    }
    seen.add(key);
    out.push(text);
  });
  return out.join(', ');
}

const GENERIC_PLACE_TYPES = new Set([
  'route',
  'street_address',
  'locality',
  'political',
  'postal_code',
  'sublocality',
  'neighborhood',
  'country',
  'administrative_area_level_1',
  'administrative_area_level_2',
  'street_number',
  'premise',
  'subpremise',
]);

async function geocodeStreetLine(
  coords: LatLng,
  key: string,
): Promise<{ street: string; area: string; city: string } | null> {
  const json = await requestJson(
    `https://maps.googleapis.com/maps/api/geocode/json?latlng=${coords.latitude},${coords.longitude}&language=${LANGUAGE}&key=${encodeURIComponent(key)}`,
    undefined,
  );
  if (!json || json.status !== 'OK' || !Array.isArray(json.results)) return null;

  const result =
    json.results.find((r: any) =>
      r?.types?.some((t: string) =>
        ['street_address', 'premise', 'subpremise'].includes(t),
      ),
    ) ??
    json.results.find((r: any) => r?.types?.includes('route')) ??
    json.results[0];
  const components: any[] = result?.address_components ?? [];
  const route = pickComponent(components, 'route');
  const number = pickComponent(components, 'street_number');
  return {
    street: [route, number].filter(Boolean).join(' '),
    area: pickComponent(
      components,
      'sublocality_level_1',
      'sublocality',
      'neighborhood',
    ),
    city: pickComponent(components, 'locality', 'postal_town'),
  };
}

/** Nearest named place (building / society / shop) within a few metres. */
async function nearestPlaceName(
  coords: LatLng,
  key: string,
): Promise<string> {
  const json = await requestJson(
    'https://places.googleapis.com/v1/places:searchNearby',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask': 'places.displayName,places.types',
      },
      body: JSON.stringify({
        maxResultCount: 5,
        rankPreference: 'DISTANCE',
        languageCode: LANGUAGE,
        locationRestriction: {
          circle: {
            center: { latitude: coords.latitude, longitude: coords.longitude },
            radius: 40,
          },
        },
      }),
    },
  );
  const places: any[] = Array.isArray(json?.places) ? json.places : [];
  const named = places.find(
    (p) =>
      String(p?.displayName?.text ?? '').trim() &&
      !(p?.types ?? []).every((type: string) => GENERIC_PLACE_TYPES.has(type)),
  );
  return String(named?.displayName?.text ?? '').trim();
}

/**
 * "Building / Society, Street 12, Area, City" for a coordinate.
 * Returns '' when Google has nothing (caller falls back).
 */
export async function reverseGeocodeGoogle(
  coords: LatLng,
  key: string,
): Promise<string> {
  if (!key) return '';
  try {
    const [line, poi] = await Promise.all([
      geocodeStreetLine(coords, key),
      nearestPlaceName(coords, key),
    ]);
    return joinUnique([
      poi,
      line?.street ?? '',
      line?.area ?? '',
      line?.city ?? '',
    ]);
  } catch {
    return '';
  }
}

export async function autocompletePlaces(
  input: string,
  key: string,
  sessionToken: string,
  bias?: LatLng | null,
): Promise<PlaceSuggestion[]> {
  const query = input.trim();
  if (!key || query.length < 3) return [];

  const body: any = {
    input: query,
    sessionToken,
    languageCode: LANGUAGE,
  };
  if (bias) {
    body.locationBias = {
      circle: {
        center: { latitude: bias.latitude, longitude: bias.longitude },
        radius: 20000,
      },
    };
  }

  const json = await requestJson(
    'https://places.googleapis.com/v1/places:autocomplete',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': key,
      },
      body: JSON.stringify(body),
    },
  );

  if (json && Array.isArray(json.suggestions)) {
    return json.suggestions
      .map((s: any) => s?.placePrediction)
      .filter((p: any) => p?.placeId)
      .slice(0, 5)
      .map((p: any) => ({
        placeId: String(p.placeId),
        main: String(p?.structuredFormat?.mainText?.text ?? p?.text?.text ?? ''),
        secondary: String(p?.structuredFormat?.secondaryText?.text ?? ''),
        description: String(p?.text?.text ?? ''),
      }));
  }

  // Fallback: legacy Places Autocomplete.
  const location = bias ? `&location=${bias.latitude},${bias.longitude}&radius=20000` : '';
  const legacy = await requestJson(
    `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(query)}&language=${LANGUAGE}&sessiontoken=${sessionToken}${location}&key=${encodeURIComponent(key)}`,
    undefined,
  );
  if (!legacy || !Array.isArray(legacy.predictions)) return [];
  return legacy.predictions.slice(0, 5).map((p: any) => ({
    placeId: String(p.place_id),
    main: String(p?.structured_formatting?.main_text ?? p?.description ?? ''),
    secondary: String(p?.structured_formatting?.secondary_text ?? ''),
    description: String(p?.description ?? ''),
  }));
}

export async function getPlaceDetails(
  placeId: string,
  key: string,
  sessionToken: string,
): Promise<PlaceDetails | null> {
  if (!key || !placeId) return null;

  const json = await requestJson(
    `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?languageCode=${LANGUAGE}&sessionToken=${sessionToken}`,
    {
      headers: {
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask': 'location,formattedAddress',
      },
    },
  );
  const lat = Number(json?.location?.latitude);
  const lng = Number(json?.location?.longitude);
  if (json && Number.isFinite(lat) && Number.isFinite(lng)) {
    return {
      latitude: lat,
      longitude: lng,
      address: String(json?.formattedAddress ?? ''),
    };
  }

  const legacy = await requestJson(
    `https://maps.googleapis.com/maps/api/place/details/json?place_id=${encodeURIComponent(placeId)}&fields=geometry,formatted_address&language=${LANGUAGE}&sessiontoken=${sessionToken}&key=${encodeURIComponent(key)}`,
    undefined,
  );
  const lLat = Number(legacy?.result?.geometry?.location?.lat);
  const lLng = Number(legacy?.result?.geometry?.location?.lng);
  if (Number.isFinite(lLat) && Number.isFinite(lLng)) {
    return {
      latitude: lLat,
      longitude: lLng,
      address: String(legacy?.result?.formatted_address ?? ''),
    };
  }
  return null;
}
