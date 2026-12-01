import {
  getOrderStatusId,
  isDeliveryOrder,
  isPickupOrder,
} from '@/src/utils/orderStatus';
import { isPickupPlannedOrder } from '@/src/utils/pickupPlanned';

const toFlag = (value: unknown): boolean | null => {
  if (value == null || value === '') return null;
  const n = Number(value);
  if (n === 1 || value === true) return true;
  if (n === 0 || value === false) return false;
  return null;
};

/** Pickup comment always shows damage; delivery only when label requires it. */
function isPickupDamageOrder(order: any): boolean {
  return isPickupPlannedOrder(order) || isPickupOrder(order);
}

export function shouldShowDamageInCommentModal(
  deliveryLabel: any,
  order: any,
): boolean {
  // Pickup: damage options on comment — no delivery label needed.
  if (isPickupDamageOrder(order)) {
    return true;
  }

  if (isDeliveryOrder(order)) {
    return deliveryLabel?.damaged_required == 1;
  }
  return false;
}

/**
 * status_update: send is_damage on pickup always (comment path).
 * Delivery: only when label has damaged_required.
 */
export function shouldSendDamageForDeliveryLabel(
  deliveryLabel: any,
  order?: any,
): boolean {
  if (order != null && isPickupDamageOrder(order)) {
    return true;
  }
  if (order != null && isDeliveryOrder(order)) {
    return deliveryLabel?.damaged_required == 1;
  }
  // No order context (or non-delivery): only send if label explicitly requires damage.
  if (deliveryLabel != null) {
    return deliveryLabel?.damaged_required == 1;
  }
  return false;
}

/** Successful handover label from the delivery list (green Bezorgd). */
export function isBezorgdDeliveryLabel(deliveryLabel: any): boolean {
  const raw =
    deliveryLabel?.title ?? deliveryLabel?.name ?? deliveryLabel?.status_name ?? '';
  return String(raw).trim().toLowerCase() === 'bezorgd';
}

/** Delivery label must explicitly require a customer signature. */
export function doesLabelRequireSignature(deliveryLabel: any): boolean {
  return Number(deliveryLabel?.signature_required) === 1;
}

/** When signature is required, rejected flag picks rejected vs delivery type. */
export function doesLabelRequireRejectedSignature(deliveryLabel: any): boolean {
  return Number(deliveryLabel?.signature_rejected) === 1;
}

/**
 * API `is_delivery` for store_customer_signature.
 * Only call when signature_required === 1:
 * - signature_rejected === 1 → 0 (rejected signature)
 * - otherwise → 1 (delivery signature)
 */
export function getSignatureIsDelivery(deliveryLabel: any): 0 | 1 {
  return doesLabelRequireRejectedSignature(deliveryLabel) ? 1 : 0;
}

/**
 * After status_update: show signature when label requires it.
 * Status 5 = delivered completion. Rejected-signature labels often get a
 * non-5 terminal status from backend, so those still open signature.
 */
export function isSignatureAllowedAfterStatusUpdate(
  statusUpdateResponse: any,
  deliveryLabel: any,
): boolean {
  if (!doesLabelRequireSignature(deliveryLabel)) return false;
  if (doesLabelRequireRejectedSignature(deliveryLabel)) return true;
  const status =
    statusUpdateResponse?.tms_current_status ??
    statusUpdateResponse?.data?.tms_current_status ??
    statusUpdateResponse;
  return Number(status) === 5;
}

export function isSignatureRequiredAfterStatusUpdate(
  statusUpdateResponse: any,
  deliveryLabel: any,
): boolean {
  return isSignatureAllowedAfterStatusUpdate(
    statusUpdateResponse,
    deliveryLabel,
  );
}


export function isDescriptionOptional(
  deliveryLabel: any,
  damageData: any,
  order?: any,
): boolean {
  // Labels with a dedicated required field (house number / location):
  // that field carries the info, so the free Description is optional.
  if (
    doesLabelRequireLocation(deliveryLabel) ||
    doesLabelRequireHouseNumber(deliveryLabel)
  ) {
    return true;
  }
  const statusId = Number(
    order?.tmsstatus?.id ?? order?.status ?? order?.items?.[0]?.tmsstatus?.id,
  );
  return (
    statusId === 4 &&
    Number(deliveryLabel?.id) === 21 &&
    Number(damageData?.id) === 34
  );
}

export function shouldSkipCommentAfterCamera(
  deliveryLabel: any,
  damageData: any,
): boolean {
  return Number(deliveryLabel?.id) === 21 && Number(damageData?.id) === 28;
}

export function isUndamagedDamageOption(damageData: any): boolean {
  if (toFlag(damageData?.is_undamaged) === true) return true;
  if (toFlag(damageData?.is_undamaged) === false) return false;
  return Number(damageData?.id) === 34;
}

export function getOrderStatusIdForComment(order: any): number {
  return getOrderStatusId(order);
}

/**
 * Extra field per delivery label (comment popup):
 * - "Afgeleverd anders"        -> location (+ current-location button)
 * - "Afgeleverd bij de buren"  -> house number
 * A label matches by `type` (survives title changes), then by id
 * (55 = "Afgeleverd Anders", 32 = "Afgeleverd bij de buren", both from the
 * app logs), then by title keyword as a last resort.
 * TODO: confirm the backend `type` values.
 */
export const LOCATION_LABEL_TYPES: string[] = ['delivered_elsewhere'];
export const LOCATION_LABEL_IDS: number[] = [55];
export const LOCATION_LABEL_TITLES: string[] = ['afgeleverd anders'];

export const HOUSE_NUMBER_LABEL_TYPES: string[] = [
  'delivered_neighbour',
  'delivered_neighbours',
  'delivered_neighbor',
];
export const HOUSE_NUMBER_LABEL_IDS: number[] = [32];
export const HOUSE_NUMBER_LABEL_TITLES: string[] = ['bij de buren'];

/** Dutch texts: shown above the fields and saved inside the order comment. */
export const LOCATION_QUESTION_TEXT = 'Waar heeft u de fiets geplaatst';
export const HOUSE_NUMBER_QUESTION_TEXT = 'Huisnummer';

function labelMatches(
  label: any,
  types: string[],
  ids: number[],
  titles: string[],
): boolean {
  if (label == null) return false;
  const type = String(label?.type ?? '').trim().toLowerCase();
  if (type !== '' && types.includes(type)) return true;
  const id = Number(label?.id);
  if (Number.isFinite(id) && ids.includes(id)) return true;
  const title = String(label?.title ?? label?.name ?? '').trim().toLowerCase();
  return title !== '' && titles.some((keyword) => title.includes(keyword));
}

export function doesLabelRequireLocation(label: any): boolean {
  return labelMatches(
    label,
    LOCATION_LABEL_TYPES,
    LOCATION_LABEL_IDS,
    LOCATION_LABEL_TITLES,
  );
}

export function doesLabelRequireHouseNumber(label: any): boolean {
  return labelMatches(
    label,
    HOUSE_NUMBER_LABEL_TYPES,
    HOUSE_NUMBER_LABEL_IDS,
    HOUSE_NUMBER_LABEL_TITLES,
  );
}

/**
 * ONE order comment: "<question>: <location>", "Huisnummer: <nr>", then the
 * Description. Empty parts are skipped, so it equals the plain Description
 * when no extra field applies.
 */
export function buildDeliveryExtraComment({
  location = '',
  houseNumber = '',
  description = '',
}: {
  location?: string;
  houseNumber?: string;
  description?: string;
}): string {
  const lines: string[] = [];
  if (location.trim()) {
    lines.push(`${LOCATION_QUESTION_TEXT}: ${location.trim()}`);
  }
  if (houseNumber.trim()) {
    lines.push(`${HOUSE_NUMBER_QUESTION_TEXT}: ${houseNumber.trim()}`);
  }
  if (description.trim()) lines.push(description.trim());
  return lines.join('\n');
}
