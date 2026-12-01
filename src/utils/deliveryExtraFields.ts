import { resolveCurrentDeliveryLocation } from '@/src/utils/scanFreshLocation';

export type DeliveryCoords = { latitude: number; longitude: number } | null;

/** Backend keys sent with store_tms_comment (besides `order_comment`). */
export const DELIVERY_FORM_KEYS = {
  location: 'delivery_location',
  latitude: 'delivery_latitude',
  longitude: 'delivery_longitude',
  houseNumber: 'delivery_house_number',
} as const;

function isValid(coords: DeliveryCoords): coords is NonNullable<DeliveryCoords> {
  return (
    !!coords &&
    Number.isFinite(Number(coords.latitude)) &&
    Number.isFinite(Number(coords.longitude)) &&
    (Number(coords.latitude) !== 0 || Number(coords.longitude) !== 0)
  );
}

/**
 * Coordinates for the location label: the ones already captured, otherwise one
 * quick last attempt (bounded) so the comment still carries a GPS point.
 */
export async function ensureDeliveryCoords(
  coords: DeliveryCoords,
  timeoutMs: number = 3000,
): Promise<DeliveryCoords> {
  if (isValid(coords)) return coords;
  try {
    const fix = await Promise.race([
      resolveCurrentDeliveryLocation(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
    ]);
    if (fix && isValid({ latitude: fix.latitude, longitude: fix.longitude })) {
      return { latitude: Number(fix.latitude), longitude: Number(fix.longitude) };
    }
  } catch {
    // ignore — comment is saved without coordinates
  }
  return null;
}

/** Extra FormData fields for store_tms_comment (only what the label needs). */
export function buildDeliveryExtraFormFields(args: {
  requireLocation: boolean;
  requireHouseNumber: boolean;
  location: string;
  houseNumber: string;
  coords: DeliveryCoords;
}): Record<string, string> {
  const fields: Record<string, string> = {};
  if (args.requireLocation) {
    fields[DELIVERY_FORM_KEYS.location] = args.location.trim();
    if (isValid(args.coords)) {
      fields[DELIVERY_FORM_KEYS.latitude] = String(args.coords.latitude);
      fields[DELIVERY_FORM_KEYS.longitude] = String(args.coords.longitude);
    }
  }
  if (args.requireHouseNumber) {
    fields[DELIVERY_FORM_KEYS.houseNumber] = args.houseNumber.trim();
  }
  return fields;
}
