import { resolveScanLocationAccess } from '@/src/hooks/useUserGPS';
import { setChauffeurLocation } from '@/src/utils/chauffeurLocationCache';
import { reverseGeocodeGoogle } from '@/src/utils/googlePlaces';
import { resolveCurrentDeliveryLocation } from '@/src/utils/scanFreshLocation';
import * as Location from 'expo-location';

export type CurrentLocationResult = {
  ok: boolean;
  /**
   * Readable address (building / street / area / city) when found.
   * Empty when only coordinates are known — coordinates are still returned.
   */
  text?: string;
  latitude?: number;
  longitude?: number;
  /** Why it failed when !ok. */
  reason?: 'denied' | 'blocked' | 'services_disabled' | 'unavailable';
};

/** Hard caps so nothing hangs (Android w/o fused provider, iOS requestLocation). */
const GPS_TIMEOUT_MS = 9000;
const EXPO_GEOCODE_TIMEOUT_MS = 3500;
const GOOGLE_GEOCODE_TIMEOUT_MS = 5000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    promise
      .then((value) => resolve(value))
      .catch(() => resolve(null))
      .finally(() => clearTimeout(timer));
  });
}

function isValidCoord(lat: unknown, lng: unknown): boolean {
  const la = Number(lat);
  const ln = Number(lng);
  return Number.isFinite(la) && Number.isFinite(ln) && (la !== 0 || ln !== 0);
}

/** Device geocoder: "Name, Street 12, Area, City" (no postcode-only output). */
function formatExpoAddress(
  address: Location.LocationGeocodedAddress | undefined,
): string {
  if (!address) return '';
  const street = address.street?.trim() ?? '';
  const streetLine = street
    ? [street, address.streetNumber?.trim()].filter(Boolean).join(' ')
    : '';
  const name = address.name?.trim() ?? '';
  // `name` is often just the street/number again — only keep a real place name.
  const placeName =
    name && !streetLine.toLowerCase().includes(name.toLowerCase()) ? name : '';
  const parts = [
    placeName,
    streetLine,
    address.district?.trim(),
    (address.city || address.subregion)?.trim(),
  ].filter(Boolean) as string[];
  const seen = new Set<string>();
  const unique = parts.filter((part) => {
    const key = part.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return unique.join(', ') || address.formattedAddress?.trim() || '';
}

/** Coordinates: shared driver-location resolver, expo-location as a fallback. */
async function resolveCoordinates(): Promise<{
  latitude: number;
  longitude: number;
} | null> {
  const shared = await withTimeout(
    resolveCurrentDeliveryLocation(),
    GPS_TIMEOUT_MS,
  );
  if (shared && isValidCoord(shared.latitude, shared.longitude)) {
    return {
      latitude: Number(shared.latitude),
      longitude: Number(shared.longitude),
    };
  }

  let position: Location.LocationObject | null = null;
  try {
    position = await Location.getLastKnownPositionAsync({
      maxAge: 60 * 1000,
      requiredAccuracy: 150,
    });
  } catch {
    position = null;
  }
  if (!position) {
    position = await withTimeout(
      Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      }),
      GPS_TIMEOUT_MS,
    );
  }
  if (
    position &&
    isValidCoord(position.coords?.latitude, position.coords?.longitude)
  ) {
    // Keep the driver-location cache current for later API calls.
    setChauffeurLocation(
      position.coords.latitude,
      position.coords.longitude,
      true,
    );
    return {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
    };
  }
  return null;
}

/**
 * Current position + readable address for the delivery comment popup.
 * - Coordinates always come back when GPS works, even if no address is found.
 * - Address: Google (building / society / street / area / city) first, then the
 *   device geocoder.
 * - Updates the driver-location cache (and resets the native timer for drivers).
 * Works on Android + iOS, asks permission when needed, never hangs or throws.
 */
export async function fetchCurrentLocationText(
  googleKey?: string,
): Promise<CurrentLocationResult> {
  try {
    const access = await resolveScanLocationAccess();
    if (access !== 'granted') {
      return { ok: false, reason: access };
    }

    const coords = await resolveCoordinates();
    if (!coords) {
      return { ok: false, reason: 'unavailable' };
    }

    let text = '';
    if (googleKey) {
      text =
        (await withTimeout(
          reverseGeocodeGoogle(coords, googleKey),
          GOOGLE_GEOCODE_TIMEOUT_MS,
        )) ?? '';
    }
    if (!text) {
      const addresses = await withTimeout(
        Location.reverseGeocodeAsync(coords),
        EXPO_GEOCODE_TIMEOUT_MS,
      );
      text = formatExpoAddress(addresses?.[0]);
    }

    return { ok: true, text, ...coords };
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
}
