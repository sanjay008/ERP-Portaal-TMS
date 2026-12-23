import apiConstants from '@/src/api/apiConstants';
import ApiService from '@/src/utils/Apiservice';
import {
  appendDeviceMetaToFormData,
  withDeviceMeta,
} from '@/src/utils/deviceMeta';
import {
  countRemainingDeliveryParcels,
  getRemainingParcelsFromApi,
} from '@/src/utils/pickupPlanned';
import { attachScanFreshCoordsToPayload } from '@/src/utils/scanFreshLocation';
import axios from 'axios';

export type PickupLabel = {
  id: number | string;
  title?: string;
  [key: string]: any;
};

/** order_label_mapping_pickup ids (from slider — never hardcode titles) */
export const MANCO_PICKUP_LABEL_ID = 16;
export const OPHALEN_PICKUP_LABEL_ID = 22;
export const NIET_THUIS_PICKUP_LABEL_ID = 25;
export const CLOSE_PICKUP_LABEL_ID = 64;

export type AaPickupLabelKind =
  | 'ophalen'
  | 'manco'
  | 'niet_thuis'
  | 'close'
  | 'other';

export type AaFlowType = 'scanner' | 'order_list' | 'bulk';

export function getAaPickupLabelKind(label: any): AaPickupLabelKind {
  const id = Number(label?.id);
  if (id === MANCO_PICKUP_LABEL_ID) return 'manco';
  if (id === OPHALEN_PICKUP_LABEL_ID) return 'ophalen';
  if (id === NIET_THUIS_PICKUP_LABEL_ID) return 'niet_thuis';
  if (id === CLOSE_PICKUP_LABEL_ID) return 'close';
  return 'other';
}

export function isMancoPickupLabel(label: any): boolean {
  return getAaPickupLabelKind(label) === 'manco';
}

export function isAaMissedBackorderLabel(label: any): boolean {
  const kind = getAaPickupLabelKind(label);
  return kind === 'manco' || kind === 'close';
}

export function isAaNotAtHomeLabel(label: any): boolean {
  return getAaPickupLabelKind(label) === 'niet_thuis';
}

/** Photo required before submit for this label (existing Details/Scanner rules). */
export function aaLabelRequiresPhoto(label: any): boolean {
  const kind = getAaPickupLabelKind(label);
  // Manco: scanned/list-selected ids already chosen → photo then comment.
  return (
    kind === 'ophalen' ||
    kind === 'close' ||
    kind === 'niet_thuis' ||
    kind === 'manco'
  );
}

/** Comment modal required before specialty submit. */
export function aaLabelRequiresComment(label: any): boolean {
  const kind = getAaPickupLabelKind(label);
  return kind === 'manco' || kind === 'close' || kind === 'niet_thuis';
}

/** Close / Manco → same missed_backorder item_lable rule as Details. */
export function resolveAaMissedItemLabel(orderData: any): string {
  return orderData?.tmsstatus?.status_name == 'Scheduled' ? 'Backorder' : 'Missed';
}

export type AdditionalAddressSession = {
  flowType: AaFlowType;
  orderId: string;
  itemIds: string[];
  orderData: any | null;
  /** Latest verify payload (for total_remaining_item_to_scan). */
  verifyApiData?: any | null;
  successItemIds?: string[];
  failedItemIds?: string[];
};

export function isAdditionalAddressType(
  slideType?: string | null,
  globalType?: string | null,
): boolean {
  return slideType === 'additional_address' || globalType === 'additional_address';
}

export function createAdditionalAddressSession(
  orderId: number | string,
  itemId: number | string,
  orderData: any | null = null,
  verifyApiData: any | null = null,
  flowType: AaFlowType = 'scanner',
): AdditionalAddressSession {
  return {
    flowType,
    orderId: String(orderId),
    itemIds: [String(itemId)],
    orderData,
    verifyApiData,
    successItemIds: [],
    failedItemIds: [],
  };
}

export function addItemToAdditionalAddressSession(
  session: AdditionalAddressSession | null,
  itemId: number | string,
  orderData?: any | null,
  verifyApiData?: any | null,
): AdditionalAddressSession | null {
  if (!session) return null;
  const key = String(itemId);
  const itemIds = session.itemIds.includes(key)
    ? session.itemIds
    : [...session.itemIds, key];
  return {
    ...session,
    itemIds,
    orderData: orderData ?? session.orderData,
    verifyApiData:
      verifyApiData !== undefined ? verifyApiData : session.verifyApiData,
  };
}

export function normalizePickupLabels(raw: any): PickupLabel[] {
  const list = Array.isArray(raw?.pickup)
    ? raw.pickup
    : Array.isArray(raw)
      ? raw
      : [];
  return list
    .filter((el: any) => el?.id != null)
    .map((el: any) => ({
      ...el,
      id: el.id,
      title: String(el?.title ?? el?.status_name ?? el?.name ?? ''),
    }));
}

/**
 * Remaining AA parcels AFTER the current session scans.
 * Prefer verify API `total_remaining_item_to_scan` − sessionCount.
 */
export function getAdditionalAddressRemainingAfterScan(
  orderData: any,
  apiData: any | null | undefined,
  scannedItemIds: (string | number)[],
  justScannedItemId?: string | number | null,
): number {
  const scannedSet = new Set(
    (scannedItemIds || []).map(String).filter(Boolean),
  );
  if (justScannedItemId != null) {
    scannedSet.add(String(justScannedItemId));
  }
  const scanned = [...scannedSet];
  const sessionCount = scanned.length;

  const apiRemaining = getRemainingParcelsFromApi(apiData);
  if (apiRemaining != null) {
    if (sessionCount <= 0) return Math.max(0, apiRemaining);
    return Math.max(0, apiRemaining - sessionCount);
  }

  const fromList =
    Array.isArray(apiData?.item_data_list) && apiData.item_data_list.length
      ? countRemainingDeliveryParcels(
          { items: apiData.item_data_list },
          scanned.map(Number).filter((n) => Number.isFinite(n)),
        )
      : null;
  if (fromList != null) return Math.max(0, fromList);

  const client = countRemainingDeliveryParcels(
    orderData,
    scanned.map(Number).filter((n) => Number.isFinite(n)),
  );
  return client != null ? Math.max(0, client) : 0;
}

export function isLastAdditionalAddressParcel(
  orderData: any,
  apiData: any | null | undefined,
  scannedItemIds: (string | number)[],
): boolean {
  return (
    getAdditionalAddressRemainingAfterScan(orderData, apiData, scannedItemIds) ===
    0
  );
}

/** Dev logs — never dump tokens. */
export function logAaApi(title: string, payload?: Record<string, any>) {
  try {
    console.log(`\n========== ${title} ==========`);
    if (payload != null) {
      console.log(JSON.stringify(payload, null, 2));
    }
    console.log('================================\n');
  } catch {
    console.log(title, payload);
  }
}

type StatusUpdateArgs = {
  userData: any;
  orderId: number | string;
  itemIds: Array<number | string>;
  pickupStatusId: number | string;
  type?: string;
  qrData?: any;
  scanInfo?: any;
};

/**
 * Ophalen (22) / normal AA pickup:
 * Same endpoint/stack as Scanner StatusUpdateFun (ApiService + withDeviceMeta
 * + attachScanFreshCoords), adapted for AA multi-parcel:
 * - item_id as array → ApiService encodes item_id[0], item_id[1], …
 * - multi_pickup_status = chosen label id (AA finish label; not used on single-scan pickup_dropoff)
 * - type = additional_address
 */
export async function submitAdditionalAddressPickupStatus(
  args: StatusUpdateArgs,
): Promise<any> {
  const itemIds = (args.itemIds || [])
    .map((id) => String(id).trim())
    .filter(Boolean);
  if (!itemIds.length) {
    throw new Error('No parcels selected');
  }

  const payload: Record<string, any> = {
    token: args.userData?.user?.verify_token,
    role: args.userData?.user?.role,
    relaties_id: args.userData?.relaties?.id,
    user_id: args.userData?.user?.id,
    order_id: args.orderId,
    item_id: itemIds,
    multi_pickup_status: args.pickupStatusId,
    type: args.type || 'additional_address',
  };

  // multi_pickup_status=22 (Ophalen) or 16 (Manco) + type=additional_address
  // → qr_data key NOT sent at all.
  const pickupStatusNum = Number(payload.multi_pickup_status);
  const skipQrData =
    (pickupStatusNum === OPHALEN_PICKUP_LABEL_ID ||
      pickupStatusNum === MANCO_PICKUP_LABEL_ID) &&
    payload.type === 'additional_address';
  if (args.qrData != null && !skipQrData) {
    payload.qr_data =
      typeof args.qrData === 'string' ? args.qrData : JSON.stringify(args.qrData);
  }
  if (args.scanInfo != null) {
    payload.scan_info = args.scanInfo;
  }

  await attachScanFreshCoordsToPayload(payload);
  const customData = await withDeviceMeta(payload);

  logAaApi('AA PICKUP → REQUEST', {
    Endpoint: apiConstants.status_update,
    order_id: customData.order_id,
    multi_pickup_status: customData.multi_pickup_status,
    item_id: itemIds,
    type: customData.type,
  });

  const res = await ApiService(apiConstants.status_update, { customData });

  logAaApi('AA PICKUP ← RESPONSE', { Response: res });
  return res;
}

/**
 * Niet thuis (25) — EXACT DetailsScreens.StatusUpdateFun (not-at-home path):
 * POST update-order-item-status via ApiService + withDeviceMeta
 * Fields: token, role, relaties_id, user_id, order_id, platform?, type,
 *         is_customer_not_at_home: 1
 * NO item_id (Details does not send parcel ids for this specialty).
 * Call order (Details): comment FIRST → then this API.
 */
export async function submitAdditionalAddressNotAtHome(args: {
  userData: any;
  orderId: number | string;
  type?: string;
  platform?: any;
}): Promise<any> {
  const payload: Record<string, any> = {
    token: args.userData?.user?.verify_token,
    role: args.userData?.user?.role,
    relaties_id: args.userData?.relaties?.id,
    user_id: args.userData?.user?.id,
    order_id: args.orderId,
    type: args.type || 'additional_address',
    is_customer_not_at_home: 1,
  };
  if (args.platform != null) {
    payload.platform = args.platform;
  }

  const customData = await withDeviceMeta(payload);

  logAaApi('AA NIET THUIS → REQUEST', {
    Endpoint: apiConstants.status_update,
    order_id: customData.order_id,
    type: customData.type,
    is_customer_not_at_home: 1,
    platform: customData.platform,
  });

  const res = await ApiService(apiConstants.status_update, { customData });

  logAaApi('AA NIET THUIS ← RESPONSE', { Response: res });
  return res;
}

/**
 * Close (64) / Manco (16) — EXACT DetailsScreens.BackOrderFun wire:
 * POST manage-missed-or-backorder
 * FormData + axios, Content-Type multipart/form-data
 * Fields ONLY: token, role, relaties_id, user_id, order_id, item_lable, item_id[]
 * - AA: item ids = all scanned/selected session ids (NO remaining-list filter)
 * - NO qr_data (Details Geweigerd does not send it)
 * - order_id / item_id[] as numbers when possible (same as Details item.id)
 * Call order: this API FIRST → then comment on success (Details).
 */
export async function submitAdditionalAddressMissedBackorder(args: {
  userData: any;
  orderId: number | string;
  itemIds: Array<number | string>;
  itemLabel?: string;
}): Promise<any> {
  // Prefer numeric ids like Details `selectedItems.forEach(row => row.id)`.
  const itemIds = (args.itemIds || [])
    .map((id) => {
      const n = Number(id);
      return Number.isFinite(n) && String(id).trim() !== '' ? n : null;
    })
    .filter((id): id is number => id != null && id > 0);
  // Dedupe, keep order
  const uniqueIds = [...new Set(itemIds)];
  if (!uniqueIds.length) {
    throw new Error('No parcels selected');
  }

  const orderIdNum = Number(args.orderId);
  const orderId =
    Number.isFinite(orderIdNum) && orderIdNum > 0
      ? orderIdNum
      : args.orderId;

  const itemLabel = args.itemLabel || 'Backorder';
  const endpoint = apiConstants.missed_backorder;

  // Exact DetailsScreens.BackOrderFun FormData — no extra fields.
  const formData: any = new FormData();
  formData.append('token', args.userData?.user?.verify_token);
  formData.append('role', args.userData?.user?.role);
  formData.append('relaties_id', args.userData?.relaties?.id);
  formData.append('user_id', args.userData?.user?.id);
  formData.append('order_id', orderId);
  formData.append('item_lable', itemLabel);
  uniqueIds.forEach((id) => {
    formData.append('item_id[]', id);
  });

  logAaApi(
    'AA [Close/Manco] → manage-missed-or-backorder REQUEST',
    {
      Endpoint: endpoint,
      order_id: orderId,
      item_lable: itemLabel,
      'item_id[]': uniqueIds,
      item_count: uniqueIds.length,
      note: 'Details-identical FormData (scanned ids only, no qr_data, no remaining filter)',
    },
  );

  const res: any = await axios.post(endpoint, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  const data = res?.data;

  logAaApi(
    'AA [Close/Manco] ← manage-missed-or-backorder RESPONSE',
    {
      item_ids_sent: uniqueIds,
      item_count: uniqueIds.length,
      Response: data,
    },
  );

  return data;
}

/** @deprecated */
export const submitAdditionalAddressMancoBackorder =
  submitAdditionalAddressMissedBackorder;

/**
 * Comment — EXACT DetailsScreens.AddImageOrCommentFun (text only):
 * POST store-tms-comment
 * FormData + axios + appendDeviceMetaToFormData
 * Fields: token, role, relaties_id, user_id, order_comment, order_id (+ device meta)
 * Images stay on local proof queue (same as Details).
 *
 * Niet thuis call order: comment → status_update
 * Close/Manco call order: missed_backorder → comment (Details BackOrderFun)
 */
export async function submitAdditionalAddressComment(args: {
  userData: any;
  orderId: number | string;
  comment: string;
}): Promise<any> {
  // Match Details AddImageOrCommentFun text path (no qr_data).
  const orderIdNum = Number(args.orderId);
  const orderId =
    Number.isFinite(orderIdNum) && orderIdNum > 0
      ? orderIdNum
      : args.orderId;

  const formData: any = new FormData();
  formData.append('token', args.userData?.user?.verify_token);
  formData.append('role', args.userData?.user?.role);
  formData.append('relaties_id', args.userData?.relaties?.id);
  formData.append('user_id', args.userData?.user?.id);
  formData.append('order_comment', args.comment?.trim() || '');
  formData.append('order_id', orderId);
  await appendDeviceMetaToFormData(formData);

  logAaApi('AA COMMENT → REQUEST', {
    Endpoint: apiConstants.store_tms_comment,
    order_id: orderId,
    order_comment: args.comment?.trim() || '',
  });

  const res: any = await axios.post(apiConstants.store_tms_comment, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  const data = res?.data;

  logAaApi('AA COMMENT ← RESPONSE', { Response: data });
  return data;
}
