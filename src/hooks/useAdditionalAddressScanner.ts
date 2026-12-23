/**
 * additional_address (Pakket Ophalen) — scanner session + finish helpers.
 * Isolated from pickup_dropoff / delivery.
 *
 * Session source of truth = aaSessionRef (not React state sync),
 * so multi-scan never drops earlier item ids.
 */
import {
  addItemToAdditionalAddressSession,
  aaLabelRequiresComment,
  aaLabelRequiresPhoto,
  createAdditionalAddressSession,
  getAaPickupLabelKind,
  getAdditionalAddressRemainingAfterScan,
  isAdditionalAddressType,
  isLastAdditionalAddressParcel,
  MANCO_PICKUP_LABEL_ID,
  resolveAaMissedItemLabel,
  submitAdditionalAddressComment,
  submitAdditionalAddressMissedBackorder,
  submitAdditionalAddressNotAtHome,
  submitAdditionalAddressPickupStatus,
  type AdditionalAddressSession,
  type AaFlowType,
  type AaPickupLabelKind,
  type PickupLabel,
} from '@/src/utils/additionalAddressPickup';
import { useCallback, useRef, useState } from 'react';

export type AaWrongOrderChoice = 'cancel' | 'reset' | null;

export function useAdditionalAddressScanner(args: {
  slideType?: string | null;
  globalType?: string | null;
  flowType?: AaFlowType;
}) {
  const isAa = isAdditionalAddressType(args.slideType, args.globalType);
  const flowType: AaFlowType = args.flowType || 'scanner';
  const isAaBulk = isAa && flowType === 'bulk';

  const [aaSession, setAaSession] = useState<AdditionalAddressSession | null>(
    null,
  );
  /** Source of truth for multi-scan ids — do NOT overwrite from stale state. */
  const aaSessionRef = useRef<AdditionalAddressSession | null>(null);

  const [aaLabelSheetVisible, setAaLabelSheetVisible] = useState(false);
  const [aaSubmitLoading, setAaSubmitLoading] = useState(false);
  const aaPendingLabelRef = useRef<PickupLabel | null>(null);
  const aaFlowKindRef = useRef<AaPickupLabelKind | null>(null);
  /** Frozen ids at finish (label/camera) — survives any later session churn. */
  const aaSubmitItemIdsRef = useRef<string[]>([]);
  const aaSuccessIdsRef = useRef<string[]>([]);

  const publishSession = useCallback((next: AdditionalAddressSession | null) => {
    aaSessionRef.current = next;
    setAaSession(next);
  }, []);

  const clearAaSession = useCallback(() => {
    aaSessionRef.current = null;
    setAaSession(null);
    aaPendingLabelRef.current = null;
    aaFlowKindRef.current = null;
    aaSubmitItemIdsRef.current = [];
    aaSuccessIdsRef.current = [];
    setAaLabelSheetVisible(false);
    setAaSubmitLoading(false);
  }, []);

  /** Snapshot current scanned ids for Close/Manco/Ophalen submit. */
  const freezeSubmitItemIds = useCallback(() => {
    const ids = [...(aaSessionRef.current?.itemIds || [])];
    aaSubmitItemIdsRef.current = ids;
    console.log('[AA] freeze submit item ids', ids);
    return ids;
  }, []);

  const getSubmitItemIds = useCallback(() => {
    if (aaSubmitItemIdsRef.current.length > 0) {
      return [...aaSubmitItemIdsRef.current];
    }
    return [...(aaSessionRef.current?.itemIds || [])];
  }, []);

  /** Pre-verify gate. */
  const gateAaScan = useCallback(
    (parsed: { order_id?: any; item_id?: any }): {
      ok: boolean;
      reason?: 'duplicate' | 'wrong_order';
    } => {
      if (!isAa) return { ok: true };
      const session = aaSessionRef.current;
      if (!session) return { ok: true };

      const orderId = String(parsed?.order_id ?? '');
      const itemId = String(parsed?.item_id ?? '');

      if (session.orderId && orderId && session.orderId !== orderId) {
        return { ok: false, reason: 'wrong_order' };
      }
      if (itemId && session.itemIds.includes(itemId)) {
        return { ok: false, reason: 'duplicate' };
      }
      return { ok: true };
    },
    [isAa],
  );

  const onAaVerifyOpenedPlannedSheet = useCallback(
    (ctx: {
      orderId: number | string;
      itemId: number | string;
      orderData: any;
      verifyApiData: any;
    }) => {
      if (!isAa) return;
      const existing = aaSessionRef.current;
      let next: AdditionalAddressSession | null;
      if (!existing) {
        next = createAdditionalAddressSession(
          ctx.orderId,
          ctx.itemId,
          ctx.orderData,
          ctx.verifyApiData,
          flowType,
        );
      } else {
        // Same order: append; never replace the whole list.
        if (
          existing.orderId &&
          String(ctx.orderId) &&
          existing.orderId !== String(ctx.orderId)
        ) {
          console.log('[AA] ignore verify open — different order than session', {
            sessionOrder: existing.orderId,
            scanOrder: ctx.orderId,
          });
          return;
        }
        next = addItemToAdditionalAddressSession(
          existing,
          ctx.itemId,
          ctx.orderData,
          ctx.verifyApiData,
        );
      }
      publishSession(next);
      console.log('[AA] session after scan', {
        orderId: next?.orderId,
        itemIds: next?.itemIds,
        item_count: next?.itemIds?.length ?? 0,
      });
    },
    [isAa, flowType, publishSession],
  );

  /**
   * ONLY for AA PickupPlannedSheet button UI:
   * remaining === 0 → hide Next Scan, show Camera only.
   * Does NOT affect Close/Manco API ids (those stay scanned-session only).
   */
  const getAaOnlyCamera = useCallback(() => {
    const session = aaSessionRef.current;
    if (!session) return false;
    return isLastAdditionalAddressParcel(
      session.orderData,
      session.verifyApiData,
      session.itemIds,
    );
  }, []);

  const getAaRemaining = useCallback(() => {
    const session = aaSessionRef.current;
    if (!session) return 0;
    return getAdditionalAddressRemainingAfterScan(
      session.orderData,
      session.verifyApiData,
      session.itemIds,
    );
  }, []);

  const openAaLabelSheet = useCallback(() => {
    freezeSubmitItemIds();
    setAaLabelSheetVisible(true);
  }, [freezeSubmitItemIds]);

  const closeAaLabelSheet = useCallback(() => {
    setAaLabelSheetVisible(false);
  }, []);

  const selectAaLabel = useCallback(
    (label: PickupLabel) => {
      // Re-freeze in case user scanned more before confirming label.
      freezeSubmitItemIds();
      aaPendingLabelRef.current = label;
      aaFlowKindRef.current = getAaPickupLabelKind(label);
      setAaLabelSheetVisible(false);
      return {
        kind: getAaPickupLabelKind(label),
        requiresPhoto: aaLabelRequiresPhoto(label),
        requiresComment: aaLabelRequiresComment(label),
        label,
        itemIds: getSubmitItemIds(),
      };
    },
    [freezeSubmitItemIds, getSubmitItemIds],
  );

  const submitAaOphalen = useCallback(
    async (userData: any, qrData?: any) => {
      const session = aaSessionRef.current;
      const label = aaPendingLabelRef.current;
      const itemIds = getSubmitItemIds();
      if (!session?.orderId || !itemIds.length || !label) {
        throw new Error('AA session incomplete');
      }
      setAaSubmitLoading(true);
      try {
        console.log('[AA] Ophalen submit item ids', itemIds);
        return await submitAdditionalAddressPickupStatus({
          userData,
          orderId: session.orderId,
          itemIds,
          pickupStatusId: label.id,
          type: 'additional_address',
          qrData,
        });
      } finally {
        setAaSubmitLoading(false);
      }
    },
    [getSubmitItemIds],
  );

  const submitAaSpecialty = useCallback(
    async (args: {
      userData: any;
      comment: string;
      qrData?: any;
      platform?: any;
      /** pickup & next scan: status/missed API only — skip comment */
      skipComment?: boolean;
    }) => {
      const session = aaSessionRef.current;
      const kind = aaFlowKindRef.current;
      const itemIds = getSubmitItemIds();
      if (!session?.orderId || !kind) {
        throw new Error('AA session incomplete');
      }
      setAaSubmitLoading(true);
      try {
        // Details Niet thuis: comment → status_update(is_customer_not_at_home)
        // skipComment: status API only (AA pickup & next scan).
        if (kind === 'niet_thuis') {
          if (!args.skipComment) {
            const commentRes = await submitAdditionalAddressComment({
              userData: args.userData,
              orderId: session.orderId,
              comment: args.comment,
            });
            if (!Boolean(commentRes?.status)) {
              return {
                status: false,
                message: commentRes?.message,
                phase: 'comment',
              };
            }
          }
          const res = await submitAdditionalAddressNotAtHome({
            userData: args.userData,
            orderId: session.orderId,
            type: 'additional_address',
            platform: args.platform,
          });
          return { ...res, phase: 'niet_thuis' };
        }

        if (!itemIds.length) {
          return {
            status: false,
            message: 'No parcels selected',
            phase: kind,
          };
        }

        console.log(
          '[AA] Close/Manco — submit item ids',
          { kind, itemIds, skipComment: Boolean(args.skipComment) },
        );

        // Manco (16): update-order-item-status with multi_pickup_status=16
        // (type=additional_address, no qr_data) → then comment (unless skipComment).
        // Close (64): Details BackOrderFun wire (missed/backorder) → comment.
        // Success = API status true for submitted scanned ids (ignore remaining_item).
        const res =
          kind === 'manco'
            ? await submitAdditionalAddressPickupStatus({
                userData: args.userData,
                orderId: session.orderId,
                itemIds,
                pickupStatusId: MANCO_PICKUP_LABEL_ID,
                type: 'additional_address',
              })
            : await submitAdditionalAddressMissedBackorder({
                userData: args.userData,
                orderId: session.orderId,
                itemIds,
                itemLabel: resolveAaMissedItemLabel(session.orderData),
              });
        if (!Boolean(res?.status)) {
          return { ...res, phase: kind };
        }

        if (args.skipComment) {
          return { ...res, phase: kind };
        }

        const commentRes = await submitAdditionalAddressComment({
          userData: args.userData,
          orderId: session.orderId,
          comment: args.comment,
        });
        if (!Boolean(commentRes?.status)) {
          return {
            status: false,
            message: commentRes?.message,
            phase: 'comment',
          };
        }
        return { ...res, phase: kind };
      } finally {
        setAaSubmitLoading(false);
      }
    },
    [getSubmitItemIds],
  );

  return {
    isAa,
    isAaBulk,
    flowType,
    aaSession,
    aaSessionRef,
    aaLabelSheetVisible,
    aaSubmitLoading,
    aaFlowKindRef,
    aaPendingLabelRef,
    aaSubmitItemIdsRef,
    clearAaSession,
    gateAaScan,
    onAaVerifyOpenedPlannedSheet,
    getAaOnlyCamera,
    getAaRemaining,
    openAaLabelSheet,
    closeAaLabelSheet,
    selectAaLabel,
    submitAaOphalen,
    submitAaSpecialty,
    freezeSubmitItemIds,
    getSubmitItemIds,
    setAaSession: publishSession,
  };
}
