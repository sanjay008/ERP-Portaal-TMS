import apiConstants from '@/src/api/apiConstants';
import { Images } from '@/src/assets/images';
import { useErrorHandle } from '@/src/components/ErrorHandle';
import { GlobalContextData } from '@/src/context/GlobalContext';
import {
  useParcelVerifySession,
  getRememberedDeliveryLabel,
  clearRememberedDeliveryLabel,
  setLatestDeliveryCameraSetData,
  setLatestPickupCameraSetData,
} from '@/src/context/ParcelVerifySessionContext';
import {
  getActiveVerifyDeliveryLabel,
  setActiveVerifyDeliveryLabel,
  clearActiveVerifyDeliveryLabel,
  setFallbackDeliveryLabelId,
  getFallbackDeliveryLabelId,
  resolveVerifyDeliveryLabel,
} from '@/src/utils/parcelVerifyDeliveryLabelStore';
import { DropboxContext } from '@/src/context/UploadProider';
import ApiService from '@/src/utils/Apiservice';
import { Colors } from '@/src/utils/colors';
import {
  appendBoundProofToQueue,
  buildCameraProofBinding,
  type CameraProofBinding,
} from '@/src/utils/localUploadQueue';
import { isDeliveryOrder } from '@/src/utils/orderStatus';
import {
  appendDeviceMetaToFormData,
  withDeviceMeta,
} from '@/src/utils/deviceMeta';
import {
  buildAcceptanceSummaryModal,
  buildBezorgdDeclarationModal,
  buildGiveScannerToDriverModal,
} from '@/src/utils/parcelAcceptanceFlow';
import {
  buildDeliveryExtraFormFields,
  ensureDeliveryCoords,
  type DeliveryCoords,
} from '@/src/utils/deliveryExtraFields';
import {
  doesLabelRequireHouseNumber,
  doesLabelRequireLocation,
  doesLabelRequireSignature,
  getSignatureIsDelivery,
  isBezorgdDeliveryLabel,
  isSignatureAllowedAfterStatusUpdate,
  isDescriptionOptional,
  shouldSendDamageForDeliveryLabel,
  shouldSkipCommentAfterCamera,
} from '@/src/utils/parcelCommentRules';
import {
  buildIsDamagePayload,
  initParcelDamageSelections,
  moreParcelsTitle,
  type ParcelDamageSelectionMap,
} from '@/src/utils/deliveryMultiParcel';
import {
  DELIVERY_STATUS_ID,
  getMoreParcelsCountAfterScan,
  getOrderTmsStatusId,
  hasRemainingParcelsToDeliver,
} from '@/src/utils/pickupPlanned';
import {
  LIVE_LOCATION_REASON,
  pingDriverLiveLocation,
} from '@/src/utils/driverLocationApi';
import { attachScanFreshCoordsToPayload } from '@/src/utils/scanFreshLocation';
import { buildScanInfo } from '@/src/utils/scanInfo';
import {
  type DeliveryScanContinueContext,
  type ParcelVerifyScanPayload,
  runParcelVerifyFlow,
} from '@/src/utils/runParcelVerifyFlow';
import { isBlankSignatureData } from '@/src/utils/signatureValidation';
import {
  isParcelCameraCallbackLocked,
  lockParcelCameraCallback,
  unlockParcelCameraCallback,
} from '@/src/utils/parcelVerifyCameraReturn';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import axios from 'axios';
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScanPlatFormId } from '../utils/storeData';

type UseParcelVerifyFlowOptions = {
  slideType: string;
  selectCurrentDate: string;
  source: 'filter' | 'scanner';
  isScanRoute?: boolean;
  isManualDirectVerify?: boolean;
  onSuccess?: () => void | Promise<void>;
  onGoToListPage?: () => void;
  unlockScanner?: () => void;
};

const EMPTY_MODAL = {
  visible: false,
  title: '',
  Icon: '',
  LButtonText: '',
  RButtonText: '',
  RButtonStyle: {},
  LButtonStyle: {},
  RColor: '',
  LColor: '',
  onPress: undefined as undefined | (() => void),
  personData: [] as any[],
  type: 1,
  ProductItem: [] as any[],
  bgColor: '',
  OrderData: null as any,
  order_id: 0,
  delivery_btn: 0,
  stopData: null as number | string | null,
};

export function useParcelVerifyFlow({
  slideType,
  selectCurrentDate,
  source,
  isScanRoute = false,
  isManualDirectVerify = false,
  onSuccess,
  onGoToListPage,
  unlockScanner,
}: UseParcelVerifyFlowOptions) {
  const navigation = useNavigation<any>();
  const isFocused = useIsFocused();
  const { t } = useTranslation();
  const { ErrorHandle } = useErrorHandle();
  const { setLocalImagesUploadbeforeData } = useContext(DropboxContext);
  const {
    session: parcelVerifySession,
    commentVisible: comment,
    setCommentVisible: setComment,
    setSessionDeliveryLabel,
    setSessionDamageData,
    setSessionPlace,
    clearParcelVerifySession,
  } = useParcelVerifySession();
  const {
    UserData,
    GloblyTypeSlide,
    setToast,
    AllDeliveyLabel,
    setAllDeliveyLabel,
    AllDamageListReason,
    setAllDamageListReason,
    selectDamageData,
    setselectDamageData,
    SelectCurrentDeliveryLabel,
    setSelectCurrentDeliveryLabel,
    PinnedDeliveryLabel,
    EffectiveDeliveryLabel,
    clearPinnedDeliveryLabel,
    setOrderDeliveryMapingLableOption,
    DeliveyDataSave,
    setDeliveyDataSave,
    setPickUpDataSave,
    CommentId,
    setCommentId,
    selectRegionData,
  } = useContext(GlobalContextData);

  const [isLoading, setIsLoading] = useState(false);
  const [itemsData, setItemsData] = useState<any>(null);
  const [selectPlace, setSelectPlace] = useState<any>(null);
  const [productDamageList, setProductDamageList] = useState<any[]>([]);
  const [responseOrderData, setResponseOrderData] = useState<any>(null);
  const [showDeliveryLabelList, setShowDeliveryLabelList] = useState(0);
  const [conformationModal, setConformationModal] = useState<any>(EMPTY_MODAL);
  const [evetyTimeShowDeliveryLabelList, setEvetyTimeShowDeliveryLabelList] =
    useState(false);
  const [pickupPlannedSheetOpen, setPickupPlannedSheetOpen] = useState({
    visible: false,
    orderData: null as any,
    scanPayload: null as ParcelVerifyScanPayload | null,
    errorMessage: null as string | null,
  });
  const [verifyErrorSheet, setVerifyErrorSheet] = useState({
    visible: false,
    message: '',
  });
  const [alertModalOpen, setAlerModalOpen] = useState<any>({
    visible: false,
    title: '',
    Description: '',
    LButtonText: '',
    RButtonText: '',
    Icon: null,
    RButtonStyle: {},
    RColor: Colors.white,
    LButtonStyle: {},
    LColor: Colors.black,
    onPress: () => { },
  });
  const [allSelectImage, setAllSelectImage] = useState<any[]>([]);
  const [description, setDescription] = useState('');
  const [deliveryLocation, setDeliveryLocation] = useState('');
  const [houseNumber, setHouseNumber] = useState('');
  const [deliveryCoords, setDeliveryCoords] = useState<DeliveryCoords>(null);
  const [commentError, setCommentError] = useState('');
  const [commentLoader, setCommentLoader] = useState(false);
  const [showSig, setShowSig] = useState(false);
  const [signatureLoader, setSignatureLoader] = useState(false);
  const [secondModal, setSecondModal] = useState<any>({
    visible: false,
    title: '',
    message: '',
    buttons: [] as any[],
    color: Colors.green,
  });
  const [parcelDamageSelections, setParcelDamageSelections] =
    useState<ParcelDamageSelectionMap>({});
  const pendingDeliveryContinueRef = useRef<DeliveryScanContinueContext | null>(
    null,
  );
  const deliveryMoreParcelsYesRef = useRef<(() => void) | null>(null);
  const deliveryMoreParcelsNoRef = useRef<(() => void) | null>(null);
  /** Yes/No "No" path — after comment → signature → goBack (skip No Parcel / Open Scanner). */
  const deliveryMoreParcelsNoPathRef = useRef(false);
  const lastVerifyApiDataRef = useRef<any>(null);
  const proofQueuedFromCameraRef = useRef(false);
  const pendingSavedCommentRef = useRef<{ orderId: string; text: string } | null>(null);
  /** Frozen at Camera open — Done/queue must never read live selectPlace. */
  const cameraProofBindingRef = useRef<CameraProofBinding | null>(null);

  const clearProofSession = useCallback(() => {
    proofQueuedFromCameraRef.current = false;
    cameraProofBindingRef.current = null;
    setAllSelectImage([]);
  }, []);

  const lockCameraProofBinding = useCallback(
    (orderData?: any): CameraProofBinding | null => {
      const binding = buildCameraProofBinding({
        selectPlace,
        orderData: orderData ?? responseOrderData ?? itemsData,
        itemsData,
      });
      cameraProofBindingRef.current = binding;
      proofQueuedFromCameraRef.current = false;
      if (!binding && __DEV__) {
        console.warn('[ProofBind] failed to lock order_id before Camera');
      }
      return binding;
    },
    [selectPlace, responseOrderData, itemsData],
  );

  const queueCameraProofImages = useCallback(
    (data: unknown, source: string): boolean => {
      if (proofQueuedFromCameraRef.current) {
        return true;
      }
      const binding = cameraProofBindingRef.current;
      const queued = appendBoundProofToQueue(
        setLocalImagesUploadbeforeData,
        binding,
        data,
        { source },
      );
      if (queued) {
        proofQueuedFromCameraRef.current = true;
      }
      return queued;
    },
    [setLocalImagesUploadbeforeData],
  );

  useEffect(() => {
    if (!comment) return;
    if (!isDeliveryOrder(itemsData) || !productDamageList?.length) return;
    setParcelDamageSelections((prev) =>
      initParcelDamageSelections(productDamageList, AllDamageListReason, prev),
    );
  }, [comment, productDamageList, AllDamageListReason, itemsData]);

  const deliveryLabelModalPendingRef = useRef(false);
  const pickupPlannedModalPendingRef = useRef(false);
  const pendingPickupScanRef = useRef<ParcelVerifyScanPayload | null>(null);
  const pendingDeliveryLabelRef = useRef<any>(null);
  const selectCurrentDeliveryLabelRef = useRef<any>(null);
  /** Survives FilterScreen focus clear of SelectCurrentDeliveryLabel — used for status_update + signature + optional. */
  const deliveryLabelSnapshotRef = useRef<any>(null);
  const [lockedDeliveryLabel, setLockedDeliveryLabel] = useState<any>(null);
  const selectDamageDataRef = useRef<any>(null);
  const deliveryTypeRef = useRef(false);
  const signatureReopenTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const signatureLabelRef = useRef<any>(null);
  const commentFunRef = useRef<
    (options?: { skipComment?: boolean }) => Promise<void>
  >(async () => {});
  const [bezorgdFlow, setBezorgdFlow] = useState(false);

  const openSignatureFlow = useCallback((label: any) => {
    let fullLabel = label;
    if (label?.id != null && AllDeliveyLabel?.length) {
      const fromList = AllDeliveyLabel.find(
        (item: any) => Number(item?.id) === Number(label.id),
      );
      if (fromList) {
        fullLabel = {
          ...fromList,
          ...label,
          signature_required: label?.signature_required ?? fromList?.signature_required,
          signature_rejected: label?.signature_rejected ?? fromList?.signature_rejected,
        };
      }
    }
    if (!isDeliveryOrder(itemsData) || !doesLabelRequireSignature(fullLabel)) {
      return;
    }
    signatureLabelRef.current = fullLabel ?? null;
    setShowSig(true);
  }, [AllDeliveyLabel, itemsData]);

  useEffect(() => {
    selectCurrentDeliveryLabelRef.current = SelectCurrentDeliveryLabel;
  }, [SelectCurrentDeliveryLabel]);

  useEffect(() => {
    selectDamageDataRef.current = selectDamageData;
  }, [selectDamageData]);

  const resolveLabelFromId = useCallback(
    (labelId: any) => {
      if (labelId == null || labelId === '') return null;
      const fromList = AllDeliveyLabel?.find(
        (item: any) => Number(item?.id) === Number(labelId),
      );
      if (fromList) return fromList;
      // Minimal stub so optional rule (id === 21) still works if list not loaded.
      return { id: Number(labelId) };
    },
    [AllDeliveyLabel],
  );

  const resolveDeliveryLabel = useCallback(() => {
    const fromItemId = (() => {
      const items = itemsData?.items ?? itemsData?.order_data?.items ?? [];
      const match =
        items.find(
          (el: any) =>
            selectPlace?.item_id != null &&
            Number(el?.id) === Number(selectPlace.item_id),
        ) ?? items[0];
      return (
        match?.delivery_label ??
        getFallbackDeliveryLabelId() ??
        null
      );
    })();

    // Global pin first — survives Filter soft-null + dual hook instances.
    const resolved = resolveVerifyDeliveryLabel({
      snapshot: deliveryLabelSnapshotRef.current,
      locked: lockedDeliveryLabel,
      pending: pendingDeliveryLabelRef.current,
      remembered: getRememberedDeliveryLabel(),
      session: parcelVerifySession.deliveryLabel,
      global: EffectiveDeliveryLabel ?? SelectCurrentDeliveryLabel ?? PinnedDeliveryLabel,
      saveReason: DeliveyDataSave?.selectReason,
      itemDeliveryLabelId: fromItemId,
      resolveFromId: resolveLabelFromId,
    });

    // Prefer global pin over anything else when present.
    const withGlobalPin =
      EffectiveDeliveryLabel ??
      PinnedDeliveryLabel ??
      getActiveVerifyDeliveryLabel() ??
      resolved;

    if (comment && isFocused) {
      console.log('[DirectFlow] resolveDeliveryLabel', {
        pinnedId: PinnedDeliveryLabel?.id ?? null,
        effectiveId: EffectiveDeliveryLabel?.id ?? null,
        storeId: getActiveVerifyDeliveryLabel()?.id ?? null,
        snapshotId: deliveryLabelSnapshotRef.current?.id ?? null,
        lockedId: lockedDeliveryLabel?.id ?? null,
        pendingId: pendingDeliveryLabelRef.current?.id ?? null,
        rememberedId: getRememberedDeliveryLabel()?.id ?? null,
        sessionId: parcelVerifySession.deliveryLabel?.id ?? null,
        globalId: SelectCurrentDeliveryLabel?.id ?? null,
        saveReasonId: DeliveyDataSave?.selectReason?.id ?? null,
        itemDeliveryLabel: fromItemId,
        fallbackId: getFallbackDeliveryLabelId(),
        resolvedId: withGlobalPin?.id ?? null,
      });
    }
    return withGlobalPin;
  }, [
    comment,
    isFocused,
    lockedDeliveryLabel,
    parcelVerifySession.deliveryLabel,
    SelectCurrentDeliveryLabel,
    PinnedDeliveryLabel,
    EffectiveDeliveryLabel,
    DeliveyDataSave?.selectReason,
    itemsData,
    selectPlace?.item_id,
    resolveLabelFromId,
  ]);

  const isCommentOptional = useMemo(() => {
    // Always read module store first — shared across Filter + Details instances.
    const label = resolveDeliveryLabel();
    const damage = selectDamageData ?? parcelVerifySession.damageData;
    const optional = isDescriptionOptional(label, damage, itemsData);
    if (comment && isFocused) {
      console.log('[DirectFlow] isCommentOptional', {
        optional,
        labelId: label?.id ?? null,
        damageId: damage?.id ?? null,
        statusId: itemsData?.tmsstatus?.id ?? itemsData?.status ?? null,
      });
    }
    return optional;
  }, [
    resolveDeliveryLabel,
    selectDamageData,
    itemsData,
    parcelVerifySession.damageData,
    comment,
    isFocused,
  ]);

  const effectiveDeliveryLabel = resolveDeliveryLabel();
  const isLocationRequired = doesLabelRequireLocation(effectiveDeliveryLabel);
  const isHouseNumberRequired = doesLabelRequireHouseNumber(effectiveDeliveryLabel);

  const reopenSignatureAfterCamera = useCallback((data: any[]) => {
    if (!data?.length) return;
    setAllSelectImage(data);
    setComment(false);
    if (signatureReopenTimerRef.current) {
      clearTimeout(signatureReopenTimerRef.current);
    }
    setShowSig(false);
    signatureReopenTimerRef.current = setTimeout(() => {
      signatureReopenTimerRef.current = null;
      setShowSig(true);
    }, 350);
  }, []);

  const getSessionDeliveryLabel = useCallback(
    () => parcelVerifySession.deliveryLabel,
    [parcelVerifySession.deliveryLabel],
  );

  /** Soft clear — UI only. Does not wipe global pin (Direct Flow mid-camera). */
  const softClearDeliveryLabelUi = useCallback(() => {
    setSelectCurrentDeliveryLabel(null);
  }, [setSelectCurrentDeliveryLabel]);

  /** After status_update success / go-to-list — full wipe including global pin. */
  const clearDeliveryLabelSelection = useCallback(() => {
    console.log('[DirectFlow] clearDeliveryLabelSelection → full wipe');
    pendingDeliveryLabelRef.current = null;
    selectCurrentDeliveryLabelRef.current = null;
    deliveryLabelSnapshotRef.current = null;
    setLockedDeliveryLabel(null);
    clearPinnedDeliveryLabel();
    setSessionDeliveryLabel(null);
    clearRememberedDeliveryLabel();
    clearActiveVerifyDeliveryLabel();
  }, [clearPinnedDeliveryLabel, setSessionDeliveryLabel]);

  const clearDeliveryLabelForNextParcel = softClearDeliveryLabelUi;

  const handleGoToListPage = useCallback(() => {
    setBezorgdFlow(false);
    setSecondModal((prev: any) => ({ ...prev, visible: false }));
    clearParcelVerifySession();
    if (onGoToListPage) {
      onGoToListPage();
    } else {
      onSuccess?.();
    }
  }, [onGoToListPage, onSuccess, clearParcelVerifySession]);

  const closeConformationModal = useCallback(() => {
    setConformationModal((prev: any) => ({ ...prev, visible: false }));
    unlockScanner?.();
  }, [unlockScanner]);

  const statusUpdateFun = useCallback(
    async (
      data: ParcelVerifyScanPayload,
      scan = false,
      is_driver_unloading = false,
      options?: { keepDeliveryLabel?: boolean; skipDamage?: boolean },
    ) => {
      if (!scan) return;
      setIsLoading(true);
      try {
        // Prefer live global selection / pin for delivered_lable_id.
        const labelForStatus =
          EffectiveDeliveryLabel ??
          PinnedDeliveryLabel ??
          SelectCurrentDeliveryLabel;
        const payload: any = {
          token: UserData?.user?.verify_token,
          role: UserData?.user?.role,
          relaties_id: UserData?.relaties?.id,
          user_id: UserData?.user?.id,
          item_id: data?.item_id,
          order_id: data?.order_id,
          scan_info: buildScanInfo(data),
          platform: ScanPlatFormId,
          qr_data: JSON.stringify(data ?? null),
          type: slideType ?? GloblyTypeSlide,
          // Delivery label only for delivery orders — never on pickup
          ...(labelForStatus != null &&
            GloblyTypeSlide === 'pickup_dropoff' &&
            isDeliveryOrder(itemsData) && {
            delivered_lable_id: labelForStatus?.id,
          }),
        };

        if (is_driver_unloading) {
          payload.is_driver_unloading = 1;
        }

        if (
          !options?.skipDamage &&
          (GloblyTypeSlide === 'pickup_dropoff' ||
            GloblyTypeSlide === 'additional_address') &&
          selectDamageData &&
          shouldSendDamageForDeliveryLabel(
            labelForStatus,
            itemsData,
          )
        ) {
          payload.is_damage = selectDamageData?.id;
        }

        await attachScanFreshCoordsToPayload(payload, data);

        const res = await ApiService(apiConstants.status_update, {
          customData: await withDeviceMeta(payload),
        });

        if (!res?.status) {
          setToast({
            top: 45,
            text: t(res?.message) || t('Failed to update status'),
            type: 'error',
            visible: true,
          });
          return;
        }

        if (!options?.keepDeliveryLabel) {
          clearDeliveryLabelSelection();
          deliveryLabelModalPendingRef.current = false;
          setEvetyTimeShowDeliveryLabelList(false);
        }
        setConformationModal((prev: any) => ({ ...prev, visible: false }));
        await onSuccess?.();

        // Mid-scan "Yes / more parcels" — stay on scanner, no remaining modal.
        if (options?.keepDeliveryLabel) {
          return;
        }

        if (slideType === 'ready_for_pickup') {
          if (payload.latitude && payload.longitude) {
            void pingDriverLiveLocation(
              LIVE_LOCATION_REASON.SCAN_PARCEL,
              UserData,
              data?.order_id,
              {
                latitude: Number(payload.latitude),
                longitude: Number(payload.longitude),
                capturedAtMs: Date.now(),
                source: 'status_update',
              },
            );
          }
          setSecondModal({
            visible: true,
            title: t('Success'),
            message: t(res?.message) || t('Parcel scanned successfully'),
            buttons: [
              {
                text: t('New scan'),
                type: 'primary',
                onPress: () => {
                  setSecondModal((prev: any) => ({ ...prev, visible: false }));
                  unlockScanner?.();
                },
              },
            ],
            color: Colors.green,
          });
          return;
        }

        const parcelsStillRemaining = hasRemainingParcelsToDeliver(
          itemsData,
          res,
          [],
          data?.item_id,
        );

        if (!parcelsStillRemaining) {
          setSecondModal({
            visible: true,
            title: t('All Parcels Scanned Successfully!'),
            message: t(res?.remaining_item_message) || '',
            buttons: [
              {
                text: t('OK'),
                type: 'primary',
                onPress: () => {
                  setSecondModal((prev: any) => ({ ...prev, visible: false }));
                },
              },
            ],
            color: Colors.green,
          });
        } else {
          setSecondModal({
            visible: true,
            title: t('There are Parcels Remaining'),
            message: t(res?.remaining_item_message),
            buttons: [
              {
                text: t('OK'),
                type: 'primary',
                onPress: () => {
                  setSecondModal((prev: any) => ({ ...prev, visible: false }));
                  setSelectPlace(null);
                },
              },
            ],
            color: Colors.yellow,
          });
        }
      } catch (error) {
        setToast({
          top: 45,
          text: ErrorHandle(error).message,
          type: 'error',
          visible: true,
        });
      } finally {
        setIsLoading(false);
        unlockScanner?.();
      }
    },
    [
      UserData,
      slideType,
      GloblyTypeSlide,
      SelectCurrentDeliveryLabel,
      EffectiveDeliveryLabel,
      PinnedDeliveryLabel,
      selectDamageData,
      clearDeliveryLabelSelection,
      onSuccess,
      itemsData,
      t,
      setToast,
      ErrorHandle,
      unlockScanner,
    ],
  );

  const reversParcelFun = useCallback(
    async (order_id: number | string | null, item_id: number | string | null) => {
      setIsLoading(true);
      try {
        const res = await ApiService(apiConstants.revert_order_item_status, {
          customData: {
            token: UserData?.user?.verify_token,
            role: UserData?.user?.role,
            relaties_id: UserData?.relaties?.id,
            user_id: UserData?.user?.id,
            item_id,
            order_id,
            type: slideType ?? GloblyTypeSlide,
          },
        });

        if (res?.status) {
          setToast({
            top: 45,
            text: t(res?.message) || t('Success to update status'),
            type: 'success',
            visible: true,
          });
          setConformationModal((prev: any) => ({ ...prev, visible: false }));
          await onSuccess?.();
        } else {
          setToast({
            top: 45,
            text: t(res?.message) || t('Failed to update status'),
            type: 'error',
            visible: true,
          });
        }
      } catch (error) {
        setToast({
          top: 45,
          text: ErrorHandle(error).message,
          type: 'error',
          visible: true,
        });
      } finally {
        setIsLoading(false);
      }
    },
    [UserData, slideType, GloblyTypeSlide, onSuccess, t, setToast, ErrorHandle],
  );

  const openDeliveryCameraProof = useCallback(
    (sessionLabel?: any, orderData?: any) => {
      const selectedLabel =
        sessionLabel ??
        getActiveVerifyDeliveryLabel() ??
        deliveryLabelSnapshotRef.current ??
        pendingDeliveryLabelRef.current ??
        getRememberedDeliveryLabel();

      if (selectedLabel == null) {
        setToast({
          top: 45,
          text: t('Please select a delivery label'),
          type: 'error',
          visible: true,
        });
        return;
      }

      setAlerModalOpen({
        visible: true,
        title: t('Camera'),
        Description: t('You have to take a picture for proof?'),
        LButtonText: t('Cancel'),
        RButtonText: t('Camera'),
        Icon: Images.UploadPhoto,
        RButtonStyle: Colors.primary,
        RColor: Colors.white,
        LButtonStyle: Colors.gray,
        LColor: Colors.black,
        onPress: () => {
          deliveryTypeRef.current = false;
          setActiveVerifyDeliveryLabel(selectedLabel);
          lockParcelCameraCallback();
          lockCameraProofBinding(orderData ?? itemsData);
          const setData = async (data: any[]) => {
            try {
              if (!data?.length) return;
              setAllSelectImage(data);
              queueCameraProofImages(data, 'camera_done');
              setParcelDamageSelections((prev) =>
                initParcelDamageSelections(
                  productDamageList,
                  AllDamageListReason,
                  prev,
                ),
              );
              const damage = selectDamageDataRef.current ?? selectDamageData;
              if (isBezorgdDeliveryLabel(selectedLabel)) {
                setBezorgdFlow(true);
                setComment(false);
                setShowSig(false);
                void commentFunRef.current({ skipComment: true });
              } else if (shouldSkipCommentAfterCamera(selectedLabel, damage)) {
                setComment(false);
              } else {
                setComment(true);
              }
              setShowSig(false);
            } finally {
              unlockParcelCameraCallback();
            }
          };
          setLatestDeliveryCameraSetData(setData);
          setDeliveyDataSave({
            Data: orderData ?? itemsData,
            selectReason: selectedLabel,
            setData,
            type: false,
          });
          navigation.navigate('Camera');
          setAlerModalOpen((prev: any) => ({ ...prev, visible: false }));
        },
      });
    },
    [
      AllDamageListReason,
      itemsData,
      lockCameraProofBinding,
      navigation,
      productDamageList,
      queueCameraProofImages,
      selectDamageData,
      setComment,
      setDeliveyDataSave,
      setToast,
      t,
    ],
  );

  const onDeliveryLabeledParcelReady = useCallback(
    (ctx: DeliveryScanContinueContext) => {
      pendingDeliveryContinueRef.current = ctx;

      if (ctx.moreCount <= 0) {
        openDeliveryCameraProof(ctx.sessionLabel, ctx.orderData);
        return;
      }

      setSecondModal({
        visible: true,
        title: moreParcelsTitle(ctx.moreCount, t),
        message: '',
        color: Colors.transparant,
        buttons: [
          {
            text: t('No'),
            type: 'secondary',
            backgroundColor: Colors.red,
            onPress: () => deliveryMoreParcelsNoRef.current?.(),
          },
          {
            text: t('Yes'),
            type: 'primary',
            backgroundColor: Colors.green,
            onPress: () => deliveryMoreParcelsYesRef.current?.(),
          },
        ],
      });
    },
    [openDeliveryCameraProof, t],
  );

  deliveryMoreParcelsYesRef.current = async () => {
    const ctx = pendingDeliveryContinueRef.current;
    deliveryMoreParcelsNoPathRef.current = false;
    setSecondModal((prev: any) => ({ ...prev, visible: false }));
    pendingDeliveryContinueRef.current = null;
    if (!ctx?.data) return;
    await statusUpdateFun(ctx.data, true, false, {
      keepDeliveryLabel: true,
      skipDamage: true,
    });
  };

  deliveryMoreParcelsNoRef.current = () => {
    const ctx = pendingDeliveryContinueRef.current;
    deliveryMoreParcelsNoPathRef.current = true;
    setSecondModal((prev: any) => ({ ...prev, visible: false }));
    pendingDeliveryContinueRef.current = null;
    openDeliveryCameraProof(ctx?.sessionLabel, ctx?.orderData ?? itemsData);
  };

  const flowDeps = useMemo(
    () => ({
      userData: UserData,
      selectRegionData,
      slideType,
      selectCurrentDate,
      isScanRoute,
      isManualDirectVerify,
      source,
      t,
      errorHandle: ErrorHandle,
      navigation,
      globlyTypeSlide: GloblyTypeSlide,
      allDeliveyLabel: AllDeliveyLabel,
      allDamageListReason: AllDamageListReason,
      selectCurrentDeliveryLabel: SelectCurrentDeliveryLabel,
      selectDamageData,
      setAllDeliveyLabel,
      setAllDamageListReason,
      setselectDamageData,
      setOrderDeliveryMapingLableOption,
      setItemsData,
      setShowDeliveryLabelList,
      setSelectPlace,
      setProductDamageList,
      setResponseOrderData,
      onVerifyApiData: (verifyData: any) => {
        lastVerifyApiDataRef.current = verifyData;
      },
      setConformationModal,
      setToast,
      setEvetyTimeShowDeliveryLabelList,
      setAlerModalOpen,
      setDeliveyDataSave,
      setAllSelectImage,
      setComment,
      setPickupPlannedSheetOpen,
      setVerifyErrorSheet,
      deliveryLabelModalPendingRef,
      pickupPlannedModalPendingRef,
      pendingPickupScanRef,
      deliveryTypeRef,
      statusUpdateFun,
      reversParcelFun,
      getSessionDeliveryLabel,
      clearDeliveryLabelSelection: clearDeliveryLabelForNextParcel,
      unlockScanner,
      onDeliveryLabeledParcelReady,
    }),
    [
      UserData,
      selectRegionData,
      slideType,
      selectCurrentDate,
      isScanRoute,
      isManualDirectVerify,
      source,
      t,
      ErrorHandle,
      navigation,
      GloblyTypeSlide,
      AllDeliveyLabel,
      AllDamageListReason,
      SelectCurrentDeliveryLabel,
      selectDamageData,
      setAllDeliveyLabel,
      setAllDamageListReason,
      setselectDamageData,
      setOrderDeliveryMapingLableOption,
      setDeliveyDataSave,
      setToast,
      statusUpdateFun,
      reversParcelFun,
      getSessionDeliveryLabel,
      clearDeliveryLabelForNextParcel,
      unlockScanner,
      onDeliveryLabeledParcelReady,
    ],
  );

  const startVerify = useCallback(
    async (data: ParcelVerifyScanPayload & { item?: any }) => {
      clearProofSession();
      setIsLoading(true);
      try {
        // Seed fallback from tapped parcel so optional (label 21) survives
        // even if React state is wiped before comment opens.
        const tappedLabelId = data?.item?.delivery_label;
        if (tappedLabelId != null && tappedLabelId !== '') {
          setFallbackDeliveryLabelId(tappedLabelId);
        }
        await runParcelVerifyFlow(data, flowDeps);
      } finally {
        setIsLoading(false);
      }
    },
    [clearProofSession, flowDeps],
  );

  const handlePickupWithPhoto = useCallback(() => {
    const scanData =
      pendingPickupScanRef.current ?? pickupPlannedSheetOpen.scanPayload;
    const isReadyForPickup = slideType === 'ready_for_pickup';

    pickupPlannedModalPendingRef.current = false;
    setPickupPlannedSheetOpen((prev) => ({ ...prev, visible: false }));
    pendingPickupScanRef.current = null;
    lockParcelCameraCallback();
    lockCameraProofBinding(
      pickupPlannedSheetOpen.orderData ?? responseOrderData ?? itemsData,
    );
    const setData = async (data: any[]) => {
      try {
        if (data?.length > 0) {
          setAllSelectImage(data);
          queueCameraProofImages(data, 'pickup_camera_done');
          if (isReadyForPickup) {
            setComment(false);
            if (scanData) {
              await statusUpdateFun(scanData, true);
            }
          } else {
            setComment(true);
          }
        }
      } finally {
        unlockParcelCameraCallback();
      }
    };
    setLatestPickupCameraSetData(setData);
    setPickUpDataSave({ setData });
    navigation.navigate('Camera', { from: 'Pickup' });
  }, [
    navigation,
    setPickUpDataSave,
    setComment,
    lockCameraProofBinding,
    queueCameraProofImages,
    pickupPlannedSheetOpen.orderData,
    pickupPlannedSheetOpen.scanPayload,
    responseOrderData,
    itemsData,
    slideType,
    statusUpdateFun,
  ]);

  const handlePickupNextScan = useCallback(async () => {
    const scanData =
      pendingPickupScanRef.current ?? pickupPlannedSheetOpen.scanPayload;
    if (!scanData) return;
    pickupPlannedModalPendingRef.current = false;
    setPickupPlannedSheetOpen({
      visible: false,
      orderData: null,
      scanPayload: null,
      errorMessage: null,
    });
    pendingPickupScanRef.current = null;
    await statusUpdateFun(scanData, true);
  }, [pickupPlannedSheetOpen.scanPayload, statusUpdateFun]);

  const closePickupPlannedSheet = useCallback(() => {
    pickupPlannedModalPendingRef.current = false;
    setPickupPlannedSheetOpen({
      visible: false,
      orderData: null,
      scanPayload: null,
      errorMessage: null,
    });
    pendingPickupScanRef.current = null;
    unlockScanner?.();
  }, [unlockScanner]);

  const closeDeliveryLabelModal = useCallback(() => {
    deliveryLabelModalPendingRef.current = false;
    setEvetyTimeShowDeliveryLabelList(false);
    unlockScanner?.();
  }, [unlockScanner]);

  const persistDeliveryLabel = useCallback(
    (labelItem: any) => {
      if (labelItem == null) return;
      // Enrich from global list so signature_required is never missing on pin.
      let fullLabel = labelItem;
      if (labelItem?.id != null && AllDeliveyLabel?.length) {
        const fromList = AllDeliveyLabel.find(
          (el: any) => Number(el?.id) === Number(labelItem.id),
        );
        if (fromList) {
          fullLabel = { ...fromList, ...labelItem };
        }
      }
      console.log('[DirectFlow] persistDeliveryLabel', {
        id: fullLabel?.id,
        signature_required: fullLabel?.signature_required,
        signature_rejected: fullLabel?.signature_rejected,
      });
      // Global pin first (survives soft null). Then module store + local refs.
      setSelectCurrentDeliveryLabel(fullLabel);
      setActiveVerifyDeliveryLabel(fullLabel);
      setSessionDeliveryLabel(fullLabel);
      deliveryLabelSnapshotRef.current = fullLabel;
      setLockedDeliveryLabel(fullLabel);
      pendingDeliveryLabelRef.current = fullLabel;
      selectCurrentDeliveryLabelRef.current = fullLabel;
    },
    [AllDeliveyLabel, setSelectCurrentDeliveryLabel, setSessionDeliveryLabel],
  );

  const handleSelectDeliveryLabel = useCallback(
    (labelItem: any) => {
      console.log('[DirectFlow] handleSelectDeliveryLabel', {
        id: labelItem?.id,
        signature_required: labelItem?.signature_required,
        signature_rejected: labelItem?.signature_rejected,
      });
      persistDeliveryLabel(labelItem);
    },
    [persistDeliveryLabel],
  );

  const openCameraProofAfterLabelSelect = useCallback(
    (labelItem?: any) => {
      deliveryLabelModalPendingRef.current = false;
      setEvetyTimeShowDeliveryLabelList(false);
      // Latest tap wins — arg, else module store / pinned / session.
      const selectedLabel =
        labelItem ??
        getActiveVerifyDeliveryLabel() ??
        deliveryLabelSnapshotRef.current ??
        lockedDeliveryLabel ??
        pendingDeliveryLabelRef.current ??
        getRememberedDeliveryLabel() ??
        parcelVerifySession.deliveryLabel;

      console.log('[DirectFlow] openCameraProofAfterLabelSelect', {
        fromArg: labelItem?.id ?? null,
        storeId: getActiveVerifyDeliveryLabel()?.id ?? null,
        selectedId: selectedLabel?.id ?? null,
      });

      if (selectedLabel == null) {
        console.warn('[DirectFlow] openCameraProofAfterLabelSelect: no label');
        setToast({
          top: 45,
          text: t('Please select a delivery label'),
          type: 'error',
          visible: true,
        });
        setEvetyTimeShowDeliveryLabelList(true);
        return;
      }

      persistDeliveryLabel(selectedLabel);

      // Direct flow: use verify API remaining (scanner path already has this in runParcelVerifyFlow).
      const moreCount =
        selectPlace?.item_id != null
          ? getMoreParcelsCountAfterScan(
              itemsData,
              lastVerifyApiDataRef.current,
              selectPlace.item_id,
            )
          : 0;

      const isDelivery =
        isDeliveryOrder(itemsData) ||
        getOrderTmsStatusId(itemsData) === DELIVERY_STATUS_ID;

      if (isDelivery && selectPlace?.item_id != null && moreCount > 0) {
        onDeliveryLabeledParcelReady({
          data: selectPlace,
          orderData: itemsData,
          verifyData: lastVerifyApiDataRef.current,
          sessionLabel: selectedLabel,
          moreCount,
        });
        return;
      }

      openDeliveryCameraProof(selectedLabel, itemsData);
    },
    [
      itemsData,
      lockedDeliveryLabel,
      onDeliveryLabeledParcelReady,
      openDeliveryCameraProof,
      parcelVerifySession.deliveryLabel,
      persistDeliveryLabel,
      selectPlace,
      setToast,
      t,
    ],
  );

  const queueProofImagesOnly = useCallback(() => {
    if (proofQueuedFromCameraRef.current) {
      return true;
    }
    if (!allSelectImage?.length) {
      return false;
    }

    // Prefer frozen camera binding; never invent order from stale UI alone without binding.
    if (cameraProofBindingRef.current) {
      return appendBoundProofToQueue(
        setLocalImagesUploadbeforeData,
        cameraProofBindingRef.current,
        allSelectImage,
        { source: 'comment_empty' },
      );
    }

    const binding = buildCameraProofBinding({
      selectPlace,
      itemsData,
      orderData: responseOrderData ?? itemsData,
    });
    if (!binding) {
      return false;
    }
    cameraProofBindingRef.current = binding;
    return appendBoundProofToQueue(
      setLocalImagesUploadbeforeData,
      binding,
      allSelectImage,
      { source: 'comment_empty' },
    );
  }, [
    allSelectImage,
    itemsData,
    responseOrderData,
    selectPlace,
    setLocalImagesUploadbeforeData,
  ]);

  const addImageOrCommentFun = useCallback(
    async (
      data: any[] = [],
      options?: {
        skipClose?: boolean;
        manageLoader?: boolean;
        orderComment?: string;
        /** Extra store_tms_comment keys (delivery_location / lat / lng / house number). */
        extraFields?: Record<string, string>;
      },
    ): Promise<boolean> => {
      const id = itemsData?.id || itemsData?.order_data?.id;
      const manageLoader = options?.manageLoader !== false;

      if (manageLoader) {
        setCommentLoader(true);
      }
      try {
        const formData: any = new FormData();

        formData.append('token', UserData?.user?.verify_token);
        formData.append('role', UserData?.user?.role);
        formData.append('relaties_id', UserData?.relaties?.id);
        formData.append('user_id', UserData?.user?.id);
        formData.append(
          'order_comment',
          (options?.orderComment ?? description)?.trim() || '',
        );
        formData.append('order_id', id ? id : selectPlace?.id);
        Object.entries(options?.extraFields ?? {}).forEach(([key, value]) => {
          formData.append(key, value);
        });
        await appendDeviceMetaToFormData(formData);

        const image_data =
          Array.isArray(data) && data?.length > 0
            ? data
            : Array.isArray(allSelectImage)
              ? allSelectImage
              : [];

        const res: any = await axios.post(apiConstants.store_tms_comment, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
          transformRequest: (fd) => fd,
        });

        if (Boolean(res?.data?.status)) {
          const orderLogId = res?.data?.data?.order_log_id;
          setCommentId(orderLogId);
          if (
            image_data.length > 0 &&
            !proofQueuedFromCameraRef.current
          ) {
            const binding =
              cameraProofBindingRef.current ??
              buildCameraProofBinding({
                selectPlace,
                itemsData,
                orderData: responseOrderData ?? itemsData,
              });
            if (binding) {
              cameraProofBindingRef.current = binding;
              appendBoundProofToQueue(
                setLocalImagesUploadbeforeData,
                binding,
                image_data,
                { commentId: orderLogId, source: 'comment_submit' },
              );
            }
          }
          clearProofSession();
          setPickUpDataSave([]);
          setDeliveyDataSave([]);
          if (!options?.skipClose) setDescription('');
          if (!options?.skipClose) {
            setComment(false);
          }
          return true;
        }

        if (!options?.skipClose) {
          setComment(true);
        }
        setToast({
          top: 45,
          text: t(res?.data?.message),
          type: 'error',
          visible: true,
        });
        return false;
      } catch (error) {
        if (!options?.skipClose) {
          setComment(true);
        }
        setToast({
          top: 45,
          text: ErrorHandle(error).message,
          type: 'error',
          visible: true,
        });
        return false;
      } finally {
        if (manageLoader) {
          setCommentLoader(false);
        }
      }
    },
    [
      UserData,
      allSelectImage,
      clearProofSession,
      description,
      itemsData,
      responseOrderData,
      selectPlace,
      setCommentId,
      setDeliveyDataSave,
      setLocalImagesUploadbeforeData,
      setPickUpDataSave,
      setToast,
      t,
      ErrorHandle,
    ],
  );

  const customerSignatureFun = useCallback(
    async (
      signature: string | null = null,
      name: string | null = null,
      damageItems: any[] = [],
      acceptanceComment: string = '',
      parcelDamageAccept: any[] = [],
    ) => {
      if (isBlankSignatureData(signature)) {
        setToast({
          bottom: 40,
          text: t('Signature is required'),
          type: 'error',
          visible: true,
        });
        return;
      }

      setSignatureLoader(true);
      try {
        const trimmedAcceptanceComment =
          typeof acceptanceComment === 'string' ? acceptanceComment.trim() : '';

        if (trimmedAcceptanceComment) {
          const commentOk = await addImageOrCommentFun([], {
            skipClose: true,
            manageLoader: false,
            orderComment: trimmedAcceptanceComment,
          });
          if (!commentOk) {
            return;
          }
        }

        const labelForSig =
          signatureLabelRef.current ??
          EffectiveDeliveryLabel ??
          PinnedDeliveryLabel ??
          SelectCurrentDeliveryLabel;

        const payload: any = {
          token: UserData?.user?.verify_token,
          role: UserData?.user?.role,
          relaties_id: UserData?.relaties?.id,
          user_id: UserData?.user?.id,
          name,
          signature,
          order_id: itemsData?.id,
          is_delivery: getSignatureIsDelivery(labelForSig),
        };

        if (
          Array.isArray(parcelDamageAccept) &&
          parcelDamageAccept.length > 0
        ) {
          const mappedAccept = parcelDamageAccept
            .map((row: any) => ({
              product_id: Number(row?.product_id),
              damage: Number(row?.damage) === 1 ? 1 : 0,
              accept: Number(row?.accept) === 1 ? 1 : 0,
            }))
            .filter((row) => Number.isFinite(row.product_id) && row.product_id > 0);
          if (mappedAccept.length > 0) {
            payload.is_parcel_damage_accept = mappedAccept;
          }
        }

        // Signature top damage/undamage Change → send modified per-parcel list
        // (same shape as status_update; do not send stale selectDamageData).
        const canSendDeliveryDamage = shouldSendDamageForDeliveryLabel(
          labelForSig ??
            EffectiveDeliveryLabel ??
            PinnedDeliveryLabel ??
            SelectCurrentDeliveryLabel,
          itemsData,
        );
        if (canSendDeliveryDamage && Array.isArray(damageItems) && damageItems.length > 0) {
          const mapped = damageItems
            .map((row: any) => ({
              item_id: Number(row?.item ?? row?.item_id),
              damage_id: Number(row?.is_damage ?? row?.damage_id),
            }))
            .filter(
              (row) =>
                Number.isFinite(row.item_id) && Number.isFinite(row.damage_id),
            );
          if (mapped.length > 0) {
            payload.is_damage = mapped;
            payload.damage_items = JSON.stringify(mapped);
          }
        } else if (canSendDeliveryDamage && selectDamageData?.id != null) {
          payload.is_damage = selectDamageData.id;
        }

        const res = await ApiService(apiConstants.store_customer_signature, {
          customData: await withDeviceMeta(payload),
        });

        if (res?.status) {
          signatureLabelRef.current = null;
          // Signature success completes this label flow; prevent reuse on later scans.
          clearDeliveryLabelSelection();
          setProductDamageList([]);
          if (allSelectImage?.length > 0) {
            if (!proofQueuedFromCameraRef.current) {
              const binding =
                cameraProofBindingRef.current ??
                buildCameraProofBinding({
                  selectPlace,
                  itemsData,
                  orderData: responseOrderData ?? itemsData,
                });
              if (binding) {
                cameraProofBindingRef.current = binding;
                appendBoundProofToQueue(
                  setLocalImagesUploadbeforeData,
                  binding,
                  allSelectImage,
                  { commentId: CommentId, source: 'signature_submit' },
                );
              }
            }
          }
          clearProofSession();
          deliveryTypeRef.current = false;
          setShowSig(false);
          clearParcelVerifySession();
          setSecondModal((prev: any) => ({ ...prev, visible: false }));

          if (deliveryMoreParcelsNoPathRef.current) {
            deliveryMoreParcelsNoPathRef.current = false;
            await onSuccess?.();
            if (navigation?.canGoBack?.()) {
              navigation.goBack();
            } else {
              handleGoToListPage();
            }
            return;
          }

          const summaryMessage = [
            t(res?.remaining_item_message) || '',
            trimmedAcceptanceComment
              ? `${t('Comments')}\n\n${trimmedAcceptanceComment}`
              : '',
          ]
            .filter(Boolean)
            .join('\n\n');

          const bezorgdHandoff = isBezorgdDeliveryLabel(labelForSig);
          const showDriverHandoff = () => {
            setSecondModal(
              buildGiveScannerToDriverModal({
                t,
                image: Images.CustomerAfterCondirmImage,
                buttonText: bezorgdHandoff ? t('Next') : undefined,
                onGoToOverview: () => {
                  setSecondModal(
                    buildAcceptanceSummaryModal({
                      t,
                      message: summaryMessage,
                      color:
                        GloblyTypeSlide === 'outbound_scan'
                          ? Colors.primary
                          : Colors.green,
                      onClose: handleGoToListPage,
                    }),
                  );
                },
              }),
            );
          };

          if (bezorgdHandoff) {
            setSecondModal(
              buildBezorgdDeclarationModal({
                t,
                onNext: showDriverHandoff,
              }),
            );
          } else {
            showDriverHandoff();
          }
          await onSuccess?.();
        } else {
          setToast({
            bottom: 40,
            text: res?.message,
            type: 'error',
            visible: true,
          });
        }
      } catch (error) {
        setToast({
          bottom: 40,
          text: ErrorHandle(error).message,
          type: 'error',
          visible: true,
        });
      } finally {
        setSignatureLoader(false);
      }
    },
    [
      UserData,
      itemsData,
      selectDamageData?.id,
      allSelectImage,
      CommentId,
      selectPlace,
      responseOrderData,
      clearProofSession,
      setLocalImagesUploadbeforeData,
      handleGoToListPage,
      onSuccess,
      clearParcelVerifySession,
      GloblyTypeSlide,
      navigation,
      t,
      setToast,
      ErrorHandle,
      EffectiveDeliveryLabel,
      PinnedDeliveryLabel,
      SelectCurrentDeliveryLabel,
      setProductDamageList,
      addImageOrCommentFun,
    ],
  );

  const commentFun = useCallback(async (options?: { skipComment?: boolean }) => {
    const skipComment = options?.skipComment === true;
    setCommentError('');
    const effectiveType = slideType ?? GloblyTypeSlide;
    // Snapshot first — module store / fallback survive Filter focus clears.
    const activeDeliveryLabel = resolveDeliveryLabel();
    const isDeliveryMultiDamage =
      isDeliveryOrder(itemsData) &&
      productDamageList?.length > 0 &&
      Object.keys(parcelDamageSelections).length > 0;
    const commentOptionalNow = isDescriptionOptional(
      activeDeliveryLabel,
      selectDamageData ?? parcelVerifySession.damageData,
      itemsData,
    );

    if (
      isDeliveryOrder(itemsData) &&
      activeDeliveryLabel &&
      activeDeliveryLabel?.damaged_required == 1 &&
      !isDeliveryMultiDamage &&
      selectDamageData == null
    ) {
      setCommentError(t('Choose  Damaged'));
      return;
    }

    if (
      isDeliveryMultiDamage &&
      activeDeliveryLabel?.damaged_required == 1
    ) {
      const missing = productDamageList.some(
        (parcel: any) => parcelDamageSelections[String(parcel?.id)] == null,
      );
      if (missing) {
        setCommentError(t('Choose  Damaged'));
        return;
      }
    }

    setCommentLoader(true);
    if (skipComment) setIsLoading(true);
    try {
      if (!skipComment && isHouseNumberRequired && !houseNumber.trim()) {
        setCommentError(t('Please enter the house number'));
        return;
      }

      if (!skipComment && isLocationRequired && !deliveryLocation.trim()) {
        setCommentError(t('Please enter the location'));
        return;
      }

      if (!skipComment && !commentOptionalNow && !description.trim()) {
        setCommentError(t('Please enter a comment'));
        return;
      }

      if (!selectPlace?.item_id || !selectPlace?.order_id) {
        setToast({
          top: 45,
          text: t('Invalid or missing order details. Please rescan.'),
          type: 'error',
          visible: true,
        });
        return;
      }

      // Comment text → store_tms_comment first (images with comment log), then status_update.
      // order_comment = Description only. Location / house number go ONLY in their
      // own keys (backend adds them to the comment) — never merged here (no duplicates).
      const finalComment = description.trim();
      const extraValues = [
        isLocationRequired ? deliveryLocation.trim() : '',
        isHouseNumberRequired ? houseNumber.trim() : '',
      ];
      const hasExtraValues = extraValues.some(Boolean);
      const hadCommentText = Boolean(finalComment) || hasExtraValues;
      const savedKey = JSON.stringify([finalComment, ...extraValues]);
      const currentOrderId = String(selectPlace.order_id);
      const commentAlreadySaved =
        pendingSavedCommentRef.current?.orderId === currentOrderId &&
        pendingSavedCommentRef.current?.text === savedKey;
      if (hadCommentText && !commentAlreadySaved) {
        const extraFields = buildDeliveryExtraFormFields({
          requireLocation: isLocationRequired,
          requireHouseNumber: isHouseNumberRequired,
          location: deliveryLocation,
          houseNumber,
          coords: isLocationRequired
            ? await ensureDeliveryCoords(deliveryCoords)
            : null,
        });
        const commentOk = await addImageOrCommentFun([], {
          skipClose: true,
          manageLoader: false,
          orderComment: finalComment,
          extraFields,
        });
        if (!commentOk) {
          return;
        }
        pendingSavedCommentRef.current = {
          orderId: currentOrderId,
          text: savedKey,
        };
      }

      const payload: any = {
        token: UserData?.user?.verify_token,
        role: UserData?.user?.role,
        relaties_id: UserData?.relaties?.id,
        user_id: UserData?.user?.id,
        item_id: selectPlace?.item_id,
        order_id: selectPlace?.order_id,
        scan_info: buildScanInfo(selectPlace),
        type: effectiveType,
        platform: ScanPlatFormId,
        // Delivery label only at delivery time — not on pickup
        ...(activeDeliveryLabel != null &&
          effectiveType === 'pickup_dropoff' &&
          isDeliveryOrder(itemsData) && {
          delivered_lable_id: activeDeliveryLabel?.id,
        }),
      };

      const canSendDeliveryDamage = shouldSendDamageForDeliveryLabel(
        activeDeliveryLabel,
        itemsData,
      );
      if (isDeliveryMultiDamage && canSendDeliveryDamage) {
        payload.is_damage = buildIsDamagePayload(parcelDamageSelections);
      } else if (
        canSendDeliveryDamage &&
        effectiveType === 'pickup_dropoff' &&
        selectDamageData
      ) {
        payload.is_damage = selectDamageData?.id;
      }

      console.log('[DirectFlow] status_update payload delivery label', {
        delivered_lable_id: payload.delivered_lable_id ?? null,
        signature_required: activeDeliveryLabel?.signature_required,
        signature_rejected: activeDeliveryLabel?.signature_rejected,
        sessionId: activeDeliveryLabel?.id ?? null,
        is_damage: payload.is_damage,
      });

      await attachScanFreshCoordsToPayload(payload, selectPlace);

      const res = await ApiService(apiConstants.status_update, {
        customData: await withDeviceMeta(payload),
      });

      if (!res?.status) {
        setCommentError(t(res?.message) || t('Failed to update status'));
        setToast({
          top: 45,
          text: t(res?.message) || t('Failed to update status'),
          type: 'error',
          visible: true,
        });
        return;
      }

      // Capture before any clear — global pin + list enrichment (Scanner-aligned).
      let savedDeliveryLabel =
        EffectiveDeliveryLabel ??
        PinnedDeliveryLabel ??
        activeDeliveryLabel;
      if (savedDeliveryLabel?.id != null && AllDeliveyLabel?.length) {
        const fromList = AllDeliveyLabel.find(
          (item: any) => Number(item?.id) === Number(savedDeliveryLabel.id),
        );
        if (fromList) {
          savedDeliveryLabel = {
            ...fromList,
            ...savedDeliveryLabel,
            signature_required:
              savedDeliveryLabel?.signature_required ??
              fromList?.signature_required,
            signature_rejected:
              savedDeliveryLabel?.signature_rejected ??
              fromList?.signature_rejected,
          };
        }
      }

      const statusForSignature = Number(
        res?.tms_current_status ??
        res?.data?.tms_current_status ??
        res?.data?.data?.tms_current_status,
      );
      const bezorgd = isBezorgdDeliveryLabel(savedDeliveryLabel);
      setBezorgdFlow(bezorgd);
      const labelNeedsSignature =
        isDeliveryOrder(itemsData) &&
        savedDeliveryLabel != null &&
        doesLabelRequireSignature(savedDeliveryLabel);
      const isSignatureAllowed =
        isDeliveryOrder(itemsData) &&
        isSignatureAllowedAfterStatusUpdate(res, savedDeliveryLabel);

      console.log('[DirectFlow] commentFun signature check', {
        savedDeliveryLabel: {
          id: savedDeliveryLabel?.id ?? null,
          signature_required: savedDeliveryLabel?.signature_required,
          signature_rejected: savedDeliveryLabel?.signature_rejected,
        },
        tms_current_status: statusForSignature,
      });

      const savedDamageId = canSendDeliveryDamage
        ? selectDamageData?.id
        : undefined;
      const damagePayload =
        canSendDeliveryDamage &&
        isDeliveryOrder(itemsData) &&
        productDamageList?.length > 0 &&
        Object.keys(parcelDamageSelections).length > 0
          ? buildIsDamagePayload(parcelDamageSelections)
          : null;

      if (damagePayload?.length) {
        setProductDamageList((prev) => {
          if (!prev?.length) return prev;
          return prev.map((el: any) => {
            const match = damagePayload.find(
              (row) => Number(row.item_id) === Number(el?.id),
            );
            if (!match) return el;
            return {
              ...el,
              is_damaged_delivery: match.damage_id,
              scan_qty: 1,
            };
          });
        });
        setParcelDamageSelections({});
      } else if (savedDamageId != null && selectPlace?.item_id != null) {
        setProductDamageList((prev) => {
          if (!prev?.length) return prev;

          const itemId = Number(selectPlace.item_id);
          const orderItems =
            itemsData?.items ??
            itemsData?.order_data?.items ??
            conformationModal?.ProductItem ??
            [];
          const matchedOrderItem = orderItems.find(
            (el: any) => Number(el?.id) === itemId,
          );
          const existing = prev.find((el: any) => Number(el?.id) === itemId);

          const isDelivery = isDeliveryOrder(itemsData);
          const updatedLastItem = {
            ...(existing ?? { id: itemId }),
            item_status_id:
              existing?.item_status_id ?? matchedOrderItem?.item_status_id,
            scan_qty: 1,
            delivery_label:
              existing?.delivery_label ?? matchedOrderItem?.delivery_label,
            is_damaged_delivery: isDelivery
              ? savedDamageId
              : (existing?.is_damaged_delivery ?? null),
            is_damaged_pickup: !isDelivery
              ? savedDamageId
              : (existing?.is_damaged_pickup ?? null),
            tms_product_name:
              existing?.tms_product_name ??
              matchedOrderItem?.tms_product_name ??
              '',
          };

          if (existing) {
            return prev.map((el: any) =>
              Number(el?.id) === itemId ? { ...el, ...updatedLastItem } : el,
            );
          }
          return [...prev, updatedLastItem];
        });
      }

      setComment(false);
      pendingSavedCommentRef.current = null;
      setDescription('');
      setDeliveryLocation('');
      setHouseNumber('');
      setDeliveryCoords(null);
      setCommentError('');

      if (!hadCommentText && allSelectImage?.length > 0) {
        queueProofImagesOnly();
        clearProofSession();
        setPickUpDataSave([]);
        setDeliveyDataSave([]);
        setDescription('');
        setCommentError('');
      } else if (!hadCommentText && commentOptionalNow) {
        clearProofSession();
        setPickUpDataSave([]);
        setDeliveyDataSave([]);
        setDescription('');
        setCommentError('');
      }

      setComment(false);

      const parcelsStillRemaining = hasRemainingParcelsToDeliver(
        itemsData,
        res,
        [],
        selectPlace?.item_id,
      );

      console.log('[DirectFlow] commentFun button decision', {
        parcelsStillRemaining,
        isSignatureAllowed,
        willShow: isSignatureAllowed ? 'Signature' : 'Go to List Page',
        check: {
          statusForSignature,
          signature_required_eq_1: savedDeliveryLabel?.signature_required == 1,
          signature_rejected_eq_1: savedDeliveryLabel?.signature_rejected == 1,
        },
      });

      deliveryLabelModalPendingRef.current = false;
      setEvetyTimeShowDeliveryLabelList(false);
      setConformationModal((prev: any) => ({ ...prev, visible: false }));

      // Yes/No → No: skip remaining-parcel UI. Signature only if this label requires it.
      if (deliveryMoreParcelsNoPathRef.current) {
        deliveryMoreParcelsNoPathRef.current = false;
        if (labelNeedsSignature) {
          softClearDeliveryLabelUi();
          await onSuccess?.();
          setSecondModal((prev: any) => ({ ...prev, visible: false }));
          openSignatureFlow(savedDeliveryLabel);
          return;
        }
      }

      // Keep pin while signature is still needed; full wipe otherwise.
      if (isSignatureAllowed) {
        softClearDeliveryLabelUi();
      } else {
        clearDeliveryLabelSelection();
      }

      await onSuccess?.();

      if (effectiveType !== 'outbound_scan') {
        if (!parcelsStillRemaining) {
          const buttons: any[] = [];

          if (isSignatureAllowed) {
            buttons.push({
              text: bezorgd
                ? t('Next')
                : productDamageList?.length > 0
                  ? t('Go to overview')
                  : t('Signature'),
              type: 'primary',
              onPress: () => {
                setSecondModal((prev: any) => ({ ...prev, visible: false }));
                openSignatureFlow(savedDeliveryLabel);
              },
            });
          } else {
            buttons.push({
              text: t('Go to List Page'),
              type: 'primary',
              onPress: handleGoToListPage,
            });
          }

          setSecondModal({
            visible: true,
            title: t('All Parcels Scanned Successfully!'),
            message: t(res?.remaining_item_message) || '',
            hint: isSignatureAllowed ? t('GIVE SCANNER TO CUSTOMER') : undefined,
            hintAtTop: isSignatureAllowed,
            image: isSignatureAllowed
              ? Images.DriverConfirmCustomerImage
              : undefined,
            buttons,
            color:
              effectiveType === 'outbound_scan' ? Colors.primary : Colors.green,
          });
        } else {
          clearDeliveryLabelSelection();
          setSecondModal({
            visible: true,
            title: t('There are Parcels Remaining'),
            message: t(res?.remaining_item_message),
            buttons: [
              {
                text: t('No Parcel'),
                type: 'secondary',
                onPress: () => {
                  setSecondModal((prev: any) => ({ ...prev, visible: false }));
                  navigation.navigate('Details', {
                    type: 'scanner_noparcel',
                    item: itemsData,
                  });
                },
              },
              {
                text:
                  source === 'filter' || isManualDirectVerify
                    ? t('Next')
                    : t('Open Scanner'),
                type: 'primary',
                onPress: () => {
                  setSecondModal((prev: any) => ({ ...prev, visible: false }));
                  setSelectPlace(null);
                  setDescription('');
                  setCommentError('');
                },
              },
            ],
            color: Colors.yellow,
          });
        }
      } else if (isSignatureAllowed) {
        setSecondModal({
          visible: true,
          title: t('Confirm Delivery'),
          message: t(
            'Delivery completed. Please provide your signature to confirm successful handover.',
          ),
          hint: t('GIVE SCANNER TO CUSTOMER'),
          hintAtTop: true,
          image: Images.DriverConfirmCustomerImage,
          buttons: [
            {
              text: bezorgd
                ? t('Next')
                : productDamageList?.length > 0
                  ? t('Go to overview')
                  : t('Signature'),
              type: 'primary',
              onPress: () => {
                setSecondModal((prev: any) => ({ ...prev, visible: false }));
                openSignatureFlow(savedDeliveryLabel);
              },
            },
          ],
          color: Colors.green,
        });
      } else {
        clearDeliveryLabelSelection();
      }
    } catch (error) {
      setCommentError(ErrorHandle(error).message || t('Something went wrong'));
      setToast({
        top: 45,
        text: ErrorHandle(error).message,
        type: 'error',
        visible: true,
      });
    } finally {
      setCommentLoader(false);
      if (skipComment) setIsLoading(false);
    }
  }, [
    SelectCurrentDeliveryLabel,
    EffectiveDeliveryLabel,
    PinnedDeliveryLabel,
    selectDamageData,
    description,
    deliveryLocation,
    houseNumber,
    deliveryCoords,
    isLocationRequired,
    isHouseNumberRequired,
    selectPlace,
    UserData,
    slideType,
    GloblyTypeSlide,
    AllDeliveyLabel,
    resolveDeliveryLabel,
    parcelVerifySession.deliveryLabel,
    parcelVerifySession.damageData,
    setSessionDeliveryLabel,
    itemsData,
    productDamageList,
    parcelDamageSelections,
    conformationModal?.ProductItem,
    allSelectImage,
    clearDeliveryLabelSelection,
    softClearDeliveryLabelUi,
    onSuccess,
    addImageOrCommentFun,
    queueProofImagesOnly,
    handleGoToListPage,
    navigation,
    source,
    isManualDirectVerify,
    t,
    setToast,
    ErrorHandle,
    setDeliveyDataSave,
    setPickUpDataSave,
    openSignatureFlow,
  ]);

  commentFunRef.current = commentFun;

  const closeSignatureFlow = useCallback(() => {
    signatureLabelRef.current = null;
    setShowSig(false);
    clearDeliveryLabelSelection();
  }, [clearDeliveryLabelSelection]);

  const handleSignatureCameraPress = useCallback(() => {
    deliveryTypeRef.current = true;
    setShowSig(false);
    lockParcelCameraCallback();
    lockCameraProofBinding(responseOrderData ?? itemsData);
    const setData = async (data: any[]) => {
      try {
        if (data?.length) {
          queueCameraProofImages(data, 'signature_camera_done');
        }
        reopenSignatureAfterCamera(data);
      } finally {
        unlockParcelCameraCallback();
      }
    };
    setLatestDeliveryCameraSetData(setData);
    setDeliveyDataSave({
      Data: responseOrderData ?? itemsData,
      selectReason: resolveDeliveryLabel(),
      setData,
      type: true,
    });
    navigation.navigate('Camera');
  }, [
    resolveDeliveryLabel,
    navigation,
    reopenSignatureAfterCamera,
    responseOrderData,
    itemsData,
    setDeliveyDataSave,
    lockCameraProofBinding,
    queueCameraProofImages,
  ]);

  const handleSelectDamage = useCallback(
    (item: any) => {
      setselectDamageData(item);
      setSessionDamageData(item);
      setCommentError('');
    },
    [setselectDamageData, setSessionDamageData],
  );

  // After Camera → Filter focus wipe, restore label from global pin.
  useEffect(() => {
    if (!isFocused) return;
    if (!comment && !showSig) return;
    const snap =
      EffectiveDeliveryLabel ??
      PinnedDeliveryLabel ??
      getActiveVerifyDeliveryLabel() ??
      deliveryLabelSnapshotRef.current ??
      lockedDeliveryLabel ??
      pendingDeliveryLabelRef.current ??
      getRememberedDeliveryLabel();
    // Restore only an actual label object. Never synthesize the required flag
    // from a ref, because that ref may outlive the scan that selected it.
    if (snap == null) return;
    setSelectCurrentDeliveryLabel(snap);
    setSessionDeliveryLabel(snap);
    setLockedDeliveryLabel(snap);
    deliveryLabelSnapshotRef.current = snap;
    setActiveVerifyDeliveryLabel(snap);
  }, [
    isFocused,
    comment,
    showSig,
    lockedDeliveryLabel,
    EffectiveDeliveryLabel,
    PinnedDeliveryLabel,
    setSelectCurrentDeliveryLabel,
    setSessionDeliveryLabel,
  ]);

  // Only the focused screen may register camera callbacks (Scanner pattern).
  // While Camera is open, lock prevents Filter/Details from stealing DeliveyDataSave.
  useEffect(() => {
    if (!isFocused || isParcelCameraCallbackLocked()) {
      return;
    }

    const pickupSetData = async (data: any[]) => {
      if (data?.length > 0) {
        // Fallback only — prefer locked binding from explicit open handlers.
        if (!cameraProofBindingRef.current) {
          lockCameraProofBinding(responseOrderData ?? itemsData);
        }
        setAllSelectImage(data);
        queueCameraProofImages(data, 'pickup_camera_done');
        if (slideType === 'ready_for_pickup') {
          setComment(false);
          const scanData =
            pendingPickupScanRef.current ?? pickupPlannedSheetOpen.scanPayload;
          if (scanData) {
            await statusUpdateFun(scanData, true);
          }
        } else {
          setComment(true);
        }
      }
    };
    setLatestPickupCameraSetData(pickupSetData);
    setPickUpDataSave({ setData: pickupSetData });

    const deliverySetData = async (data: any[]) => {
      if (!data?.length) return;
      if (!cameraProofBindingRef.current) {
        lockCameraProofBinding(responseOrderData ?? itemsData);
      }
      setAllSelectImage(data);
      if (!deliveryTypeRef.current) {
        queueCameraProofImages(data, 'camera_done');
        const label =
          getActiveVerifyDeliveryLabel() ??
          deliveryLabelSnapshotRef.current ??
          lockedDeliveryLabel ??
          pendingDeliveryLabelRef.current ??
          getRememberedDeliveryLabel() ??
          parcelVerifySession.deliveryLabel;
        if (label != null) {
          persistDeliveryLabel(label);
        }
        const damage = selectDamageDataRef.current ?? selectDamageData;
        if (isBezorgdDeliveryLabel(label)) {
          setBezorgdFlow(true);
          setComment(false);
          setShowSig(false);
          void commentFunRef.current({ skipComment: true });
        } else if (shouldSkipCommentAfterCamera(label, damage)) {
          setComment(false);
        } else {
          setComment(true);
        }
        setShowSig(false);
      } else {
        queueCameraProofImages(data, 'signature_camera_done');
        reopenSignatureAfterCamera(data);
      }
    };
    // Do not overwrite latest camera callback while Camera is open (lock).
    if (!isParcelCameraCallbackLocked()) {
      setLatestDeliveryCameraSetData(deliverySetData);
      setDeliveyDataSave({
        setData: deliverySetData,
        type: deliveryTypeRef.current,
      });
    }

    return () => {
      if (signatureReopenTimerRef.current) {
        clearTimeout(signatureReopenTimerRef.current);
      }
    };
  }, [
    isFocused,
    selectDamageData?.id,
    parcelVerifySession.deliveryLabel?.id,
    lockedDeliveryLabel?.id,
    reopenSignatureAfterCamera,
    setDeliveyDataSave,
    setPickUpDataSave,
    lockCameraProofBinding,
    queueCameraProofImages,
    responseOrderData,
    itemsData,
    persistDeliveryLabel,
    slideType,
  ]);

  return {
    isLoading,
    itemsData,
    responseOrderData,
    productDamageList,
    showDeliveryLabelList,
    conformationModal,
    evetyTimeShowDeliveryLabelList,
    pickupPlannedSheetOpen,
    verifyErrorSheet,
    closeVerifyErrorSheet: () => {
      setVerifyErrorSheet({ visible: false, message: '' });
      unlockScanner?.();
    },
    alertModalOpen,
    comment,
    description,
    commentError,
    commentLoader,
    deliveryLocation,
    setDeliveryLocation,
    setDeliveryCoords,
    isLocationRequired,
    houseNumber,
    setHouseNumber,
    isHouseNumberRequired,
    showSig,
    bezorgdFlow,
    signatureLoader,
    secondModal,
    allDeliveyLabel: AllDeliveyLabel,
    allDamageListReason: AllDamageListReason,
    effectiveDeliveryLabel,
    selectDamageData,
    isCommentOptional,
    userData: UserData,
    parcelDamageSelections,
    setParcelDamageSelections,
    startVerify,
    closeConformationModal,
    handlePickupWithPhoto,
    handlePickupNextScan,
    closePickupPlannedSheet,
    closeDeliveryLabelModal,
    handleSelectDeliveryLabel,
    openCameraProofAfterLabelSelect,
    setDescription,
    setComment,
    setAlerModalOpen,
    commentFun,
    customerSignatureFun,
    handleSignatureCameraPress,
    handleSelectDamage,
    setselectDamageData,
    setSecondModal,
    setShowSig,
    closeSignatureFlow,
    setEvetyTimeShowDeliveryLabelList,
  };
}
