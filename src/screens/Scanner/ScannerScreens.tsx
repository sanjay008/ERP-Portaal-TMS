import apiConstants from "@/src/api/apiConstants";
import { Images } from "@/src/assets/images";
import { useBottomTabBarSpacing } from "@/src/bottomTabs/BottomTabBarSpacingContext";
import AnimatedModal from "@/src/components/AnimatedModal";
import CameraPermissionSheet from "@/src/components/CameraPermissionSheet";
import ConformationModal from "@/src/components/ConformationModal";
import DeliveryExtraFields from "@/src/components/DeliveryExtraFields";
import GlassIconButton from "@/src/components/GlassIconButton";
import { useErrorHandle } from "@/src/components/ErrorHandle";
import { goBackOrPopTo } from "@/src/components/goBackOrPopTo";
import InvalidQRModal from "@/src/components/InvalidQRModal";
import Loader from "@/src/components/loading";
import LoadingModal from "@/src/components/LoadingModal";
import NoParcelModal from "@/src/components/NoParcelModal";
import PickUpBox from "@/src/components/PickUpBox";
import PickupLabelSheet from "@/src/components/PickupLabelSheet";
import PickupPlannedSheet from "@/src/components/PickupPlannedSheet";
import ScannerInfoModal from "@/src/components/ScannerInfoModal";
import SecondCustomModal from "@/src/components/SecondCustomModal";
import SignatureModal from "@/src/components/SignatureModal";
import ValidationError, { mergedFieldError } from "@/src/components/ValidationError";
import VerifyErrorSheet from "@/src/components/VerifyErrorSheet";
import { GlobalContextData } from "@/src/context/GlobalContext";
import {
  clearRememberedDeliveryLabel,
  getRememberedDeliveryLabel,
  setLatestDeliveryCameraSetData,
  setLatestPickupCameraSetData,
  useParcelVerifySession,
} from "@/src/context/ParcelVerifySessionContext";
import { DropboxContext } from "@/src/context/UploadProider";
import { useAdditionalAddressScanner } from "@/src/hooks/useAdditionalAddressScanner";
import {
  openAppSettings,
  recheckCameraAccess,
  resolveCameraAccess,
  retryCameraPermission,
  type CameraAccessStatus,
} from "@/src/hooks/useCameraPermission";
import { OPHALEN_PICKUP_LABEL_ID } from "@/src/utils/additionalAddressPickup";
import ApiService from "@/src/utils/Apiservice";
import { Colors } from "@/src/utils/colors.js";
import {
  buildDeliveryExtraFormFields,
  ensureDeliveryCoords,
  type DeliveryCoords,
} from "@/src/utils/deliveryExtraFields";
import {
  buildIsDamagePayload,
  initParcelDamageSelections,
  moreParcelsTitle,
  type ParcelDamageSelectionMap,
} from "@/src/utils/deliveryMultiParcel";
import {
  appendDeviceMetaToFormData,
  withDeviceMeta,
} from "@/src/utils/deviceMeta";
import {
  LIVE_LOCATION_REASON,
  pingDriverLiveLocation,
  roleNeedsScanLocation,
} from "@/src/utils/driverLocationApi";
import {
  appendBoundProofToQueue,
  buildCameraProofBinding,
  type CameraProofBinding,
} from "@/src/utils/localUploadQueue";
import { isDeliveryOrder } from "@/src/utils/orderStatus";
import {
  buildAcceptanceSummaryModal,
  buildBezorgdDeclarationModal,
  buildGiveScannerToDriverModal,
} from "@/src/utils/parcelAcceptanceFlow";
import {
  doesLabelRequireHouseNumber,
  doesLabelRequireLocation,
  doesLabelRequireSignature,
  getSignatureIsDelivery,
  isBezorgdDeliveryLabel,
  isSignatureAllowedAfterStatusUpdate,
  shouldSendDamageForDeliveryLabel,
  shouldShowDamageInCommentModal,
  shouldSkipCommentAfterCamera,
} from "@/src/utils/parcelCommentRules";
import {
  isParcelCameraCallbackLocked,
  lockParcelCameraCallback,
  unlockParcelCameraCallback,
} from "@/src/utils/parcelVerifyCameraReturn";
import {
  clearActiveVerifyDeliveryLabel,
  getActiveVerifyDeliveryLabel,
  setActiveVerifyDeliveryLabel,
} from "@/src/utils/parcelVerifyDeliveryLabelStore";
import {
  getPickupDropoffBlockText,
  getPickupDropoffScanBlock,
  isPickupDropoffType,
} from "@/src/utils/pickupDropoffScanGuard";
import {
  getMoreParcelsCountAfterScan,
  hasRemainingParcelsToDeliver,
} from "@/src/utils/pickupPlanned";
import {
  runParcelVerifyFlow,
  type DeliveryScanContinueContext,
} from "@/src/utils/runParcelVerifyFlow";
import {
  attachScanFreshCoordsToPayload,
  prefetchScanFreshLocation,
  SCAN_MAX_AGE_MS,
  setScanLocationRole,
} from "@/src/utils/scanFreshLocation";
import { buildScanInfo } from "@/src/utils/scanInfo";
import { isBlankSignatureData } from "@/src/utils/signatureValidation";
import { FONTS, height, ScanPlatFormId, width } from "@/src/utils/storeData";
import Ionicons from "@expo/vector-icons/Ionicons";
import BottomSheet, {
  BottomSheetFlatList
} from "@gorhom/bottom-sheet";
import CheckBox from '@react-native-community/checkbox';
import { useIsFocused } from "@react-navigation/native";
import axios from "axios";
import { Audio } from "expo-av";
import {
  CameraType,
  CameraView,
} from "expo-camera";
import { LinearGradient } from "expo-linear-gradient";
import { goBack } from "expo-router/build/global-state/routing";
import React, {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Animated,
  AppState,
  FlatList,
  Image,
  ImageBackground,
  InteractionManager,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  Vibration,
  View
} from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";
import ReAnimated, {
  Easing,
  FadeIn,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, Mask, Path, Rect } from "react-native-svg";
export default function ScannerScreens({ navigation, route }: any) {
  const { setSessionDeliveryLabel } = useParcelVerifySession();
  const {
    fun = () => { },
    type,
    item,
    is_scan = true,
    restrictedOrderId = null,
    aaFlow = "scanner",
  } = route?.params ?? {};
  const [ItemsData, setItemsData] = useState(item);
  const [isNoParcelFlow, setIsNoParcelFlow] = useState(false);
  const [showSig, setShowSig] = useState<boolean>(false);
  const [EvetyTimeShowDeliveryLabelList, setEvetyTimeShowDeliveryLabelList] = useState<boolean>(false);
  const [IsLoading, setIsLoading] = useState<boolean>(false);
  const [ConformationModalOpen, setConformationModal] = useState<any>({
    visible: false,
    title: "",
    Icon: "",
    LButtonText: "",
    RButtonText: "",
    RButtonColor: "",
    RButtonStyle: Object,
    LButtonStyle: Object,
    RButtonIcon: Object,
    LColor: "",
    RColor: "",
    Desctiption: "",
    onPress: "",
    personData: [],
    type: 1,
    ProductItem: [],
    bgColor: "",
    OrderData: null,
    stopData: null
  });
  const [SecondModal, setSecondModal] = useState<{
    visible: boolean;
    title: string;
    message: string;
    buttons: {
      text: string;
      type?: "primary" | "secondary";
      backgroundColor?: string;
      onPress?: () => void;
    }[];
    color?: string;
    hint?: string;
    image?: any;
  }>({
    visible: false,
    title: "",
    message: "",
    buttons: [],
    color: "",
  });
  const [refreshKey, setRefreshKey] = useState(0);
  const [cameraGranted, setCameraGranted] = useState(false);
  const [cameraPermissionSheet, setCameraPermissionSheet] = useState<{
    visible: boolean;
    reason: CameraAccessStatus | null;
  }>({ visible: false, reason: null });
  const [isCameraPermissionLoading, setIsCameraPermissionLoading] = useState(false);
  const [lastDetectedBarcode, setLastDetectedBarcode] = useState<string>("");
  const [flashEnabled, setFlashEnabled] = useState<boolean>(false);
  const [AllRecentScanData, setAllRecentScanData] = useState<number[]>([]);
  const [AllScanedData, setAllScanedData] = useState<object[]>([]);
  const [DataLoader, setDataLoader] = useState(false);
  const [Description, setDescrition] = useState<string>("");
  const [DeliveryLocation, setDeliveryLocation] = useState<string>("");
  const [HouseNumber, setHouseNumber] = useState<string>("");
  const [DeliveryCoordsState, setDeliveryCoordsState] = useState<DeliveryCoords>(null);
  const [Commenterror, setCommentError] = useState<string>("");
  const [descriptionFocused, setDescriptionFocused] = useState(false);
  const [SelectPlace, setSelectPlace] = useState<object | any>(null);
  const [comment, setComment] = useState<boolean | any>(false);
  const [commentPopupMounted, setCommentPopupMounted] = useState(false);
  const commentPopupProgress = useSharedValue(0);
  const commentPopupAnimationToken = useRef(0);
  const commentPopupVisibleRef = useRef(Boolean(comment));
  const [AllSelectImage, setAllSelectImage] = useState<any[]>([]);
  const [ProductDamageList, setProductDamageList] = useState<any[]>([]);
  const [AllSlideData, setAllSlideData] = useState([]);
  const [UpdateStatusHandle, setUpdateStatusHandle] = useState<null | boolean>(
    null
  );
  const [PickupPlannedSheetOpen, setPickupPlannedSheetOpen] = useState<{
    visible: boolean;
    orderData: any;
    scanPayload: any;
    errorMessage?: string | null;
    verifyApiData?: any;
  }>({ visible: false, orderData: null, scanPayload: null, errorMessage: null });
  const [verifyErrorSheet, setVerifyErrorSheet] = useState<{
    visible: boolean;
    message: string;
  }>({ visible: false, message: "" });
  const pendingPickupScanRef = useRef<any>(null);
  const pickupPlannedModalPendingRef = useRef(false);
  const pendingDeliveryLabelRef = useRef<any>(null);
  const deliveryLabelModalPendingRef = useRef(false);
  const pendingDeliveryContinueRef = useRef<DeliveryScanContinueContext | null>(
    null,
  );
  const deliveryMoreParcelsYesRef = useRef<(() => void) | null>(null);
  const deliveryMoreParcelsNoRef = useRef<(() => void) | null>(null);
  /** Yes/No "No" path — after comment → signature → goBack (skip No Parcel / Open Scanner). */
  const deliveryMoreParcelsNoPathRef = useRef(false);
  const proofQueuedFromCameraRef = useRef(false);
  const cameraProofBindingRef = useRef<CameraProofBinding | null>(null);
  const [parcelDamageSelections, setParcelDamageSelections] =
    useState<ParcelDamageSelectionMap>({});
  const [deliveryContinuePending, setDeliveryContinuePending] = useState(false);
  const [showQRError, setShowQRError] = useState(false);
  const [qrErrorMessage, setQrErrorMessage] = useState<string | null>(null);
  const [manualEntryOpen, setManualEntryOpen] = useState(false);
  const [manualOrderId, setManualOrderId] = useState("");
  const [manualItemId, setManualItemId] = useState("");
  const [CommentLoader, setCommentLoader] = useState<boolean>(false);
  const [Refreshcondition, setRefreshCondition] = useState(false);
  const animatedHeight = useRef(new Animated.Value(height)).current;
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [NoParcelModalVisible, setNoParcelModalVisible] = useState(false);
  const [NoParcelOptions, setNoParcelOptions] = useState<any[]>([]);
  const cameraRef = useRef<any>(null);
  const bottomSheetRef = useRef<BottomSheet>(null);
  const [ScannerModalOpen, setScannerModalOpen] = useState<{
    visible: boolean;
    InfoTitle?: string;
    type?: number;
    RText?: string;
    LText?: string;
    personData?: any;
    ProductItem?: any;
    OrderId?: number;
    delivery_btn?: any;
    onPress?: () => void;
    bgColor?: string;
    OrderData?: null | any;
  }>({
    visible: false,
    InfoTitle: "",
    type: 0,
    RText: "Take Photo",
    LText: "Cancel",
    personData: null,
    ProductItem: null,
    OrderId: 0,
    delivery_btn: null,
    onPress: undefined,
    bgColor: "",
    OrderData: null,
  });
  type AlertModalType = {
    visible: boolean;
    title: string;
    Description: string;
    LButtonText: string;
    RButtonText: string;
    Icon: any;
    RButtonStyle: object;
    RColor: string;
    LButtonStyle: object;
    LColor: string;
    onPress: () => void;
    RButtonIcon?: any;
    bgColor?: string | any;
  };
  const [GetConformationQuestion, setGetConformationQuestion] =
    useState<string>("");
  const [facing, setFacing] = useState<CameraType>("back");
  const {
    UserData,
    setToast,
    SelectCurrentDate,
    setSelectCurrentDate,
    PickUpDataSave,
    setPickUpDataSave,
    DeliveyDataSave,
    setDeliveyDataSave,
    GloblyTypeSlide,
    NoParcelItemIds,
    setNoParcelItemIds,
    SelectDeliveryReason,
    setSelectDeliveryReson,
    OrderDeliveryMapingLableOption,
    setOrderDeliveryMapingLableOption,
    NoParcelDetailsScreenEvent, setNoParcelDetailsScreenEvent,
    AllDeliveyLabel, setAllDeliveyLabel,
    PickupLabels,
    SelectCurrentDeliveryLabel, setSelectCurrentDeliveryLabel,
    EffectiveDeliveryLabel,
    PinnedDeliveryLabel,
    clearPinnedDeliveryLabel,
    AllDamageListReason, setAllDamageListReason,
    selectDamageData, setselectDamageData,
    CommentId, setCommentId,
    selectRegionData,
    activeShift,
  } = useContext(GlobalContextData);

  const selectCurrentDeliveryLabelRef = useRef<any>(null);

  const aa = useAdditionalAddressScanner({
    slideType: type,
    globalType: GloblyTypeSlide,
    flowType: aaFlow === "bulk" ? "bulk" : "scanner",
  });
  /** AA: pickup & next scan → label sheet → direct API (no photo/comment). */
  const aaDirectApiRef = useRef(false);

  useEffect(() => {
    selectCurrentDeliveryLabelRef.current = SelectCurrentDeliveryLabel;
  }, [SelectCurrentDeliveryLabel]);

  // Keep module pin hot when Scanner opens with a pinned delivery label.
  useEffect(() => {
    const label =
      SelectCurrentDeliveryLabel ??
      PinnedDeliveryLabel ??
      EffectiveDeliveryLabel;
    if (label != null) {
      setActiveVerifyDeliveryLabel(label);
      pendingDeliveryLabelRef.current = label;
      selectCurrentDeliveryLabelRef.current = label;
    }
  }, []);

  // Labels with their own required field (house number / location): Description is optional.
  const hasExtraFieldLabel =
    doesLabelRequireLocation(SelectCurrentDeliveryLabel) ||
    doesLabelRequireHouseNumber(SelectCurrentDeliveryLabel);

  const isCommentOptional =
    hasExtraFieldLabel ||
    (Number(ItemsData?.tmsstatus?.id ?? ItemsData?.status) === 4 &&
      (EffectiveDeliveryLabel ?? PinnedDeliveryLabel ?? SelectCurrentDeliveryLabel)?.id === 21 &&
      (selectDamageData?.id === 34 ||
        (ProductDamageList?.length > 0 &&
          ProductDamageList.every((parcel: any) => {
            const id = parcelDamageSelections[String(parcel?.id)];
            return Number(id) === 34;
          }))));

  useEffect(() => {
    if (!comment) return;
    if (!isDeliveryOrder(ItemsData) || !ProductDamageList?.length) return;
    setParcelDamageSelections((prev) =>
      initParcelDamageSelections(ProductDamageList, AllDamageListReason, prev),
    );
  }, [comment, ProductDamageList, AllDamageListReason, ItemsData]);

  const finishCommentPopupHide = useCallback((animationToken: number) => {
    if (
      commentPopupAnimationToken.current === animationToken &&
      !commentPopupVisibleRef.current
    ) {
      setCommentPopupMounted(false);
    }
  }, []);

  useEffect(() => {
    commentPopupVisibleRef.current = Boolean(comment);
    const animationToken = ++commentPopupAnimationToken.current;

    if (comment) {
      setCommentPopupMounted(true);
      commentPopupProgress.value = withSpring(1, {
        damping: 20,
        stiffness: 220,
        mass: 0.8,
      });
      return;
    }

    if (commentPopupMounted) {
      commentPopupProgress.value = withTiming(
        0,
        { duration: 220, easing: Easing.out(Easing.quad) },
        (finished) => {
          if (finished) {
            runOnJS(finishCommentPopupHide)(animationToken);
          }
        },
      );
    }
  }, [comment, commentPopupMounted, commentPopupProgress, finishCommentPopupHide]);

  const commentPopupBackdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(commentPopupProgress.value, [0, 1], [0, 1]),
  }));
  const commentPopupCardStyle = useAnimatedStyle(() => ({
    opacity: interpolate(commentPopupProgress.value, [0, 1], [0, 1]),
    transform: [
      { translateY: interpolate(commentPopupProgress.value, [0, 1], [32, 0]) },
      { scale: interpolate(commentPopupProgress.value, [0, 1], [0.97, 1]) },
    ],
  }));

  const getSessionDeliveryLabel = useCallback(
    () =>
      pendingDeliveryLabelRef.current ??
      selectCurrentDeliveryLabelRef.current ??
      getActiveVerifyDeliveryLabel() ??
      EffectiveDeliveryLabel ??
      PinnedDeliveryLabel ??
      SelectCurrentDeliveryLabel ??
      getRememberedDeliveryLabel() ??
      null,
    [EffectiveDeliveryLabel, PinnedDeliveryLabel, SelectCurrentDeliveryLabel],
  );

  const { t } = useTranslation();
  const { ErrorHandle } = useErrorHandle();
  const [cameraKey, setCameraKey] = useState(1);
  const { top, bottom } = useSafeAreaInsets();
  const bottomTabBarSpace = useBottomTabBarSpacing(0);
  const cameraBottomClearance = Math.max(bottom, bottomTabBarSpace);
  const [cameraSurfaceSize, setCameraSurfaceSize] = useState({
    width: 0,
    height: 0,
  });

  const scanLayout = useMemo(() => {
    const surfaceW = cameraSurfaceSize.width;
    const surfaceH = cameraSurfaceSize.height;
    if (surfaceW <= 0 || surfaceH <= 0) {
      return null;
    }
    const visibleH = Math.max(0, surfaceH - cameraBottomClearance);
    const pillHeight = 38;
    const pillGap = 20;
    const topTorchPad = 16;
    const topReserved = topTorchPad + 48 + 12;
    const minFrameTop = topReserved + pillHeight + pillGap;
    const maxFrameForHeight = Math.max(
      180,
      visibleH - minFrameTop - 16,
    );
    const frameSize = Math.round(
      Math.max(180, Math.min(270, surfaceW - 64, maxFrameForHeight)),
    );
    const frameX = (surfaceW - frameSize) / 2;
    const centeredY = (visibleH - frameSize) / 2;
    const frameY = Math.max(
      topTorchPad + pillHeight + pillGap,
      Math.min(centeredY, visibleH - frameSize - 16),
    );
    const pillTop = Math.max(topTorchPad, frameY - pillHeight - pillGap);
    return {
      surfaceW,
      surfaceH,
      frameSize,
      frameX,
      frameY,
      pillTop,
    };
  }, [cameraSurfaceSize.width, cameraSurfaceSize.height, cameraBottomClearance]);
  const [SignatureLoader, setSignatureLoader] = useState<boolean>(false);
  const [ShowDeliveryLabelList, setShowDeliveryLabelList] = useState(0);
  const [DropBoxUploadImageData, setDropBoxUploadImageData] = useState<any[]>([]);
  const [ImageStoreLoader, setImageStoreLoader] = useState<boolean>(false);
  const [QRData,setQRData] = useState<any>(null);
  const [CommentStep, setCommentStep] = useState<number>(1);
  const [ReposonseOrderData, setResponseOrderData] = useState<any>(null);
  const [AlertModalOpen, setAlerModalOpen] = useState<AlertModalType>({
    visible: false,
    title: "",
    Description: "",
    LButtonText: "",
    RButtonText: "",
    Icon: null,
    RButtonStyle: {},
    RColor: Colors.white,
    LButtonStyle: {},
    LColor: Colors.black,
    onPress: () => { },
  });
  const beepSoundRef = useRef<Audio.Sound | null>(null);
  const beepLoadPromiseRef = useRef<Promise<Audio.Sound | null> | null>(null);
  const isBeepUnmountedRef = useRef(false);

  const loadBeepSound = useCallback(async (): Promise<Audio.Sound | null> => {
    if (isBeepUnmountedRef.current) return null;
    if (beepSoundRef.current) return beepSoundRef.current;
    if (beepLoadPromiseRef.current) return beepLoadPromiseRef.current;

    const loadPromise = (async () => {
      try {
        const { sound } = await Audio.Sound.createAsync(Images.ScannerSound);
        if (isBeepUnmountedRef.current) {
          await sound.unloadAsync().catch(() => undefined);
          return null;
        }
        beepSoundRef.current = sound;
        return sound;
      } catch {
        return null;
      } finally {
        beepLoadPromiseRef.current = null;
      }
    })();

    beepLoadPromiseRef.current = loadPromise;
    return loadPromise;
  }, []);

  useEffect(() => {
    isBeepUnmountedRef.current = false;
    void loadBeepSound();

    return () => {
      isBeepUnmountedRef.current = true;
      const loadedSound = beepSoundRef.current;
      beepSoundRef.current = null;
      if (loadedSound) {
        void loadedSound.unloadAsync().catch(() => undefined);
      }
    };
  }, [loadBeepSound]);

  const playBeep = useCallback(async () => {
    const sound = beepSoundRef.current ?? (await loadBeepSound());
    if (!sound || isBeepUnmountedRef.current) return;
    try {
      await sound.replayAsync();
    } catch {
      if (beepSoundRef.current === sound) {
        beepSoundRef.current = null;
      }
      await sound.unloadAsync().catch(() => undefined);
      const freshSound = await loadBeepSound();
      if (freshSound && !isBeepUnmountedRef.current) {
        await freshSound.replayAsync().catch(() => undefined);
      }
    }
  }, [loadBeepSound]);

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
    if (!isDeliveryOrder(ItemsData) || !doesLabelRequireSignature(fullLabel)) {
      return;
    }
    signatureLabelRef.current = fullLabel ?? null;
    setShowSig(true);
  }, [AllDeliveyLabel, ItemsData]);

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

  const { setAccessToken,
    AccessToken,
    RefreshToken,
    ClientId,
    ClientSecret,
    LocalImagesUploadbeforeData, setLocalImagesUploadbeforeData,
    DropBoxUploadImageDataQues, setDropBoxUploadImageDataQues
  } = useContext(DropboxContext);

  const clearProofSession = useCallback(() => {
    proofQueuedFromCameraRef.current = false;
    cameraProofBindingRef.current = null;
    setAllSelectImage([]);
  }, []);

  const lockCameraProofBinding = useCallback(
    (orderData?: any): CameraProofBinding | null => {
      const binding = buildCameraProofBinding({
        selectPlace: SelectPlace,
        orderData: orderData ?? ReposonseOrderData ?? ItemsData,
        itemsData: ItemsData,
      });
      cameraProofBindingRef.current = binding;
      proofQueuedFromCameraRef.current = false;
      if (!binding && __DEV__) {
        console.warn("[ProofBind] Scanner failed to lock order_id before Camera");
      }
      return binding;
    },
    [SelectPlace, ReposonseOrderData, ItemsData],
  );

  const queueCameraProofImages = useCallback(
    (data: unknown, source: string): boolean => {
      if (proofQueuedFromCameraRef.current) {
        return true;
      }
      const queued = appendBoundProofToQueue(
        setLocalImagesUploadbeforeData,
        cameraProofBindingRef.current,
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

  const Focused = useIsFocused();

  // pickup_dropoff: scanner stays closed unless trip is on AND location is on.
  useEffect(() => {
    if (!Focused || !isPickupDropoffType(GloblyTypeSlide)) return;
    let cancelled = false;
    (async () => {
      const block = await getPickupDropoffScanBlock(
        activeShift,
        UserData,
        route?.params?.region_id ?? selectRegionData?.id,
      );
      if (cancelled || !block) return;
      setToast({
        top: 45,
        text: getPickupDropoffBlockText(block, t),
        type: "error",
        visible: true,
      });
      navigation.goBack();
    })();
    return () => {
      cancelled = true;
    };
  }, [
    Focused,
    GloblyTypeSlide,
    activeShift,
    UserData,
    route?.params?.region_id,
    selectRegionData?.id,
  ]);

  const isAnyScannerModalOpen =
    ConformationModalOpen?.visible ||
    SecondModal?.visible ||
    ScannerModalOpen?.visible ||
    NoParcelModalVisible ||
    AlertModalOpen?.visible ||
    EvetyTimeShowDeliveryLabelList ||
    PickupPlannedSheetOpen?.visible ||
    deliveryContinuePending;

  const [isVerifyingScan, setIsVerifyingScan] = useState(false);
  const isVerifyingScanRef = useRef(false);
  const [showScanLoader, setShowScanLoader] = useState(false);
  const scanLoaderTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scanLoaderGenRef = useRef(0);
  const SCAN_LOADER_DELAY_MS = 400;

  const isScannerBlockedByModal =
    isAnyScannerModalOpen ||
    showSig ||
    comment ||
    showQRError ||
    manualEntryOpen;

  const isScannerBlockedByModalRef = useRef(false);
  isScannerBlockedByModalRef.current =
    isScannerBlockedByModal ||
    deliveryLabelModalPendingRef.current ||
    pickupPlannedModalPendingRef.current;

  const shouldPauseCameraPreview = isAnyScannerModalOpen;

  const wasCameraPausedByOverlayRef = useRef(false);
  const lastDetectedBarcodeRef = useRef("");
  /** item_ids that already completed status_update — never re-verify these */
  const completedItemIdsRef = useRef<Set<string>>(new Set());
  /**
   * Toggles native barcode callback to reset Expo's "already seen" QR cache
   * without remounting CameraView (remount = black screen).
   */
  const [barcodePipelineActive, setBarcodePipelineActive] = useState(true);

  const restartScannerPreview = useCallback(() => {
    lastDetectedBarcodeRef.current = "";
    setLastDetectedBarcode("");
    setTimeout(async () => {
      try {
        if (cameraRef.current?.resumePreview) {
          await cameraRef.current.resumePreview();
          return;
        }
      } catch (error) {
      }
      setCameraKey((prev) => prev + 1);
    }, 400);
  }, []);

  /** Ready for next parcel: clear locks + reset barcode pipeline (no black screen). */
  const readyForNextParcelScan = useCallback(() => {
    isVerifyingScanRef.current = false;
    setIsVerifyingScan(false);
    lastDetectedBarcodeRef.current = "";
    setLastDetectedBarcode("");
    wasCameraPausedByOverlayRef.current = false;
    try {
      cameraRef.current?.resumePreview?.();
    } catch {
      // ignore
    }
    // Brief off→on resets Expo barcode dedupe so the next parcel fires on 1st present
    setBarcodePipelineActive(false);
    requestAnimationFrame(() => {
      setBarcodePipelineActive(true);
    });
  }, []);

  const unlockScanner = useCallback(() => {
    isVerifyingScanRef.current = false;
    setIsVerifyingScan(false);
    lastDetectedBarcodeRef.current = "";
    setLastDetectedBarcode("");
  }, []);

  const closeConformationModalAndUnlockScan = useCallback(() => {
    setConformationModal((prev: any) => ({ ...prev, visible: false }));
    readyForNextParcelScan();
  }, [readyForNextParcelScan]);

  const closePickupPlannedSheetAndUnlockScan = useCallback(() => {
    pickupPlannedModalPendingRef.current = false;
    setPickupPlannedSheetOpen({
      visible: false,
      orderData: null,
      scanPayload: null,
      errorMessage: null,
    });
    pendingPickupScanRef.current = null;
    setIsVerifyingScan(false);
    isVerifyingScanRef.current = false;
    lastDetectedBarcodeRef.current = "";
    setLastDetectedBarcode("");
    restartScannerPreview();
  }, [restartScannerPreview]);

  const closePickupPlannedSheetAndGoBack = useCallback(() => {
    pickupPlannedModalPendingRef.current = false;
    setPickupPlannedSheetOpen({
      visible: false,
      orderData: null,
      scanPayload: null,
      errorMessage: null,
    });
    pendingPickupScanRef.current = null;
    setIsVerifyingScan(false);
    isVerifyingScanRef.current = false;
    goBack();
  }, []);

  const clearDeliveryLabelSelection = useCallback(() => {
    pendingDeliveryLabelRef.current = null;
    selectCurrentDeliveryLabelRef.current = null;
    setSelectCurrentDeliveryLabel(null);
    setSessionDeliveryLabel(null);
    clearPinnedDeliveryLabel?.();
    clearRememberedDeliveryLabel();
    clearActiveVerifyDeliveryLabel();
  }, [
    clearPinnedDeliveryLabel,
    setSelectCurrentDeliveryLabel,
    setSessionDeliveryLabel,
  ]);

  const closeDeliveryLabelModalAndUnlockScan = useCallback(() => {
    deliveryLabelModalPendingRef.current = false;
    setEvetyTimeShowDeliveryLabelList(false);
    setIsVerifyingScan(false);
    isVerifyingScanRef.current = false;
    lastDetectedBarcodeRef.current = "";
    setLastDetectedBarcode("");
    restartScannerPreview();
  }, [restartScannerPreview]);

  const openDeliveryCameraProof = useCallback(
    (sessionLabel?: any, orderData?: any) => {
      const selectedLabel =
        sessionLabel ??
        pendingDeliveryLabelRef.current ??
        selectCurrentDeliveryLabelRef.current ??
        SelectCurrentDeliveryLabel;

      setAlerModalOpen({
        visible: true,
        title: t("Camera"),
        Description: t("You have to take a picture for proof?"),
        LButtonText: t("Cancel"),
        RButtonText: t("Camera"),
        Icon: Images.UploadPhoto,
        RButtonStyle: Colors.primary,
        RColor: Colors.white,
        LButtonStyle: Colors.gray,
        LColor: Colors.black,
        onPress: () => {
          deliveryTypeRef.current = false;
          lockParcelCameraCallback();
          lockCameraProofBinding(orderData ?? ItemsData);
          const setData = async (data: any[]) => {
            try {
              if (data?.length > 0) {
                setAllSelectImage(data);
                queueCameraProofImages(data, "camera_done");
                setParcelDamageSelections((prev) =>
                  initParcelDamageSelections(
                    ProductDamageList,
                    AllDamageListReason,
                    prev,
                  ),
                );
                if (isBezorgdDeliveryLabel(selectedLabel)) {
                  setBezorgdFlow(true);
                  setComment(false);
                  setShowSig(false);
                  void commentFunRef.current({ skipComment: true });
                } else if (shouldSkipCommentAfterCamera(selectedLabel, selectDamageData)) {
                  setComment(false);
                } else {
                  setComment(true);
                }
              }
            } finally {
              unlockParcelCameraCallback();
            }
          };
          setLatestDeliveryCameraSetData(setData);
          setDeliveyDataSave({
            Data: orderData ?? ItemsData,
            selectReason: selectedLabel,
            setData,
            type: false,
          });
          navigation.navigate("Camera");
          setAlerModalOpen((prev) => ({ ...prev, visible: false }));
        },
      });
    },
    [
      AllDamageListReason,
      ItemsData,
      ProductDamageList,
      lockCameraProofBinding,
      navigation,
      queueCameraProofImages,
      SelectCurrentDeliveryLabel,
      selectDamageData,
      setDeliveyDataSave,
      t,
    ],
  );

  const showDeliveryMoreParcelsModal = useCallback(
    (ctx: DeliveryScanContinueContext) => {
      pendingDeliveryContinueRef.current = ctx;

      if (ctx.moreCount <= 0) {
        setDeliveryContinuePending(false);
        openDeliveryCameraProof(ctx.sessionLabel, ctx.orderData);
        return;
      }

      setDeliveryContinuePending(true);
      setSecondModal({
        visible: true,
        title: moreParcelsTitle(ctx.moreCount, t),
        message: "",
        color: Colors.transparant,
        buttons: [
          {
            text: t("No"),
            type: "secondary",
            backgroundColor: Colors.red,
            onPress: () => {
              deliveryMoreParcelsNoRef.current?.();
            },
          },
          {
            text: t("Yes"),
            type: "primary",
            backgroundColor: Colors.green,
            onPress: () => {
              deliveryMoreParcelsYesRef.current?.();
            },
          },
        ],
      });
    },
    [openDeliveryCameraProof, t],
  );

  const onDeliveryLabeledParcelReady = useCallback(
    (ctx: DeliveryScanContinueContext) => {
      showDeliveryMoreParcelsModal(ctx);
    },
    [showDeliveryMoreParcelsModal],
  );

  const openCameraProofAfterLabelSelect = useCallback(() => {
    deliveryLabelModalPendingRef.current = false;
    setEvetyTimeShowDeliveryLabelList(false);
    const selectedLabel =
      pendingDeliveryLabelRef.current ??
      selectCurrentDeliveryLabelRef.current ??
      SelectCurrentDeliveryLabel;

    const scanPayload = SelectPlace;
    const moreCount =
      scanPayload?.item_id != null
        ? getMoreParcelsCountAfterScan(ItemsData, null, scanPayload.item_id)
        : 0;

    if (
      isDeliveryOrder(ItemsData) &&
      scanPayload?.item_id != null &&
      moreCount > 0
    ) {
      showDeliveryMoreParcelsModal({
        data: scanPayload,
        orderData: ItemsData,
        verifyData: null,
        sessionLabel: selectedLabel,
        moreCount,
      });
      return;
    }

    openDeliveryCameraProof(selectedLabel, ItemsData);
  }, [
    ItemsData,
    SelectCurrentDeliveryLabel,
    SelectPlace,
    openDeliveryCameraProof,
    showDeliveryMoreParcelsModal,
  ]);

  useEffect(() => {
    if (!Focused) {
      wasCameraPausedByOverlayRef.current = false;
      return;
    }

    // Keep camera live under modals — do not pause/remount (black screen / missed scans).
    if (shouldPauseCameraPreview) return;
    wasCameraPausedByOverlayRef.current = false;
  }, [shouldPauseCameraPreview, Focused]);


  useEffect(() => {
    if (isScannerBlockedByModal) return;
    if (isVerifyingScanRef.current) return;
    lastDetectedBarcodeRef.current = "";
    setLastDetectedBarcode("");
  }, [isScannerBlockedByModal]);

  const handleCameraPermissionResult = useCallback((status: CameraAccessStatus) => {
    if (status === 'granted') {
      setCameraGranted(true);
      setCameraPermissionSheet({ visible: false, reason: null });
      return;
    }

    setCameraGranted(false);
    setCameraPermissionSheet({ visible: true, reason: status });
  }, []);

  const handleCameraPermissionPrimary = useCallback(async () => {
    setIsCameraPermissionLoading(true);
    try {
      if (cameraPermissionSheet.reason === 'blocked') {
        await openAppSettings();
        return;
      }

      const status = await retryCameraPermission();
      handleCameraPermissionResult(status);
    } finally {
      setIsCameraPermissionLoading(false);
    }
  }, [cameraPermissionSheet.reason, handleCameraPermissionResult]);

  const handleCameraPermissionSettings = useCallback(async () => {
    setIsCameraPermissionLoading(true);
    try {
      await openAppSettings();
    } finally {
      setIsCameraPermissionLoading(false);
    }
  }, []);

  const handleCameraPermissionCancel = useCallback(() => {
    setCameraPermissionSheet({ visible: false, reason: null });
    goBack();
  }, []);

  useEffect(() => {
    if (!Focused) return;

    let cancelled = false;
    (async () => {
      const status = await resolveCameraAccess();
      if (!cancelled) {
        handleCameraPermissionResult(status);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [Focused, handleCameraPermissionResult]);

  useEffect(() => {
    const role = UserData?.user?.role;
    if (!Focused || !roleNeedsScanLocation(role)) {
      return;
    }

    setScanLocationRole(role);

    let cancelled = false;
    let delayTimer: ReturnType<typeof setTimeout> | null = null;
    let keepWarmTimer: ReturnType<typeof setInterval> | null = null;

    const warm = () => {
      if (cancelled || AppState.currentState !== "active") {
        return;
      }
      prefetchScanFreshLocation();
    };

    const interaction = InteractionManager.runAfterInteractions(() => {
      delayTimer = setTimeout(warm, 400);
    });

    keepWarmTimer = setInterval(warm, SCAN_MAX_AGE_MS - 30 * 1000);

    const appStateSub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        warm();
      }
    });

    return () => {
      cancelled = true;
      interaction.cancel();
      if (delayTimer) {
        clearTimeout(delayTimer);
      }
      if (keepWarmTimer) {
        clearInterval(keepWarmTimer);
      }
      appStateSub.remove();
    };
  }, [Focused, UserData?.user?.role]);

  useEffect(() => {
    if (!cameraPermissionSheet.visible) return;

    const subscription = AppState.addEventListener('change', async (nextState) => {
      if (nextState !== 'active') return;

      const status = await recheckCameraAccess();
      handleCameraPermissionResult(status);
    });

    return () => subscription.remove();
  }, [cameraPermissionSheet.visible, handleCameraPermissionResult]);

  const handleSelectDeliveryLabel = (labelItem: any) => {
    pendingDeliveryLabelRef.current = labelItem;
    selectCurrentDeliveryLabelRef.current = labelItem;
    setSelectCurrentDeliveryLabel(labelItem);
  };
  useEffect(() => {
    const showListener = Keyboard.addListener("keyboardDidShow", (e) => {
      setKeyboardHeight(e.endCoordinates.height);
      Animated.timing(animatedHeight, {
        toValue: height - e.endCoordinates.height,
        duration: 200,
        useNativeDriver: false,
      }).start();
    });

    const hideListener = Keyboard.addListener("keyboardDidHide", () => {
      setKeyboardHeight(0);
      Animated.timing(animatedHeight, {
        toValue: height,
        duration: 200,
        useNativeDriver: false,
      }).start();
    });

    return () => {
      showListener.remove();
      hideListener.remove();
    };
  }, []);

  useEffect(() => {
    if (!Focused || isParcelCameraCallbackLocked()) {
      return;
    }

    const pickupSetData = async (data: any[]) => {
      if (data?.length > 0) {
        if (!cameraProofBindingRef.current) {
          lockCameraProofBinding(ReposonseOrderData ?? ItemsData);
        }
        setAllSelectImage(data);
        queueCameraProofImages(data, "pickup_camera_done");
        if (
          type === "ready_for_pickup" ||
          GloblyTypeSlide === "ready_for_pickup"
        ) {
          setComment(false);
          const scanData =
            pendingPickupScanRef.current ?? PickupPlannedSheetOpen.scanPayload;
          if (scanData) {
            await StatusUpdateFun(scanData, true);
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
        lockCameraProofBinding(ReposonseOrderData ?? ItemsData);
      }
      setAllSelectImage(data);
      if (!deliveryTypeRef.current) {
        queueCameraProofImages(data, "camera_done");
        const label =
          selectCurrentDeliveryLabelRef.current ?? SelectCurrentDeliveryLabel;
        if (isBezorgdDeliveryLabel(label)) {
          setBezorgdFlow(true);
          setComment(false);
          setShowSig(false);
          void commentFunRef.current({ skipComment: true });
        } else if (shouldSkipCommentAfterCamera(label, selectDamageData)) {
          setComment(false);
        } else {
          setComment(true);
        }
        setShowSig(false);
      } else {
        queueCameraProofImages(data, "signature_camera_done");
        reopenSignatureAfterCamera(data);
      }
    };
    setLatestDeliveryCameraSetData(deliverySetData);
    setDeliveyDataSave({
      setData: deliverySetData,
      type: deliveryTypeRef.current,
    });

    return () => {
      setPickUpDataSave(null);
      if (signatureReopenTimerRef.current) {
        clearTimeout(signatureReopenTimerRef.current);
      }
    };
  }, [
    Focused,
    SelectCurrentDeliveryLabel,
    selectDamageData,
    reopenSignatureAfterCamera,
    setPickUpDataSave,
    setDeliveyDataSave,
    lockCameraProofBinding,
    queueCameraProofImages,
    ReposonseOrderData,
    ItemsData,
    type,
    GloblyTypeSlide,
  ]);

  const onBarcodeScanned = useCallback(
    async ({ data, type }: { data: string; type: string }) => {
      if (!data) return;
      if (!barcodePipelineActive) return;
      if (isScannerBlockedByModalRef.current || isVerifyingScanRef.current) return;
      if (data === lastDetectedBarcodeRef.current) return;

      let parsedData: any;
      try {
        parsedData = JSON.parse(data);
      } catch {
        setQrErrorMessage(null);
        setShowQRError(true);
        setToast({
          top: 45,
          text: t("Invalid QR code format"),
          type: "error",
          visible: true,
        });
        return;
      }

      if (!parsedData?.item_id || !parsedData?.order_id) {
        setToast({
          top: 45,
          text: t("Invalid QR: Missing item or order ID"),
          type: "error",
          visible: true,
        });
        return;
      }

      const itemKey = String(parsedData.item_id);
      // Already status_updated in this scanner session — ignore (frees next parcel)
      if (completedItemIdsRef.current.has(itemKey)) {
        return;
      }

      lastDetectedBarcodeRef.current = data;
      setLastDetectedBarcode(data);
      isVerifyingScanRef.current = true;
      setIsVerifyingScan(true);
      // New scan must never inherit previous parcel photos / order binding.
      clearProofSession();

      try {
        console.log("QRDATa", parsedData);
        setQRData(parsedData);

        if (
          restrictedOrderId != null &&
          String(parsedData.order_id) !== String(restrictedOrderId)
        ) {
          setQrErrorMessage(
            t("Please scan the QR code for the current order only."),
          );
          setShowQRError(true);
          lastDetectedBarcodeRef.current = "";
          setLastDetectedBarcode("");
          return;
        }

        // AA: same order only; block duplicate parcel; wrong-order → Cancel/Reset
        if (aa.isAa) {
          const gate = aa.gateAaScan(parsedData);
          if (gate.reason === "duplicate") {
            setToast({
              top: 45,
              text: t("This parcel has already been scanned."),
              type: "error",
              visible: true,
            });
            lastDetectedBarcodeRef.current = "";
            setLastDetectedBarcode("");
            return;
          }
          if (gate.reason === "wrong_order") {
            setAlerModalOpen({
              visible: true,
              title: t("Wrong order"),
              Icon: null,
              LButtonText: t("Cancel"),
              RButtonText: t("Reset"),
              Description: t(
                "This parcel belongs to another order. Cancel to keep current scans, or Reset to start over.",
              ),
              onPress: () => {
                aa.clearAaSession();
                setAlerModalOpen((p) => ({ ...p, visible: false }));
                lastDetectedBarcodeRef.current = "";
                setLastDetectedBarcode("");
                restartScannerPreview();
              },
              LButtonStyle: Colors.Boxgray,
              RButtonStyle: Colors.primary,
              LColor: Colors.black,
              RColor: Colors.white,
            });
            lastDetectedBarcodeRef.current = "";
            setLastDetectedBarcode("");
            return;
          }
        }

        Vibration.vibrate(500);
        try {
          await playBeep();
        } catch (_) {
          // ignore audio errors
        }

        await QuestiongetApi(parsedData);
      } catch (error: any) {
        if (axios.isAxiosError(error)) {
          setQrErrorMessage(null);
          setShowQRError(true);
          setToast({
            top: 45,
            text: t(error?.response?.data?.message) ?? t(error?.message) ?? t("Invalid QR code format"),
            type: "error",
            visible: true,
          });
        } else {
          setToast({
            top: 45,
            text: ErrorHandle(error).message || t("Something went wrong"),
            type: "error",
            visible: true,
          });
        }
      } finally {
        requestAnimationFrame(() => {
          if (
            !isScannerBlockedByModalRef.current &&
            !deliveryLabelModalPendingRef.current &&
            !pickupPlannedModalPendingRef.current
          ) {
            unlockScanner();
          }
        });
      }
    },
    [barcodePipelineActive, playBeep, restrictedOrderId, t, unlockScanner, ErrorHandle]
  );

  const refreshCamera = () => {
    setTimeout(() => {
      setCameraKey(prev => prev + 1);
    }, 500);
  };

  useEffect(() => {
    if (Refreshcondition && Focused) {
      refreshCamera();
      setRefreshKey(prev => prev + 1);
      setRefreshCondition(false);
    }
  }, [Refreshcondition, Focused]);

  const QuestiongetApi = async (data: any) => {
    if (scanLoaderTimerRef.current) {
      clearTimeout(scanLoaderTimerRef.current);
      scanLoaderTimerRef.current = null;
    }

    const loaderGen = ++scanLoaderGenRef.current;
    scanLoaderTimerRef.current = setTimeout(() => {
      scanLoaderTimerRef.current = null;
      if (loaderGen !== scanLoaderGenRef.current) return;
      setShowScanLoader(true);
    }, SCAN_LOADER_DELAY_MS);

    try {
      await runParcelVerifyFlow(data, {
        userData: UserData,
        slideType: type ?? GloblyTypeSlide,
        routeSlideType: type,
        selectCurrentDate: SelectCurrentDate,
        isScanRoute: is_scan,
        source: 'scanner',
        t,
        errorHandle: ErrorHandle,
        navigation,
        globlyTypeSlide: GloblyTypeSlide,
        allDeliveyLabel: AllDeliveyLabel,
        allDamageListReason: AllDamageListReason,
        selectCurrentDeliveryLabel: SelectCurrentDeliveryLabel,
        selectDamageData: selectDamageData,
        setAllDeliveyLabel,
        setAllDamageListReason,
        setselectDamageData,
        setOrderDeliveryMapingLableOption,
        setItemsData,
        setShowDeliveryLabelList,
        setSelectPlace,
        setProductDamageList,
        setResponseOrderData,
        setConformationModal,
        setToast,
        setEvetyTimeShowDeliveryLabelList,
        setAlerModalOpen,
        setDeliveyDataSave,
        setAllSelectImage,
        setComment,
        setPickupPlannedSheetOpen: (value: any) => {
          // Support object or functional updater (same as React setState).
          if (typeof value === "function") {
            setPickupPlannedSheetOpen((prev: any) => {
              const next = value(prev);
              if (
                aa.isAa &&
                next?.visible &&
                next?.orderData &&
                next?.scanPayload?.item_id != null
              ) {
                aa.onAaVerifyOpenedPlannedSheet({
                  orderId:
                    next.orderData?.id ??
                    next.scanPayload?.order_id ??
                    "",
                  itemId: next.scanPayload.item_id,
                  orderData: next.orderData,
                  verifyApiData: next.verifyApiData ?? next.orderData,
                });
              }
              return next;
            });
            return;
          }
          setPickupPlannedSheetOpen(value);
          if (
            aa.isAa &&
            value?.visible &&
            value?.orderData &&
            value?.scanPayload?.item_id != null
          ) {
            aa.onAaVerifyOpenedPlannedSheet({
              orderId:
                value.orderData?.id ??
                value.scanPayload?.order_id ??
                "",
              itemId: value.scanPayload.item_id,
              orderData: value.orderData,
              verifyApiData: value.verifyApiData ?? value.orderData,
            });
          }
        },
        setVerifyErrorSheet,
        deliveryLabelModalPendingRef,
        pickupPlannedModalPendingRef,
        pendingPickupScanRef,
        deliveryTypeRef,
        statusUpdateFun: StatusUpdateFun,
        reversParcelFun: ReversParcelFun,
        getSessionDeliveryLabel,
        unlockScanner,
        selectRegionData,
        onDeliveryLabeledParcelReady,
      });
    } finally {
      if (scanLoaderTimerRef.current) {
        clearTimeout(scanLoaderTimerRef.current);
        scanLoaderTimerRef.current = null;
      }
      scanLoaderGenRef.current += 1;
      setShowScanLoader(false);
      // Always clear button/scan verifying lock after verify settles.
      // Modal/pickup sheet use isScannerBlockedByModal — do not leave isVerifyingScan stuck
      // (Enter QR Continue spinner stayed on forever).
      isVerifyingScanRef.current = false;
      setIsVerifyingScan(false);
    }
  };

  const ReversParcelFun = async (order_id = null, item_id = null) => {
    try {
      setIsLoading(true);
      const payload: any = {
        token: UserData?.user?.verify_token,
        role: UserData?.user?.role,
        relaties_id: UserData?.relaties?.id,
        user_id: UserData?.user?.id,
        item_id: item_id,
        order_id: order_id,
        type: type ?? GloblyTypeSlide,
        qr_data: JSON.stringify(QRData),
      };
      const res = await ApiService(apiConstants.revert_order_item_status, {
        customData: payload,
      });
  

      if (res?.status) {
        setToast({
          top: 45,
          text: t(res?.message) || t("Success to update status"),
          type: "success",
          visible: true,
        });
        setConformationModal((prev: any) => ({ ...prev, visible: false }));

        await GetScanedOrderDataLatestFun([
          ...AllRecentScanData,
          order_id,
        ]);
      } else {
        setToast({
          top: 45,
          text: t(res?.message) || t("Failed to update status"),
          type: "error",
          visible: true,
        });
      }
    } catch (error) {
      setToast({
        top: 45,
        text: ErrorHandle(error).message,
        type: "error",
        visible: true,
      });
    }
    finally {
      setIsLoading(false);

    }
  }

  const StatusUpdateFun = async (
    data: any,
    scan = false,
    is_driver_unloading = false,
    options?: { keepDeliveryLabel?: boolean; skipDamage?: boolean },
  ) => {
    if (!scan) return;
    setIsLoading(true);

    try {
      // CRITICAL: always use the Confirm/scan payload — never stale QRData state.
      // Mismatch (item_id A + qr_data item B) caused wrong/missing status updates.
      const scanPayload = data ?? QRData;
      if (scanPayload) {
        setQRData(scanPayload);
      }

      const payload: any = {
        token: UserData?.user?.verify_token,
        role: UserData?.user?.role,
        relaties_id: UserData?.relaties?.id,
        user_id: UserData?.user?.id,
        item_id: scanPayload?.item_id,
        order_id: scanPayload?.order_id,
        scan_info: buildScanInfo(scanPayload),
        platform: ScanPlatFormId,
        qr_data: JSON.stringify(scanPayload),
        type: type ?? GloblyTypeSlide,
        // Delivery label only for delivery-phase orders (status 4) — never on pickup
        ...(SelectCurrentDeliveryLabel != null &&
          GloblyTypeSlide == "pickup_dropoff" &&
          isDeliveryOrder(ItemsData) && {
          delivered_lable_id: SelectCurrentDeliveryLabel?.id,
        }),
      };
     
      if (is_driver_unloading) {
        payload.is_driver_unloading = 1;
      }

      if (
        !options?.skipDamage &&
        (GloblyTypeSlide === "pickup_dropoff" ||
          GloblyTypeSlide === "additional_address") &&
        selectDamageData &&
        shouldSendDamageForDeliveryLabel(SelectCurrentDeliveryLabel, ItemsData)
      ) {
        payload.is_damage = selectDamageData?.id;
      }

      if (!payload.item_id || !payload.order_id) {
        setToast({
          top: 45,
          text: t("Missing order details. Please rescan."),
          type: "error",
          visible: true,
        });
        return;
      }

      await attachScanFreshCoordsToPayload(payload, scanPayload);

      const res = await ApiService(apiConstants.status_update, {
        customData: await withDeviceMeta(payload),
      });
      if (res?.status) {
        if (!options?.keepDeliveryLabel) {
          clearDeliveryLabelSelection();
          deliveryLabelModalPendingRef.current = false;
          setEvetyTimeShowDeliveryLabelList(false);
        }
        fun?.();
        setAllRecentScanData((prev) =>
          prev.includes(data?.order_id) ? prev : [...prev, data?.order_id]
        );

        setConformationModal((prev: any) => ({ ...prev, visible: false }));
        if (scanPayload?.item_id != null) {
          completedItemIdsRef.current.add(String(scanPayload.item_id));
        }

        const isReadyForPickup =
          type === "ready_for_pickup" || GloblyTypeSlide === "ready_for_pickup";

        if (isReadyForPickup) {
          if (payload.latitude && payload.longitude) {
            void pingDriverLiveLocation(
              LIVE_LOCATION_REASON.SCAN_PARCEL,
              UserData,
              scanPayload?.order_id,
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
            title: t("Success"),
            message:
              t(res?.message) || t("Parcel scanned successfully"),
            buttons: [
              {
                text: t("New scan"),
                type: "primary",
                onPress: () => {
                  setSecondModal((p: any) => ({ ...p, visible: false }));
                  readyForNextParcelScan();
                },
              },
            ],
            color: Colors.green,
          });
        } else {
          readyForNextParcelScan();
        }

        await GetScanedOrderDataLatestFun([
          ...AllRecentScanData,
          scanPayload?.order_id ?? data?.order_id,
        ]);
      } else {
        setToast({
          top: 45,
          text: t(res?.message) || t("Failed to update status"),
          type: "error",
          visible: true,
        });
      }
    } catch (error) {
      setToast({
        top: 45,
        text: ErrorHandle(error).message,
        type: "error",
        visible: true,
      });
    } finally {
      setIsLoading(false);
    }
  };

  deliveryMoreParcelsYesRef.current = async () => {
    const ctx = pendingDeliveryContinueRef.current;
    deliveryMoreParcelsNoPathRef.current = false;
    setSecondModal((prev) => ({ ...prev, visible: false }));
    setDeliveryContinuePending(false);
    pendingDeliveryContinueRef.current = null;
    if (!ctx?.data) return;

    await StatusUpdateFun(ctx.data, true, false, {
      keepDeliveryLabel: true,
      skipDamage: true,
    });
  };

  deliveryMoreParcelsNoRef.current = () => {
    const ctx = pendingDeliveryContinueRef.current;
    deliveryMoreParcelsNoPathRef.current = true;
    setSecondModal((prev) => ({ ...prev, visible: false }));
    setDeliveryContinuePending(false);
    pendingDeliveryContinueRef.current = null;
    openDeliveryCameraProof(ctx?.sessionLabel, ctx?.orderData ?? ItemsData);
  };

  const handlePickupWithPhoto = useCallback(() => {
    // AA Bulk: no photo / no 4-option path.
    if (aa.isAaBulk) return;
    // AA: pickup with photo → labels → photo/comment per label (same as old Camera).
    if (aa.isAa) {
      aaDirectApiRef.current = false;
      pickupPlannedModalPendingRef.current = false;
      setPickupPlannedSheetOpen((prev) => ({ ...prev, visible: false }));
      pendingPickupScanRef.current = null;
      aa.openAaLabelSheet();
      return;
    }

    const scanData =
      pendingPickupScanRef.current ?? PickupPlannedSheetOpen.scanPayload;
    const isReadyForPickup =
      type === "ready_for_pickup" || GloblyTypeSlide === "ready_for_pickup";

    pickupPlannedModalPendingRef.current = false;
    setPickupPlannedSheetOpen((prev) => ({ ...prev, visible: false }));
    pendingPickupScanRef.current = null;
    lockParcelCameraCallback();
    lockCameraProofBinding(
      PickupPlannedSheetOpen.orderData ?? ReposonseOrderData ?? ItemsData,
    );
    const setData = async (data: any[]) => {
      try {
        if (data?.length > 0) {
          setAllSelectImage(data);
          queueCameraProofImages(data, "pickup_camera_done");
          if (isReadyForPickup) {
            setComment(false);
            if (scanData) {
              await StatusUpdateFun(scanData, true);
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
    navigation.navigate("Camera", { from: "Pickup" });
  }, [
    aa,
    navigation,
    setPickUpDataSave,
    lockCameraProofBinding,
    queueCameraProofImages,
    PickupPlannedSheetOpen.orderData,
    PickupPlannedSheetOpen.scanPayload,
    ReposonseOrderData,
    ItemsData,
    type,
    GloblyTypeSlide,
    StatusUpdateFun,
  ]);

  const handlePickupNextScan = useCallback(async () => {
    // AA Bulk: pickup & next scan → Ophalen API directly (no 4-option popup)
    // then continue scanning (scan → pickup → scan → pickup).
    if (aa.isAaBulk) {
      aa.freezeSubmitItemIds();
      aa.aaPendingLabelRef.current = { id: OPHALEN_PICKUP_LABEL_ID };
      aa.aaFlowKindRef.current = "ophalen";
      pickupPlannedModalPendingRef.current = false;
      setPickupPlannedSheetOpen((prev) => ({ ...prev, visible: false }));
      pendingPickupScanRef.current = null;
      setIsLoading(true);
      try {
        const res: any = await aa.submitAaOphalen(UserData, QRData);
        if (Boolean(res?.status)) {
          setToast({
            top: 45,
            text: t(res?.message || "Success"),
            type: "success",
            visible: true,
          });
          aa.clearAaSession();
          lastDetectedBarcodeRef.current = "";
          setLastDetectedBarcode("");
          restartScannerPreview();
        } else {
          setToast({
            top: 45,
            text: t(res?.message || "Something went wrong"),
            type: "error",
            visible: true,
          });
          restartScannerPreview();
        }
      } catch (error: any) {
        setToast({
          top: 45,
          text: ErrorHandle(error)?.message,
          type: "error",
          visible: true,
        });
        restartScannerPreview();
      } finally {
        setIsLoading(false);
      }
      return;
    }

    // AA scanner: pickup & next scan → labels → direct API (no photo/comment).
    // Continue scanning = next & new scan (session kept).
    if (aa.isAa) {
      aaDirectApiRef.current = true;
      pickupPlannedModalPendingRef.current = false;
      setPickupPlannedSheetOpen((prev) => ({ ...prev, visible: false }));
      pendingPickupScanRef.current = null;
      aa.openAaLabelSheet();
      return;
    }

    const scanData =
      pendingPickupScanRef.current ?? PickupPlannedSheetOpen.scanPayload;
    if (!scanData) return;

    pickupPlannedModalPendingRef.current = false;
    setPickupPlannedSheetOpen({
      visible: false,
      orderData: null,
      scanPayload: null,
      errorMessage: null,
    });
    pendingPickupScanRef.current = null;
    await StatusUpdateFun(scanData, true);
  }, [
    aa,
    UserData,
    QRData,
    t,
    ErrorHandle,
    restartScannerPreview,
    PickupPlannedSheetOpen.scanPayload,
    StatusUpdateFun,
  ]);

  const GetScanedOrderDataLatestFun = async (data: any) => {
    setDataLoader(true);
    const formData = new FormData();

    formData.append("token", UserData?.user?.verify_token);
    formData.append("user_id", UserData?.user?.id);
    formData.append("role", UserData?.user?.role);
    formData.append("relaties_id", UserData?.relaties?.id);
    formData.append("qr_data", JSON.stringify(QRData));

    data.forEach((id: any) => {

      formData.append("order_ids[]", id);
    });

    try {
      const response = await axios.post(
        apiConstants.getMultipleOrderData,
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );
      let res = response?.data;
      if (Boolean(res.status)) {
        setAllScanedData(res?.data || []);
        return 0;
      } else {
        setToast({
          top: 45,
          text: t(res?.message),
          type: "error",
          visible: true,
        });
      }
    } catch (error: any) {
      if (axios.isAxiosError(error)) {

      } else {
      }
      setToast({
        top: 45,
        text: ErrorHandle(error).message,
        type: "error",
        visible: true,
      });
    } finally {
      setDataLoader(false);
    }
  };

  const getSliderDataFun = async () => {
    setIsLoading(true);

    try {
      let res = await ApiService(apiConstants.get_AllSlideDataApi, {
        customData: {
          token: UserData?.user?.verify_token,
          role: UserData?.user?.role,
          relaties_id: UserData?.relaties?.id,
          user_id: UserData?.user?.id,
          qr_data: JSON.stringify(QRData),
        },
      });

      if (Boolean(res.status)) {
        const data = res?.data || [];

        setAllSlideData(data);
        if (GloblyTypeSlide == "outbound_scan") {
          goBackOrPopTo(navigation, "BottomTabs");

        } else {
          goBackOrPopTo(navigation, "FilterScreen", { selectedItem: ItemsData, Type: GloblyTypeSlide });

        }
        // navigation.navigate("FilterScreen", { Type: type });
      } else {
        setToast({
          top: 45,
          text: t(res?.message),
          type: "error",
          visible: true,
        });
      }
    } catch (error: any) {
      console.error("Get All Slide Data Error:-", error?.response.data);
      setToast({
        top: 45,
        text: ErrorHandle(error)?.message,
        type: "error",
        visible: true,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const queueProofImagesOnly = () => {
    if (proofQueuedFromCameraRef.current) {
      return true;
    }
    if (!AllSelectImage?.length) {
      return false;
    }

    if (cameraProofBindingRef.current) {
      return appendBoundProofToQueue(
        setLocalImagesUploadbeforeData,
        cameraProofBindingRef.current,
        AllSelectImage,
        {
          source: "comment_empty",
          qr_data: JSON.stringify(QRData),
        },
      );
    }

    const binding = buildCameraProofBinding({
      selectPlace: SelectPlace,
      itemsData: ItemsData,
      orderData: ReposonseOrderData ?? ItemsData,
    });
    if (!binding) {
      return false;
    }
    cameraProofBindingRef.current = binding;
    return appendBoundProofToQueue(
      setLocalImagesUploadbeforeData,
      binding,
      AllSelectImage,
      {
        source: "comment_empty",
        qr_data: JSON.stringify(QRData),
      },
    );
  };

  const AddImageOrCommentFun = async (
    comment: string = '',
    data: any[] = [],
    options?: {
      skipClose?: boolean;
      manageLoader?: boolean;
      /** Extra store_tms_comment keys (delivery_location / lat / lng / house number). */
      extraFields?: Record<string, string>;
    },
  ): Promise<boolean> => {
    const id = ItemsData?.id || ItemsData?.order_data?.id;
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
      formData.append('qr_data', JSON.stringify(QRData));
      formData.append('order_comment', comment?.trim() || Description?.trim() || '');
      formData.append('order_id', id ? id : SelectPlace?.id);
      Object.entries(options?.extraFields ?? {}).forEach(([key, value]) => {
        formData.append(key, value);
      });
      await appendDeviceMetaToFormData(formData);
      let image_data = Array.isArray(data) && data?.length > 0
        ? data
        : Array.isArray(AllSelectImage)
          ? AllSelectImage
          : [];


      const res: any = await axios.post(
        apiConstants.store_tms_comment,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
          transformRequest: formData => formData,
        },
      );
console.log("Commect response ",res);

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
              selectPlace: SelectPlace,
              itemsData: ItemsData,
              orderData: ReposonseOrderData ?? ItemsData,
            });
          if (binding) {
            cameraProofBindingRef.current = binding;
            appendBoundProofToQueue(
              setLocalImagesUploadbeforeData,
              binding,
              image_data,
              {
                commentId: orderLogId,
                source: "comment_submit",
                qr_data: JSON.stringify(QRData),
              },
            );
          }
        }
        clearProofSession();
        setPickUpDataSave([]);
        setDeliveyDataSave([]);
        setDescrition('');
        refreshCamera();
        // Order refresh is secondary; do not hold comment submission and the
        // subsequent status update open while this request is pending.
        void GetIdByOrderFun();

        if (!options?.skipClose) {
          setComment(false);
        }
        return true;
      } else {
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
      }
    } catch (error) {
      if (!options?.skipClose) {
        setComment(true);
      }
console.log("Comect Error :- ",error);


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
  };


const CustomerSignatureFun = async (
  signature: string | null = null,
  name: string | null = null,
  damageItems: any[] = [],
  acceptanceComment: string = "",
  parcelDamageAccept: any[] = [],
) => {
  if (isBlankSignatureData(signature)) {
    setToast({
      bottom: 40,
      text: t("Signature is required"),
      type: "error",
      visible: true,
    });
    return;
  }

  const token = UserData?.user?.verify_token;
  const role = UserData?.user?.role;
  const relatiesId = UserData?.relaties?.id;
  const userId = UserData?.user?.id;
  const orderId = ItemsData?.id;

  if (!token || !role || relatiesId == null || userId == null || orderId == null) {
    setToast({
      bottom: 40,
      text: t("Something went wrong. Please try again."),
      type: "error",
      visible: true,
    });
    return;
  }

  setSignatureLoader(true);

  try {
    const trimmedAcceptanceComment =
      typeof acceptanceComment === "string" ? acceptanceComment.trim() : "";

    if (trimmedAcceptanceComment) {
      const commentOk = await AddImageOrCommentFun(trimmedAcceptanceComment, [], {
        skipClose: true,
        manageLoader: false,
      });
      if (!commentOk) {
        return;
      }
    }

    const labelForSig =
      signatureLabelRef.current ??
      SelectCurrentDeliveryLabel ??
      getSessionDeliveryLabel();

    const normalizedSignature =
      typeof signature === "string" ? signature.trim() : signature;

    const normalizedName =
      typeof name === "string" ? name.trim() : name;

    const payload: Record<string, any> = {
      token,
      role,
      relaties_id: relatiesId,
      user_id: userId,
      name: normalizedName,
      signature: normalizedSignature,
      order_id: orderId,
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

    if (SelectCurrentDeliveryLabel?.id != 26) {
     
        payload.qr_data = JSON.stringify(QRData ?? {});
     
    }

    const canSendDeliveryDamage = shouldSendDamageForDeliveryLabel(
      labelForSig ?? SelectCurrentDeliveryLabel,
      ItemsData,
    );

    if (canSendDeliveryDamage) {
      if (Array.isArray(damageItems) && damageItems.length > 0) {
        const mappedDamage = damageItems
          .map((row: any) => {
            const itemId = Number(row?.item ?? row?.item_id);
            const damageId = Number(row?.is_damage ?? row?.damage_id);

            return {
              item_id: itemId,
              damage_id: damageId,
            };
          })
          .filter(
            (row) =>
              Number.isFinite(row.item_id) &&
              row.item_id > 0 &&
              Number.isFinite(row.damage_id) &&
              row.damage_id > 0,
          );

        const uniqueDamage = Array.from(
          new Map(
            mappedDamage.map((row) => [
              `${row.item_id}-${row.damage_id}`,
              row,
            ]),
          ).values(),
        );

        if (uniqueDamage.length > 0) {
          payload.is_damage = uniqueDamage;
          payload.damage_items = JSON.stringify(uniqueDamage);
        }
      } else if (selectDamageData?.id != null) {
        const damageId = Number(selectDamageData.id);

        if (Number.isFinite(damageId) && damageId > 0) {
          payload.is_damage = damageId;
        }
      }
    }

    const res = await ApiService(apiConstants.store_customer_signature, {
      customData: await withDeviceMeta(payload),
    });

    if (!res?.status) {
      setToast({
        bottom: 40,
        text:
          res?.message ||
          t("Something went wrong. Please try again."),
        type: "error",
        visible: true,
      });
      return;
    }

    signatureLabelRef.current = null;
    clearDeliveryLabelSelection();
    setProductDamageList([]);

    if (Array.isArray(AllSelectImage) && AllSelectImage.length > 0) {
      if (!proofQueuedFromCameraRef.current) {
        const binding =
          cameraProofBindingRef.current ??
          buildCameraProofBinding({
            selectPlace: SelectPlace,
            itemsData: ItemsData,
            orderData: ReposonseOrderData ?? ItemsData,
          });
        if (binding) {
          cameraProofBindingRef.current = binding;
          appendBoundProofToQueue(
            setLocalImagesUploadbeforeData,
            binding,
            AllSelectImage,
            {
              commentId: CommentId,
              source: "signature_submit",
              qr_data: JSON.stringify(QRData ?? {}),
            },
          );
        }
      }
    }

    clearProofSession();
    deliveryTypeRef.current = false;
    setShowSig(false);
    setSecondModal((prev) => ({
      ...prev,
      visible: false,
    }));

    if (deliveryMoreParcelsNoPathRef.current) {
      deliveryMoreParcelsNoPathRef.current = false;
      setNoParcelItemIds([]);
      navigation.goBack();
      return;
    }

    const summaryMessage = [
      res?.remaining_item_message ? t(res.remaining_item_message) : "",
      trimmedAcceptanceComment
        ? `${t("Comments")}\n\n${trimmedAcceptanceComment}`
        : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    const closeToList = () => {
      setSecondModal((prev) => ({
        ...prev,
        visible: false,
      }));
      setNoParcelItemIds([]);
      getSliderDataFun();
    };

    const bezorgdHandoff = isBezorgdDeliveryLabel(labelForSig);
    const showDriverHandoff = () => {
      setSecondModal(
        buildGiveScannerToDriverModal({
          t,
          image: Images.CustomerAfterCondirmImage,
          buttonText: bezorgdHandoff ? t("Next") : undefined,
          onGoToOverview: () => {
            setSecondModal(
              buildAcceptanceSummaryModal({
                t,
                message: summaryMessage,
                color:
                  GloblyTypeSlide === "outbound_scan"
                    ? Colors.primary
                    : Colors.green,
                onClose: () => {
                  setBezorgdFlow(false);
                  closeToList();
                },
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
  } catch (error) {
    const handledError = ErrorHandle(error);

    setToast({
      bottom: 40,
      text:
        handledError?.message ||
        t("Something went wrong. Please try again."),
      type: "error",
      visible: true,
    });
  } finally {
    setSignatureLoader(false);
  }
};


const CommentFun = async (options?: { skipComment?: boolean }) => {
  const skipComment = options?.skipComment === true;
  let statusUpdateSucceeded = false;
  
  const isDeliveryMultiDamage =
  isDeliveryOrder(ItemsData) &&
  ProductDamageList?.length > 0 &&
  Object.keys(parcelDamageSelections).length > 0;
  
  // additional_address: no damage/undamage on comment — skip damage validation.
  if (!aa.isAa) {
    if (
      Number(ItemsData?.tmsstatus?.id ?? ItemsData?.status) === 4 &&
      SelectCurrentDeliveryLabel &&
      SelectCurrentDeliveryLabel?.damaged_required == 1 &&
      !isDeliveryMultiDamage &&
      selectDamageData == null
    ) {
      setCommentError(t("Choose  Damaged"));
      return;
    }

    if (
      isDeliveryMultiDamage &&
      SelectCurrentDeliveryLabel?.damaged_required == 1
    ) {
      const missing = ProductDamageList.some(
        (parcel: any) => parcelDamageSelections[String(parcel?.id)] == null,
      );
      if (missing) {
        setCommentError(t("Choose  Damaged"));
        return;
      }
    }
  }

  setCommentLoader(true);
  if (skipComment) setIsLoading(true);
  
  try {
    const locationRequired = doesLabelRequireLocation(SelectCurrentDeliveryLabel);
    const houseNumberRequired = doesLabelRequireHouseNumber(SelectCurrentDeliveryLabel);
    if (!skipComment && houseNumberRequired && !HouseNumber.trim()) {
      setCommentError(t("Please enter the house number"));
      return;
    }
    if (!skipComment && locationRequired && !DeliveryLocation.trim()) {
      setCommentError(t("Please enter the location"));
      return;
    }
    if (!skipComment && !isCommentOptional && !Description.trim()) {
      setCommentError(t("Please enter a comment"));
      return;
    }

    // AA specialty: Close / Manco / Niet thuis after comment
    // (Manco uses already-scanned session ids — no re-select).
    const aaKind = aa.aaFlowKindRef.current;
    if (
      aa.isAa &&
      (aaKind === "close" || aaKind === "manco" || aaKind === "niet_thuis")
    ) {
      if (!AllSelectImage?.length) {
        setCommentError(t("Please take a photo"));
        return;
      }
      if (!Description.trim()) {
        setCommentError(t("Please enter a comment"));
        return;
      }
      try {
        const res: any = await aa.submitAaSpecialty({
          userData: UserData,
          comment: Description.trim(),
          qrData: QRData,
        });
        if (Boolean(res?.status)) {
          setToast({
            top: 45,
            text: t(res?.message || "Success"),
            type: "success",
            visible: true,
          });
          setComment(false);
          setAllSelectImage([]);
          setPickUpDataSave(null);
          aa.clearAaSession();
          navigation.goBack();
        } else {
          setToast({
            top: 45,
            text: t(res?.message || "Something went wrong"),
            type: "error",
            visible: true,
          });
        }
      } catch (error: any) {
        setToast({
          top: 45,
          text: ErrorHandle(error)?.message,
          type: "error",
          visible: true,
        });
      }
      return;
    }
 
    console.log('skipComment',SelectPlace);
    if (!SelectPlace?.item_id || !SelectPlace?.order_id) {
      setToast({
        top: 45,
        text: t("Invalid or missing order details. Please rescan."),
        type: "error",
        visible: true,
      });
      return;
    }
    if (isNoParcelFlow) {
      await BackOrderFun(ConformationModalOpen?.ProductItem || []);
      setIsNoParcelFlow(false);
      setComment(false);
      return;
    }
 
    // order_comment = Description only. Location / house number go ONLY in their
    // own keys (backend adds them to the comment) — never merged here (no duplicates).
    const finalComment = Description.trim();
    const hasExtraValues =
      (locationRequired && Boolean(DeliveryLocation.trim())) ||
      (houseNumberRequired && Boolean(HouseNumber.trim()));
    const hadCommentText = Boolean(finalComment) || hasExtraValues;
    if (hadCommentText) {
      const extraFields = buildDeliveryExtraFormFields({
        requireLocation: locationRequired,
        requireHouseNumber: houseNumberRequired,
        location: DeliveryLocation,
        houseNumber: HouseNumber,
        coords: locationRequired
          ? await ensureDeliveryCoords(DeliveryCoordsState)
          : null,
      });
      const commentOk = await AddImageOrCommentFun(finalComment, [], {
        skipClose: true,
        manageLoader: false,
        extraFields,
      });
      if (!commentOk) {
        setToast({
          top: 45,
          text: t("Failed to save comment. Please try again."),
          type: "error",
          visible: true,
        });
        return;
      }
    }
 
    const sessionDeliveryLabel = getSessionDeliveryLabel();
    const payload: any = {
      token: UserData?.user?.verify_token,
      role: UserData?.user?.role,
      relaties_id: UserData?.relaties?.id,
      user_id: UserData?.user?.id,
      item_id: SelectPlace?.item_id,
      order_id: SelectPlace?.order_id,
      type: GloblyTypeSlide,
      platform: ScanPlatFormId,
      qr_data: JSON.stringify(QRData),
      ...(sessionDeliveryLabel != null &&
        GloblyTypeSlide == "pickup_dropoff" &&
        isDeliveryOrder(ItemsData) && {
          delivered_lable_id: sessionDeliveryLabel?.id,
        }),
    };
 
    const canSendDeliveryDamage = shouldSendDamageForDeliveryLabel(
      sessionDeliveryLabel,
      ItemsData,
    );
    if (isDeliveryMultiDamage && canSendDeliveryDamage) {
      payload.is_damage = buildIsDamagePayload(parcelDamageSelections);
    } else if (
      canSendDeliveryDamage &&
      (GloblyTypeSlide === "pickup_dropoff" ||
        GloblyTypeSlide === "additional_address") &&
      selectDamageData
    ) {
      payload.is_damage = selectDamageData?.id;
    }
 
    await attachScanFreshCoordsToPayload(payload, {
      ...(SelectPlace ?? {}),
      ...(QRData ?? {}),
    });
 
    const res = await ApiService(apiConstants.status_update, {
      customData: await withDeviceMeta(payload),
    });
 
    if (!res?.status) {
      setToast({
        top: 45,
        text: res?.message || t("Something went wrong"),
        type: "error",
        visible: true,
      });
      return;
    }
    statusUpdateSucceeded = true;
 
    let savedDeliveryLabel =
      sessionDeliveryLabel ??
      SelectCurrentDeliveryLabel ??
      getSessionDeliveryLabel();
 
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
 
    const savedDamageId = canSendDeliveryDamage
      ? selectDamageData?.id
      : undefined;
    const damagePayload =
      isDeliveryMultiDamage && canSendDeliveryDamage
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
          return { ...el, is_damaged_delivery: match.damage_id, scan_qty: 1 };
        });
      });
    } else if (savedDamageId != null && SelectPlace?.item_id != null) {
      setProductDamageList((prev) => {
        if (!prev?.length) return prev;
 
        const itemId = Number(SelectPlace.item_id);
        const orderItems =
          ItemsData?.items ??
          ItemsData?.order_data?.items ??
          ConformationModalOpen?.ProductItem ??
          [];
        const matchedOrderItem = orderItems.find(
          (el: any) => Number(el?.id) === itemId,
        );
        const existing = prev.find((el: any) => Number(el?.id) === itemId);
 
        const isDelivery = isDeliveryOrder(ItemsData);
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
            "",
        };
 
        if (existing) {
          return prev.map((el: any) =>
            Number(el?.id) === itemId ? { ...el, ...updatedLastItem } : el,
          );
        }
        return [...prev, updatedLastItem];
      });
    }
 
    setParcelDamageSelections({});
 
    if (!hadCommentText && AllSelectImage?.length > 0) {
      queueProofImagesOnly();
      clearProofSession();
      setPickUpDataSave([]);
      setDeliveyDataSave([]);
      setDescrition("");
      setCommentError("");
      refreshCamera();
    } else if (!hadCommentText && isCommentOptional) {
      clearProofSession();
      setPickUpDataSave([]);
      setDeliveyDataSave([]);
      setDescrition("");
      setCommentError("");
      refreshCamera();
    }
 
    setDeliveryLocation("");
    setHouseNumber("");
    setDeliveryCoordsState(null);
    fun?.();
 
    const parcelsStillRemaining = hasRemainingParcelsToDeliver(
      ItemsData,
      res,
      NoParcelItemIds,
      SelectPlace?.item_id,
    );
    const bezorgd = isBezorgdDeliveryLabel(savedDeliveryLabel);
    setBezorgdFlow(bezorgd);
    const isSignatureAllowed =
      isDeliveryOrder(ItemsData) &&
      isSignatureAllowedAfterStatusUpdate(res, savedDeliveryLabel);
 
    clearDeliveryLabelSelection();
    deliveryLabelModalPendingRef.current = false;
    setEvetyTimeShowDeliveryLabelList(false);
 
    if (deliveryMoreParcelsNoPathRef.current) {
      deliveryMoreParcelsNoPathRef.current = false;
      if (
        isDeliveryOrder(ItemsData) &&
        doesLabelRequireSignature(savedDeliveryLabel)
      ) {
        setSecondModal((p: any) => ({ ...p, visible: false }));
        openSignatureFlow(savedDeliveryLabel);
        return;
      }
    }
 
    if (GloblyTypeSlide != "outbound_scan") {
      if (!parcelsStillRemaining) {
        const buttons: any[] = [];
 
        if (isSignatureAllowed) {
          buttons.push({
            text: bezorgd
              ? t("Next")
              : ProductDamageList?.length > 0
                ? t("Go to overview")
                : t("Signature"),
            type: "primary",
            onPress: () => {
              openSignatureFlow(savedDeliveryLabel);
            },
          });
        } else {
          buttons.push({
            text: t("Go to List Page"),
            type: "primary",
            onPress: () => {
              setSecondModal((p: any) => ({ ...p, visible: false }));
              setNoParcelItemIds([]);
              getSliderDataFun();
            },
          });
        }
 
        setSecondModal({
          visible: true,
          title: t("All Parcels Scanned Successfully!"),
          message: t(res?.remaining_item_message) || "",
          hint: isSignatureAllowed ? t("GIVE SCANNER TO CUSTOMER") : undefined,
          hintAtTop: isSignatureAllowed,
          image: isSignatureAllowed
            ? Images.DriverConfirmCustomerImage
            : undefined,
          buttons: buttons,
          color: Colors.green,
        });
      } else {
        setSecondModal({
          visible: true,
          title: t("There are Parcels Remaining"),
          message: t(res?.remaining_item_message),
          buttons: [
            {
              text: t("No Parcel"),
              type: "secondary",
              onPress: async () => {
                setSecondModal((p: any) => ({ ...p, visible: false }));
                goBackOrPopTo(navigation, "Details", {
                  type: "scanner_noparcel",
                  item: ItemsData,
                });
                setNoParcelDetailsScreenEvent(true);
              },
            },
            {
              text: t("Open Scanner"),
              type: "primary",
              onPress: () => {
                setSecondModal((p: any) => ({ ...p, visible: false }));
                setSelectPlace(null);
                setDescrition("");
                setCommentError("");
                readyForNextParcelScan();
              },
            },
          ],
          color: Colors.yellow,
        });
      }
    } else if (isSignatureAllowed) {
      const buttons: any[] = [
        {
          text: bezorgd
            ? t("Next")
            : ProductDamageList?.length > 0
              ? t("Go to overview")
              : t("Signature"),
          type: "primary",
          onPress: () => {
            openSignatureFlow(savedDeliveryLabel);
          },
        },
      ];
 
      setSecondModal({
        visible: true,
        title: t("Confirm Delivery"),
        message: t(
          "Delivery completed. Please provide your signature to confirm successful handover.",
        ),
        hint: t("GIVE SCANNER TO CUSTOMER"),
        hintAtTop: true,
        image: Images.DriverConfirmCustomerImage,
        buttons: buttons,
        color: Colors.green,
      });
    }
 
    setAllRecentScanData((prev) =>
      prev.includes(SelectPlace?.order_id)
        ? prev
        : [...prev, SelectPlace?.order_id],
    );
 
    // This list refresh is secondary to the successful status update. Keep it
    // out of the submit loader/close path in case the refresh endpoint stalls.
    void GetScanedOrderDataLatestFun([
      ...AllRecentScanData,
      SelectPlace?.order_id,
    ]);
  } catch (error) {
    setToast({
      top: 45,
      text: ErrorHandle(error).message,
      type: "error",
      visible: true,
    });
  } finally {
    setCommentLoader(false);
    if (!skipComment && statusUpdateSucceeded) {
      setComment(false);
    }
    if (skipComment) setIsLoading(false);
  }
};
commentFunRef.current = CommentFun;
 
 

  const GetIdByOrderFun = async (order_id?: string) => {
    const id = order_id || ItemsData?.id || ItemsData?.order_data?.id;

    if (!id) {
      return [];
    }

    try {
      const res = await ApiService(apiConstants.get_order_data_by_id, {
        customData: {
          token: UserData?.user?.verify_token,
          role: UserData?.user?.role,
          relaties_id: UserData?.relaties?.id,
          user_id: UserData?.user?.id,
          order_id: id,
          type: type,
          qr_data: JSON.stringify(QRData),
        },
      });

      if (res?.status) {
        setItemsData(res?.data);

        setLastDetectedBarcode("");
        setTimeout(() => setCameraKey((prev) => prev + 1), 400);
        // const labelsForModal = res.data.items
        //   .filter((item: any) => Number(item.scan_qty) === 0)
        //   .map((item: any) => ({
        //     id: item.id,
        //     label: item.tms_product_name || `Item ${item.id}`,
        //   }));

        // setNoParcelOptions(labelsForModal);
        const labelsForModal = res.data.items
          .filter(
            (item: any) =>
              Number(item.scan_qty) === 0 && item?.item_label == null
          )
          .map((item: any) => ({
            id: item.id,
            label: item.tms_product_name || `Item ${item.id}`,
          }));

        setNoParcelOptions(labelsForModal);

        return labelsForModal;
      } else {
        return [];
      }
    } catch (error) {
      return [];
    }
  };

  const getTextColor = (bgColor: string) => {
    if (!bgColor) return "#000";

    const color = bgColor.replace("#", "");

    const r = parseInt(color.substring(0, 2), 16);
    const g = parseInt(color.substring(2, 4), 16);
    const b = parseInt(color.substring(4, 6), 16);

    // Brightness formula
    const brightness = (r * 299 + g * 587 + b * 114) / 1000;

    return brightness > 128 ? "#000" : "#FFF";
  };

  const BackOrderFun = async (selectedItems: any[] = []) => {
    if (!selectedItems || selectedItems.length === 0) {
      setToast({
        top: 45,
        text: t("Please select at least 1 item!"),
        type: "error",
        visible: true,
      });
      return;
    }

    // ✅ Use SelectPlace.order_id instead of ItemsData
    if (!SelectPlace?.order_id) {
      setToast({
        top: 45,
        text: t("Order ID missing. Please rescan."),
        type: "error",
        visible: true,
      });
      return;
    }

    try {
      let formData: any = new FormData();

      formData.append("token", UserData?.user?.verify_token);
      formData.append("role", UserData?.user?.role);
      formData.append("relaties_id", UserData?.relaties?.id);
      formData.append("user_id", UserData?.user?.id);
      formData.append("qr_data", JSON.stringify(QRData));

      // ✅ Use SelectPlace.order_id (from scanned QR)
      formData.append("order_id", SelectPlace.order_id);
      formData.append("item_lable", "Backorder");

      selectedItems?.forEach((item) => {
        formData.append("item_id[]", item.id);
      });

      let res: any = await axios.post(apiConstants.missed_backorder, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });


      if (res?.data?.status) {
        // ✅ Add selected items to NoParcelItemIds
        // if (AllSelectImage?.length > 0) {
        //   await AddImageOrCommentFun();
        // }
        setNoParcelItemIds((prev: any) => [
          ...prev,
          ...selectedItems.map((item) => item.id),
        ]);


        const backorderParcelsRemaining = hasRemainingParcelsToDeliver(
          ItemsData,
          res?.data,
          [
            ...NoParcelItemIds,
            ...selectedItems.map((item: any) => item.id),
          ],
        );

        if (!backorderParcelsRemaining) {
          const buttons: any[] = [];

          const isSignatureAllowed =
            isDeliveryOrder(ItemsData) &&
            isSignatureAllowedAfterStatusUpdate(
              res?.data,
              SelectCurrentDeliveryLabel ?? getSessionDeliveryLabel(),
            );

          if (isSignatureAllowed) {
            buttons.push({
              text: t("Signature"),
              type: "primary",
              onPress: () => {
                openSignatureFlow(SelectCurrentDeliveryLabel);
              },
            });
          } else {
            buttons.push({
              text: t("Go to List Page"),
              type: "primary",
              onPress: () => {
                setSecondModal(p => ({ ...p, visible: false }));
                setNoParcelItemIds([]);
                getSliderDataFun();
              },
            },)
          }
          setSecondModal({
            visible: true,
            title: t("All Parcels Scanned Successfully!"),
            message: t(res?.data.remaining_item_message) || "",
            buttons: buttons,
            color: GloblyTypeSlide == "outbound_scan" ? Colors.primary : Colors.green

          });
        } else if (!(GloblyTypeSlide == "outbound_scan")) {
          const actualRemaining =
            Number(res?.data.remaining_item) - selectedItems.length;

          setSecondModal({
            visible: true,
            title: t("There are Parcels Remaining"),
            message: `${actualRemaining} ${t("parcel(s) remaining to scan.")}`,
            buttons: [
              {
                text: t("No Parcel"),
                type: "secondary",
                onPress: async () => {
                  setSecondModal((p: any) => ({ ...p, visible: false }));

                  setTimeout(async () => {
                    const missingItems = await GetIdByOrderFun(
                      SelectPlace?.order_id
                    );

                    const filteredItems = missingItems.filter(
                      (item: any) => !NoParcelItemIds.includes(item.id)
                    );

                    if (filteredItems.length > 0) {
                      setNoParcelOptions(filteredItems);
                      setNoParcelModalVisible(true);
                    } else {
                      setToast({
                        top: 45,
                        text: t("All items are scanned!"),
                        type: "info",
                        visible: true,
                      });
                    }
                  }, 1000);
                },
              },
              {
                text: t("Open Scanner"),
                type: "primary",
                onPress: () => {
                  setSecondModal((p: any) => ({ ...p, visible: false }));
                  setSelectPlace(null);
                  setDescrition("");
                  setCommentError("");
                  readyForNextParcelScan();
                },
              },
            ],
            color: Colors.yellow
          });
        }

        await GetIdByOrderFun(SelectPlace.order_id);

        setToast({
          top: 45,
          text: t(res?.data?.message),
          type: "success",
          visible: true,
        });
      } else {
        setToast({
          top: 45,
          text: t(res?.data?.message),
          type: "error",
          visible: true,
        });
      }
    } catch (error) {
      if (axios.isAxiosError(error)) {

      }

      setToast({
        top: 45,
        text: ErrorHandle(error).message,
        type: "error",
        visible: true,
      });
    }
  };

  useEffect(() => {
    lastDetectedBarcodeRef.current = "";
    setLastDetectedBarcode("");
    completedItemIdsRef.current.clear();
    return () => {
      setSelectCurrentDeliveryLabel(null);
    }
  }, [route.params?.refreshTime]);

  useEffect(() => {
    if (!Focused) {
      completedItemIdsRef.current.clear();
    }
  }, [Focused]);

  useEffect(() => {
    if (restrictedOrderId != null && restrictedOrderId !== "") {
      setManualOrderId(String(restrictedOrderId));
    }
  }, [restrictedOrderId]);

  const submitManualEntry = async () => {
    const orderId = manualOrderId.trim();
    const itemId = manualItemId.trim();

    if (!orderId || !itemId) {
      setToast({
        top: 45,
        text: t("Please enter Order ID and Item ID"),
        type: "error",
        visible: true,
      });
      return;
    }

    if (
      restrictedOrderId != null &&
      String(orderId) !== String(restrictedOrderId)
    ) {
      setManualEntryOpen(false);
      setQrErrorMessage(
        t("Please scan the QR code for the current order only."),
      );
      setShowQRError(true);
      return;
    }

    // If a previous verify left the lock stuck, clear so Continue can run again
    if (isVerifyingScanRef.current) {
      isVerifyingScanRef.current = false;
      setIsVerifyingScan(false);
    }

    Keyboard.dismiss();
    isVerifyingScanRef.current = true;
    setIsVerifyingScan(true);

    try {
      Vibration.vibrate(500);
      try {
        await playBeep();
      } catch (_) {
        // ignore audio errors
      }

      setQRData({ order_id: orderId, item_id: itemId });
      await QuestiongetApi({
        order_id: orderId,
        item_id: itemId,
        scan_source: 'manual_entry',
      });
      setManualEntryOpen(false);
      setManualItemId("");
    } catch (error: any) {
      if (axios.isAxiosError(error)) {
        setQrErrorMessage(null);
        setShowQRError(true);
        setToast({
          top: 45,
          text:
            t(error?.response?.data?.message) ??
            t(error?.message) ??
            t("Invalid QR code format"),
          type: "error",
          visible: true,
        });
      } else {
        setToast({
          top: 45,
          text: ErrorHandle(error).message || t("Something went wrong"),
          type: "error",
          visible: true,
        });
      }
    } finally {
      // Always stop Continue-button spinner after verify attempt
      isVerifyingScanRef.current = false;
      setIsVerifyingScan(false);
    }
  };

  return (
    <GestureHandlerRootView key={refreshKey} style={styles.container}>
      <View style={[styles.ScannerTopArea, { paddingTop: Math.max(top, 14) + 6 }]}>
        <View style={styles.ScannerHeaderRow}>
          <Text style={styles.ScannerHeaderTitle} numberOfLines={1}>
            {t("Order Scanning...")}
          </Text>
          <Pressable
            onPress={goBack}
            hitSlop={10}
            style={({ pressed }) => [
              styles.CloseGradientWrap,
              { opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <LinearGradient
              colors={["#FF0000", "#B31616"]}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={styles.CloseGradientButton}
            >
              <Ionicons name="close" size={22} color={Colors.white} />
            </LinearGradient>
          </Pressable>
        </View>

        <View style={styles.ScannerModeTabs}>
          <Pressable
            style={[
              styles.ScannerModeTab,
              !manualEntryOpen && styles.ScannerModeTabActive,
            ]}
            onPress={() => {
              Keyboard.dismiss();
              setManualEntryOpen(false);
            }}
          >
            <Text
              style={[
                styles.ScannerModeTabText,
                !manualEntryOpen && styles.ScannerModeTabTextActive,
              ]}
              numberOfLines={1}
            >
              {t("QR Code")}
            </Text>
          </Pressable>
          <Pressable
            style={[
              styles.ScannerModeTab,
              manualEntryOpen && styles.ScannerModeTabActive,
            ]}
            onPress={() => setManualEntryOpen(true)}
          >
            <Text
              style={[
                styles.ScannerModeTabText,
                manualEntryOpen && styles.ScannerModeTabTextActive,
              ]}
              numberOfLines={1}
            >
              {t("Manual Entry")}
            </Text>
          </Pressable>
        </View>
      </View>

      <View
        style={styles.CameraSurface}
        onLayout={(e) => {
          const { width: w, height: h } = e.nativeEvent.layout;
          if (
            Math.round(w) !== Math.round(cameraSurfaceSize.width) ||
            Math.round(h) !== Math.round(cameraSurfaceSize.height)
          ) {
            setCameraSurfaceSize({ width: w, height: h });
          }
        }}
      >
        {Focused && cameraGranted && !showSig && !comment && !showQRError && (
          <CameraView
            ref={cameraRef}
            key={cameraKey}
            enableTorch={flashEnabled}
            style={StyleSheet.absoluteFill}
            onBarcodeScanned={
              barcodePipelineActive && !isScannerBlockedByModal
                ? onBarcodeScanned
                : undefined
            }
            barcodeScannerSettings={{
              barcodeTypes: ["qr"],
            }}
          />
        )}

        {scanLayout ? (
          <View pointerEvents="none" style={styles.ScanOverlay}>
            <Svg
              width={scanLayout.surfaceW}
              height={scanLayout.surfaceH}
              style={StyleSheet.absoluteFill}
            >
              <Defs>
                <Mask id="scanCutoutMask">
                  <Rect
                    width={scanLayout.surfaceW}
                    height={scanLayout.surfaceH}
                    fill="#FFFFFF"
                  />
                  <Rect
                    x={scanLayout.frameX}
                    y={scanLayout.frameY}
                    width={scanLayout.frameSize}
                    height={scanLayout.frameSize}
                    rx={28}
                    ry={28}
                    fill="#000000"
                  />
                </Mask>
              </Defs>
              <Rect
                width={scanLayout.surfaceW}
                height={scanLayout.surfaceH}
                fill="rgba(0, 0, 0, 0.58)"
                mask="url(#scanCutoutMask)"
              />
            </Svg>

            <View
              style={[
                styles.ScanFrameOverlayWrap,
                {
                  top: scanLayout.frameY - 4,
                  left: scanLayout.frameX - 4,
                  width: scanLayout.frameSize + 8,
                  height: scanLayout.frameSize + 8,
                },
              ]}
            >
              <Svg
                width={scanLayout.frameSize + 8}
                height={scanLayout.frameSize + 8}
                viewBox="0 0 278 278"
              >
                <Path
                  d="M 4 78 L 4 32 A 28 28 0 0 1 32 4 L 78 4"
                  stroke="#24B44B"
                  strokeWidth={7}
                  strokeLinecap="round"
                  fill="none"
                />
                <Path
                  d="M 200 4 L 246 4 A 28 28 0 0 1 274 32 L 274 78"
                  stroke="#24B44B"
                  strokeWidth={7}
                  strokeLinecap="round"
                  fill="none"
                />
                <Path
                  d="M 4 200 L 4 246 A 28 28 0 0 0 32 274 L 78 274"
                  stroke="#24B44B"
                  strokeWidth={7}
                  strokeLinecap="round"
                  fill="none"
                />
                <Path
                  d="M 200 274 L 246 274 A 28 28 0 0 0 274 246 L 274 200"
                  stroke="#24B44B"
                  strokeWidth={7}
                  strokeLinecap="round"
                  fill="none"
                />
              </Svg>
            </View>
          </View>
        ) : null}

        {!manualEntryOpen && scanLayout ? (
          <>
            <View
              pointerEvents="none"
              style={[styles.AlignPillRow, { top: scanLayout.pillTop }]}
            >
              <View style={styles.AlignPill}>
                <Image
                  source={Images.AlignQRCODEBG}
                  style={styles.AlignPillBgImage}
                  resizeMode="stretch"
                />
                <Text style={styles.AlignPillText} numberOfLines={1}>
                  {t("Align QR code")}
                </Text>
              </View>
            </View>

            <View style={styles.TorchButtonWrap}>
              <GlassIconButton
                icon="zap"
                active={flashEnabled}
                accessibilityLabel={t("Flash")}
                onPress={() => setFlashEnabled(!flashEnabled)}
              />
            </View>
          </>
        ) : null}

        {manualEntryOpen ? (
          <ReAnimated.View
            entering={FadeIn.duration(180)}
            style={[styles.ManualEntryPanel, { top: 16 }]}
          >
          <View style={styles.ManualEntryHeader}>
            <Text style={styles.ManualEntryTitle}>{t("Enter QR details")}</Text>
            <TouchableOpacity
              hitSlop={10}
              onPress={() => {
                Keyboard.dismiss();
                setManualEntryOpen(false);
              }}
            >
              <Ionicons name="chevron-up" size={20} color={Colors.white} />
            </TouchableOpacity>
          </View>

          <View style={styles.ManualEntryFields}>
            <View style={styles.ManualEntryField}>
              <Text style={styles.ManualEntryLabel}>{t("Order ID")}</Text>
              <TextInput
                style={styles.ManualEntryInput}
                value={manualOrderId}
                onChangeText={setManualOrderId}
                placeholder="24687"
                placeholderTextColor="rgba(255,255,255,0.35)"
                keyboardType="number-pad"
                returnKeyType="next"
                selectTextOnFocus
              />
            </View>
            <View style={styles.ManualEntryField}>
              <Text style={styles.ManualEntryLabel}>{t("Item ID")}</Text>
              <TextInput
                style={styles.ManualEntryInput}
                value={manualItemId}
                onChangeText={setManualItemId}
                placeholder="26489"
                placeholderTextColor="rgba(255,255,255,0.35)"
                keyboardType="number-pad"
                returnKeyType="done"
                onSubmitEditing={submitManualEntry}
                autoFocus={restrictedOrderId != null}
                selectTextOnFocus
              />
            </View>
          </View>

          <TouchableOpacity
            style={[
              styles.ManualEntrySubmit,
              (!manualOrderId.trim() || !manualItemId.trim() || isVerifyingScan) &&
                styles.ManualEntrySubmitDisabled,
            ]}
            activeOpacity={0.85}
            disabled={
              !manualOrderId.trim() || !manualItemId.trim() || isVerifyingScan
            }
            onPress={submitManualEntry}
          >
            {isVerifyingScan ? (
              <ActivityIndicator size="small" color={Colors.white} />
            ) : (
              <>
                <Text style={styles.ManualEntrySubmitText}>{t("Continue")}</Text>
                <Ionicons name="arrow-forward" size={16} color={Colors.white} />
              </>
            )}
          </TouchableOpacity>
        </ReAnimated.View>
      ) : null}
      </View>

      <CameraPermissionSheet
        visible={cameraPermissionSheet.visible}
        reason={cameraPermissionSheet.reason}
        loading={isCameraPermissionLoading}
        onClose={handleCameraPermissionCancel}
        onPrimaryAction={handleCameraPermissionPrimary}
        onSettingsPress={handleCameraPermissionSettings}
      />

      <PickupPlannedSheet
        visible={PickupPlannedSheetOpen.visible}
        orderData={
          aa.isAa
            ? aa.aaSession?.orderData ?? PickupPlannedSheetOpen.orderData
            : PickupPlannedSheetOpen.orderData
        }
        scanItemId={PickupPlannedSheetOpen.scanPayload?.item_id}
        loading={IsLoading || aa.aaSubmitLoading}
        errorMessage={PickupPlannedSheetOpen.errorMessage}
        onPickupWithPhoto={handlePickupWithPhoto}
        onCancelAndNewScan={closePickupPlannedSheetAndUnlockScan}
        onCancelPickup={() => {
          if (aa.isAa) aa.clearAaSession();
          closePickupPlannedSheetAndGoBack();
        }}
        onPickupNextScan={handlePickupNextScan}
        additionalAddressMode={aa.isAa}
        bulkMode={aa.isAaBulk}
        onlyCamera={aa.isAa ? aa.getAaOnlyCamera() : false}
        scannedCount={aa.aaSession?.itemIds?.length ?? 0}
      />

      <PickupLabelSheet
        visible={aa.aaLabelSheetVisible}
        labels={PickupLabels || []}
        loading={aa.aaSubmitLoading}
        onClose={() => {
          // Direct API popup closed without save → clear stored AA scan session.
          const wasDirectApi = aaDirectApiRef.current;
          aaDirectApiRef.current = false;
          aa.closeAaLabelSheet();
          if (wasDirectApi) {
            aa.clearAaSession();
          }
          restartScannerPreview();
        }}
        onConfirm={async (label) => {
          const selected = aa.selectAaLabel(label);
          const kind = selected.kind;
          const directApi = aaDirectApiRef.current;
          console.log("[AA] label selected", {
            id: label?.id,
            kind,
            directApi,
            itemIds: selected.itemIds,
            item_count: selected.itemIds?.length ?? 0,
            sessionItemIds: aa.aaSessionRef.current?.itemIds,
          });

          // pickup & next scan: choose label → direct API (no photo/comment)
          if (directApi) {
            setIsLoading(true);
            try {
              let res: any;
              if (kind === "ophalen" || kind === "other") {
                res = await aa.submitAaOphalen(UserData, QRData);
              } else {
                res = await aa.submitAaSpecialty({
                  userData: UserData,
                  comment: "",
                  qrData: QRData,
                  skipComment: true,
                });
              }
              if (Boolean(res?.status)) {
                setToast({
                  top: 45,
                  text: t(res?.message || "Success"),
                  type: "success",
                  visible: true,
                });
                setAllSelectImage([]);
                setPickUpDataSave(null);
                aaDirectApiRef.current = false;
                aa.clearAaSession();
                navigation.goBack();
              } else {
                setToast({
                  top: 45,
                  text: t(res?.message || "Something went wrong"),
                  type: "error",
                  visible: true,
                });
              }
            } catch (error: any) {
              setToast({
                top: 45,
                text: ErrorHandle(error)?.message,
                type: "error",
                visible: true,
              });
            } finally {
              setIsLoading(false);
            }
            return;
          }

          // pickup with photo: Photo first for Ophalen / Close / Manco / Niet thuis
          // Manco: scanned session ids already selected — skip NoParcelModal
          lockParcelCameraCallback();
          lockCameraProofBinding(
            aa.aaSessionRef.current?.orderData ??
              PickupPlannedSheetOpen.orderData ??
              ItemsData,
          );
          const setData = async (data: any[]) => {
            try {
              if (!(data?.length > 0)) return;
              setAllSelectImage(data);
              queueCameraProofImages(data, "aa_camera_done");

              if (kind === "ophalen" || kind === "other") {
                setIsLoading(true);
                try {
                  const res: any = await aa.submitAaOphalen(UserData, QRData);
                  if (Boolean(res?.status)) {
                    setToast({
                      top: 45,
                      text: t(res?.message || "Success"),
                      type: "success",
                      visible: true,
                    });
                    setAllSelectImage([]);
                    setPickUpDataSave(null);
                    aa.clearAaSession();
                    navigation.goBack();
                  } else {
                    setToast({
                      top: 45,
                      text: t(res?.message || "Something went wrong"),
                      type: "error",
                      visible: true,
                    });
                  }
                } catch (error: any) {
                  setToast({
                    top: 45,
                    text: ErrorHandle(error)?.message,
                    type: "error",
                    visible: true,
                  });
                } finally {
                  setIsLoading(false);
                }
                return;
              }

              // Close / Manco / Niet thuis → comment then specialty API
              setComment(true);
            } finally {
              unlockParcelCameraCallback();
            }
          };
          setLatestPickupCameraSetData(setData);
          setPickUpDataSave({ setData });
          navigation.navigate("Camera", { from: "Pickup" });
        }}
      />

      <VerifyErrorSheet
        visible={verifyErrorSheet.visible}
        message={verifyErrorSheet.message}
        onClose={() => {
          setVerifyErrorSheet({ visible: false, message: "" });
          setIsVerifyingScan(false);
          isVerifyingScanRef.current = false;
          lastDetectedBarcodeRef.current = "";
          setLastDetectedBarcode("");
          restartScannerPreview();
        }}
      />

      <ScannerInfoModal
        InfoTitle={ConformationModalOpen.title}
        type={ConformationModalOpen?.type || 0}
        visible={ConformationModalOpen?.visible}
        personData={ConformationModalOpen?.personData}
        RText={ConformationModalOpen.RButtonText}
        LText={ConformationModalOpen.LButtonText}
        onPress={() => {
          if (ConformationModalOpen.RButtonText === t("Take Photo")) {
            setConformationModal((prev: any[]) => ({
              ...prev,
              visible: false,
            }));
            lockParcelCameraCallback();
            lockCameraProofBinding(
              ConformationModalOpen?.OrderData ?? ReposonseOrderData ?? ItemsData,
            );
            const setData = async (data: any[]) => {
              try {
                if (data?.length > 0) {
                  setAllSelectImage(data);
                  queueCameraProofImages(data, "pickup_camera_done");
                  setComment(true);
                }
              } finally {
                unlockParcelCameraCallback();
              }
            };
            setLatestPickupCameraSetData(setData);
            setPickUpDataSave({ setData });
            navigation.navigate("Camera", {
              from: "Pickup",
            });
          } else {
            ConformationModalOpen.onPress?.();
          }
        }}
        ProductItem={ConformationModalOpen?.ProductItem}
        OrderId={ConformationModalOpen.order_id}
        bgColor={ConformationModalOpen?.bgColor || ""}
        onClose={closeConformationModalAndUnlockScan}
        OrderData={ConformationModalOpen?.OrderData}
        delivery_btn={ConformationModalOpen?.delivery_btn}
        stopData={ConformationModalOpen?.stopData}
        NewScanText={ConformationModalOpen?.NewScanText}
        onNewScanPress={
          ConformationModalOpen?.NewScanText
            ? closeConformationModalAndUnlockScan
            : undefined
        }
        UnloadingText={ConformationModalOpen?.UnloadingText}
        onUnloadingPress={ConformationModalOpen?.onUnloadingPress}
      />
      <ScannerInfoModal
        InfoTitle={ScannerModalOpen.InfoTitle}
        type={ScannerModalOpen.type}
        visible={ScannerModalOpen.visible}
        personData={ScannerModalOpen.personData}
        RText={ScannerModalOpen.RText}
        LText={ScannerModalOpen.LText}
        onPress={ScannerModalOpen.onPress}
        ProductItem={ScannerModalOpen.ProductItem}
        OrderId={ScannerModalOpen.OrderId}
        bgColor={ScannerModalOpen?.bgColor || ""}
        onClose={() =>
          setScannerModalOpen((prev) => ({ ...prev, visible: false }))
        }
        OrderData={ScannerModalOpen?.OrderData}
        delivery_btn={ScannerModalOpen.delivery_btn}
      />

      <SignatureModal
        IsLoading={SignatureLoader}
        visible={showSig}
        defaultName={ItemsData?.display_name}
        ProductDamageList={ProductDamageList}
        skipOverview={bezorgdFlow}
        actionLabel={bezorgdFlow ? t("Next") : undefined}
        onClose={() => {
          signatureLabelRef.current = null;
          setShowSig(false);
          clearDeliveryLabelSelection();
        }}
        onPress={() => {
          deliveryTypeRef.current = true;
          setShowSig(false);
          lockParcelCameraCallback();
          lockCameraProofBinding(ReposonseOrderData ?? ItemsData);
          const setData = async (data: any[]) => {
            try {
              if (data?.length) {
                queueCameraProofImages(data, "signature_camera_done");
              }
              reopenSignatureAfterCamera(data);
            } finally {
              unlockParcelCameraCallback();
            }
          };
          setLatestDeliveryCameraSetData(setData);
          setDeliveyDataSave({
            Data: ReposonseOrderData,
            selectReason: item,
            setData,
            type: true,
          });
          navigation.navigate("Camera");
        }}
        onSave={(base64, name, damageItems, acceptanceComment, parcelDamageAccept) => {
          CustomerSignatureFun(base64, name, damageItems, acceptanceComment, parcelDamageAccept)
        }}
        onClear={() => { }}
      />

      <LoadingModal
        visible={IsLoading || showScanLoader}
        message={showScanLoader ? t("Scanning...") : t("Please wait…")}
      />
      <BottomSheet snapPoints={["15%", "90%"]} ref={bottomSheetRef}>
        <BottomSheetFlatList
          data={AllScanedData}
          keyExtractor={(item: any, index: number) => `${index}`}
          renderItem={({ item, index }: any) => (
            <PickUpBox
              index={index}
              additional_cost_label={item?.additional_cost_label}
              AllisCollapsed={true}
              downButton={true}
              LableStatus={item?.tmsstatus?.status_name}
              OrderId={item?.id}
              driver_note={item?.driver_note || ""}
              ProductItem={item?.items}
              LableBackground={item?.tmsstatus?.color}
              ItemData={item}
              external_order_id={item?.external_order_id}
              start={item?.pickup_location}
              end={item?.deliver_location}
              customerData={item?.customer}
              external_platform_data={item?.display_name}
              statusData={item?.tmsstatus}
              LacationProgress={false}
            />
          )}
          ListFooterComponent={
            DataLoader ? (
              <View style={styles.ListFooterContainer}>
                <Loader />
              </View>
            ) : null
          }
          ListEmptyComponent={
            !DataLoader ? (
              <View style={styles.ListFooterContainer}>
                <Text style={styles.Text}>{t("No Scan Order")}</Text>
              </View>
            ) : null
          }
          contentContainerStyle={{ padding: 15, paddingBottom: Math.max(bottom, 20), }}
          style={{ width: width }}
          showsVerticalScrollIndicator={false}
        />
      </BottomSheet>
      <NoParcelModal
        visible={NoParcelModalVisible}
        title={t("Select Missing Items")}
        options={NoParcelOptions}
        personData={ItemsData?.customer}
        OrderId={ItemsData?.id}
        type={1}
        onClose={() => setNoParcelModalVisible(false)}
        onSubmit={(selectedIds) => {

          if (!selectedIds || selectedIds.length === 0) {
            setToast({
              top: 45,
              text: t("Please select at least 1 item!"),
              type: "error",
              visible: true,
            });
            return;
          }
          setNoParcelItemIds(selectedIds);

          const selectedItems = selectedIds
            .map((id) => ItemsData?.items.find((i: any) => i.id === id))
            .filter(Boolean);

          setIsNoParcelFlow(true);
          setNoParcelModalVisible(false);

          setScannerModalOpen({
            visible: true,
            InfoTitle: t("Scanner Info"),
            type: 1,
            OrderData: ItemsData,
            RText: t("Take Photo"),
            LText: t("Cancel"),
            personData: ItemsData.display_name,
            ProductItem: selectedItems,
            OrderId: ItemsData?.id,
            onPress: () => {
              setScannerModalOpen((prev) => ({ ...prev, visible: false }));
              navigation.navigation("Camera", { from: "Pickup" });

              // goBackOrPopTo(navigation,"Camera", { from: "Pickup" })
            },
          });
        }}
      />
      {commentPopupMounted ? (
        <View style={styles.commentPopupHost} pointerEvents="auto">
          <ReAnimated.View
            pointerEvents="none"
            style={[styles.commentPopupBackdrop, commentPopupBackdropStyle]}
          />
          <SafeAreaView style={styles.commentPopupSafeArea}>
            <ReAnimated.View
              style={[styles.commentPopupCard, commentPopupCardStyle]}
            >
          <KeyboardAwareScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: "center",
            }}
            enableOnAndroid={true}
            extraHeight={200}
            keyboardShouldPersistTaps="handled"
          >

            <View
              style={[
                styles.CommentBox,

              ]}
            >


              <View>
                <Text style={styles.Text}>{t("Name")}</Text>
                <View style={styles.InputBox}>
                  <TextInput
                    style={styles.Input}
                    editable={false}
                    placeholderTextColor={Colors.darkText}
                    placeholder={t("Enter your name")}
                    value={UserData?.user?.username?.length > 0 ? UserData?.user?.username : UserData?.relaties?.display_name ?? ""}
                    onChangeText={setComment}
                  />
                  <Image source={Images.user} style={{ width: 18, height: 18 }} />
                </View>
              </View>
              {
                !aa.isAa &&
                shouldShowDamageInCommentModal(SelectCurrentDeliveryLabel, ItemsData) &&
                isDeliveryOrder(ItemsData) &&
                ProductDamageList?.length > 0 ? (
                  <View style={styles.CardWhite}>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        marginBottom: 8,
                        paddingHorizontal: 4,
                      }}
                    >
                      <Text style={[styles.Text, { flex: 1 }]}>{t("Parcel")}</Text>
                      {AllDamageListReason?.map((reason: any) => (
                        <Text
                          key={`hdr-${reason.id}`}
                          style={[
                            styles.Text,
                            {
                              width: 72,
                              textAlign: "center",
                              fontSize: 11,
                              color: Colors.black,
                            },
                          ]}
                        >
                          {t(reason?.title)}
                        </Text>
                      ))}
                    </View>
                    <ScrollView
                      style={{ maxHeight: height * 0.35 }}
                      nestedScrollEnabled
                      showsVerticalScrollIndicator
                      keyboardShouldPersistTaps="handled"
                    >
                      {ProductDamageList.map((parcel: any) => {
                        const parcelKey = String(parcel?.id);
                        const selectedId = parcelDamageSelections[parcelKey];
                        return (
                          <View
                            key={parcelKey}
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              paddingVertical: 8,
                              paddingHorizontal: 4,
                              borderBottomWidth: 1,
                              borderBottomColor: Colors.border,
                            }}
                          >
                            <Text
                              style={[
                                styles.Text,
                                { flex: 1, fontSize: 13 },
                              ]}
                              numberOfLines={2}
                            >
                              {parcel?.tms_product_name ||
                                `${t("Parcel")} ${parcel?.id}`}
                            </Text>
                            {AllDamageListReason?.map((reason: any) => (
                              <Pressable
                                key={`${parcelKey}-${reason.id}`}
                                onPress={() => {
                                  setParcelDamageSelections((prev) => ({
                                    ...prev,
                                    [parcelKey]: Number(reason.id),
                                  }));
                                  setCommentError("");
                                }}
                                style={{
                                  width: 72,
                                  alignItems: "center",
                                  justifyContent: "center",
                                }}
                              >
                                <CheckBox
                                  onValueChange={() => {
                                    setParcelDamageSelections((prev) => ({
                                      ...prev,
                                      [parcelKey]: Number(reason.id),
                                    }));
                                    setCommentError("");
                                  }}
                                  value={Number(selectedId) === Number(reason.id)}
                                  tintColors={{
                                    true: reason?.color || Colors.primary,
                                    false: Colors.Boxgray,
                                  }}
                                  tintColor={Colors.Boxgray}
                                  onTintColor={reason?.color || Colors.primary}
                                  onCheckColor={Colors.white}
                                  onFillColor={reason?.color || Colors.primary}
                                />
                              </Pressable>
                            ))}
                          </View>
                        );
                      })}
                    </ScrollView>
                  </View>
                ) : !aa.isAa &&
                  shouldShowDamageInCommentModal(SelectCurrentDeliveryLabel, ItemsData) ? (
                <FlatList
                  data={AllDamageListReason}
                  style={styles.CardWhite}
                  keyExtractor={(item) => item.id.toString()}
                  renderItem={({ item }) => (
                    <Pressable
                      onPress={() => {
                        setselectDamageData(item);
                        setCommentError('');
                      }}
                      style={{
                        flexDirection: 'row',
                        gap: 20,
                        alignItems: 'center',
                        paddingVertical: 10,
                        paddingHorizontal: 15,
                        borderWidth: 1,
                        borderColor: Colors.border,
                        borderRadius: 10,
                        marginBottom: 10,
                        backgroundColor: item?.color || Colors.Boxgray
                      }}
                    >
                      <CheckBox
                        onValueChange={() => {
                          setselectDamageData(item);
                          setCommentError('');
                        }}
                        value={selectDamageData?.id === item?.id}
                        tintColors={{ true: Colors.white, false: Colors.white }}
                        tintColor={Colors.white}
                        onTintColor={Colors.white}
                        onCheckColor={Colors.white}
                        onFillColor={item?.color || Colors.Boxgray}
                      />
                      <Text
                        style={{
                          fontSize: 14,
                          fontFamily: FONTS.Medium,
                          color: Colors.white,
                        }}
                      >
                        {t(item?.title)}
                      </Text>


                    </Pressable>
                  )}
                />
                ) : null
              }

              <DeliveryExtraFields
                active={commentPopupMounted}
                showLocation={doesLabelRequireLocation(SelectCurrentDeliveryLabel)}
                showHouseNumber={doesLabelRequireHouseNumber(SelectCurrentDeliveryLabel)}
                location={DeliveryLocation}
                setLocation={setDeliveryLocation}
                onCoordsChange={setDeliveryCoordsState}
                houseNumber={HouseNumber}
                setHouseNumber={setHouseNumber}
              />

              <View style={{ marginTop: 5 }}>
                <Text style={styles.Text}>
                  {t("Description")}
                  {isCommentOptional ? ` (${t("optional")})` : ''}
                </Text>
                <TextInput
                  style={[
                    styles.TextArea,
                    !!Commenterror && styles.TextAreaError,
                    !!Commenterror && mergedFieldError,
                    descriptionFocused && styles.TextAreaFocused,
                  ]}
                  value={Description}
                  onChangeText={(text) => {
                    setDescrition(text);
                    if (Commenterror) setCommentError("");
                  }}
                  placeholder={t("Type here...")}
                  multiline
                  placeholderTextColor={Colors.black}
                  numberOfLines={5}
                  textAlignVertical="top"
                  onFocus={() => setDescriptionFocused(true)}
                  onBlur={() => setDescriptionFocused(false)}
                />
                <ValidationError message={Commenterror} />
              </View>

<TouchableOpacity
  style={styles.ButtonSubmit}
  disabled={CommentLoader}
  onPress={() => {
    Keyboard.dismiss();
    void CommentFun();
  }}
>
                  {
                    CommentLoader ? (
                      <ActivityIndicator size="small" color={Colors.white} />
                    ) :
                      <Text style={[styles.Text, { color: Colors.white }]}>{t("Submit")}</Text>
                  }
                </TouchableOpacity>



            </View>
          </KeyboardAwareScrollView>
            </ReAnimated.View>
          </SafeAreaView>
        </View>
      ) : null}


      <ConformationModal
        IsVisible={AlertModalOpen.visible}
        onClose={() => setAlerModalOpen((prev) => ({ ...prev, visible: false }))}
        Title={AlertModalOpen.title}
        Icon={AlertModalOpen.Icon}
        LeftButtonText={AlertModalOpen.LButtonText}
        RightButtonText={AlertModalOpen.RButtonText}
        RightBgColor={AlertModalOpen.RButtonStyle}
        LeftBGColor={AlertModalOpen.LButtonStyle}
        RTextColor={AlertModalOpen.RColor}
        LTextColor={AlertModalOpen.LColor}
        onPress={AlertModalOpen.onPress}
        Description={AlertModalOpen.Description}
      />

      <AnimatedModal
        visible={EvetyTimeShowDeliveryLabelList}
        setVisible={setEvetyTimeShowDeliveryLabelList}
        onCancel={closeDeliveryLabelModalAndUnlockScan}
        AllDeliveyLabel={AllDeliveyLabel}
        fun={openCameraProofAfterLabelSelect}
        setSelectCurrentDeliveryLabel={handleSelectDeliveryLabel}
        AllDamageListReason={AllDamageListReason}
        setselectDamageData={setselectDamageData}
        selectDamageData={selectDamageData}
        GloblyTypeSlide={GloblyTypeSlide}
        ItemsData={ItemsData}
      />

      <SecondCustomModal SecondModal={SecondModal} />

      <InvalidQRModal
        visible={showQRError}
        message={qrErrorMessage ?? undefined}
        onScanAgain={() => {
          setShowQRError(false);
          setQrErrorMessage(null);
          lastDetectedBarcodeRef.current = "";
          setLastDetectedBarcode("");
        }}
        onEnterManually={() => {
          setShowQRError(false);
          setQrErrorMessage(null);
          lastDetectedBarcodeRef.current = "";
          setLastDetectedBarcode("");
          setManualEntryOpen(true);
        }}
        onGoBack={() => {
          setShowQRError(false);
          setQrErrorMessage(null);
          navigation.goBack();
        }}
      />
    </GestureHandlerRootView>
  );
}


const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.white,
  },
  ScannerTopArea: {
    backgroundColor: Colors.white,
    paddingHorizontal: 20,
    paddingBottom: 18,
  },
  ScannerHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  ScannerHeaderTitle: {
    fontSize: 18,
    fontFamily: FONTS.OutfitSemiBold,
    color: Colors.black,
    includeFontPadding: false,
  },
  CloseGradientWrap: {
    width: 40,
    height: 40,
    borderRadius: 4,
    overflow: "hidden",
    boxShadow: "0px 5px 15px 0px rgba(0, 0, 0, 0.05)",
  },
  CloseGradientButton: {
    width: 40,
    height: 40,
    borderRadius: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  ScannerModeTabs: {
    alignSelf: "center",
    minWidth: 210,
    height: 45,
    borderRadius: 5,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: "#E0E5EA",
    padding: 4,
    flexDirection: "row",
    alignItems: "center",
    boxShadow: "0px 5px 15px 0px rgba(0, 0, 0, 0.05)",
  },
  ScannerModeTab: {
    flex: 1,
    height: "100%",
    paddingHorizontal: 14,
    borderRadius: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  ScannerModeTabActive: {
    backgroundColor: "#4E83E7",
  },
  ScannerModeTabText: {
    fontSize: 13,
    fontFamily: FONTS.OutfitSemiBold,
    color: Colors.black,
    includeFontPadding: false,
  },
  ScannerModeTabTextActive: {
    color: Colors.white,
  },
  CameraSurface: {
    flex: 1,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    overflow: "hidden",
    backgroundColor: "#000000",
  },
  ScanOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  ScanFrameOverlayWrap: {
    position: "absolute",
  },
  AlignPillRow: {
    position: "absolute",
    left: 0,
    right: 0,
    zIndex: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  TorchButtonWrap: {
    position: "absolute",
    top: 16,
    right: 16,
    zIndex: 11,
  },
  AlignPill: {
    alignSelf: "center",
    minWidth: 138,
    height: 38,
    paddingHorizontal: 15,
    borderRadius: 40,
    // overflow: "hidden",
    // backgroundColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  AlignPillBgImage: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
    borderRadius: 40,
  },
  AlignPillText: {
    fontSize: 13,
    fontFamily: FONTS.OutfitSemiBold,
    color: Colors.white,
    includeFontPadding: false,
  },
  CircleControlButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "transparent",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  CircleControlBgImage: {
    borderRadius: 23,
  },
  CircleControlCombo: {
    width: 46,
    height: 46,
  },
  CircleControlButtonActive: {
    borderWidth: 1.5,
    borderColor: "rgba(255, 214, 10, 0.75)",
  },
  Box: {
    width: 30,
    height: 30,
    borderRadius: 4,
    backgroundColor: Colors.white,
    justifyContent: 'center',
    alignItems: 'center',

  },
  ResetButton: {
    alignSelf: 'center',
    marginBottom: 10,
    width: "90%",
    padding: 15,
    backgroundColor: Colors.lightGreen,
    borderRadius: 4,
    flexDirection: 'row',
    justifyContent: "space-between",
    alignItems: 'center',

  },
  CardWhite: {
    backgroundColor: Colors.white,
    marginTop: 10,
    borderRadius: 4,
    padding: 10
  },
  WhiteBox: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: Colors.darkText,
    height: height * 0.6,
  },
  LabelBtn: {
    width: width * 0.8,
    marginVertical: 5,
    height: 50,
    borderRadius: 4,
    justifyContent: "center",
    alignItems: "center"
  },
  TopIcon: {
    position: "absolute",
    top: 40,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    width: "100%",
    paddingHorizontal: 20,
    zIndex: 20,
  },
  ManualEntryChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 22,
    backgroundColor: "rgba(0,0,0,0.55)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.22)",
  },
  ManualEntryChipText: {
    fontSize: 13,
    fontFamily: FONTS.Medium,
    color: Colors.white,
  },
  ManualEntryPanel: {
    position: "absolute",
    left: 16,
    right: 16,
    zIndex: 25,
    borderRadius: 16,
    padding: 14,
    backgroundColor: "rgba(12,12,14,0.88)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.16)",
    gap: 12,
  },
  ManualEntryHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  ManualEntryTitle: {
    fontSize: 13,
    fontFamily: FONTS.Medium,
    color: "rgba(255,255,255,0.72)",
    letterSpacing: 0.2,
  },
  ManualEntryFields: {
    flexDirection: "row",
    gap: 10,
  },
  ManualEntryField: {
    flex: 1,
    gap: 6,
  },
  ManualEntryLabel: {
    fontSize: 11,
    fontFamily: FONTS.Medium,
    color: "rgba(255,255,255,0.5)",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  ManualEntryInput: {
    height: 44,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 16,
    fontFamily: FONTS.Medium,
    color: Colors.white,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.14)",
  },
  ManualEntrySubmit: {
    height: 44,
    borderRadius: 10,
    backgroundColor: Colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  ManualEntrySubmitDisabled: {
    opacity: 0.45,
  },
  ManualEntrySubmitText: {
    fontSize: 14,
    fontFamily: FONTS.Medium,
    color: Colors.white,
  },
  Button: {
    backgroundColor: "rgba(0,0,0,0.5)",
    padding: 10,
    borderRadius: 25,
  },
  Icons: {
    width: 24,
    height: 24,
    tintColor: Colors.white,
  },
  contentContainer: {
    // flex: 1,
    width: "100%",
    padding: 15,
    alignItems: "center",
    gap: 10,
  },
  ListFooterContainer: {
    width: "100%",
    height: width / 2,
    justifyContent: "center",
    alignItems: "center",
  },
  Text: {
    fontSize: 14,
    fontFamily: FONTS.Medium,
    color: Colors.black,
  },
  CommentContainer: {
    padding: 15,
    borderRadius: 4,
    backgroundColor: Colors.white,
  },
  commentPopupHost: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1000,
    elevation: 1000,
    justifyContent: "center",
  },
  commentPopupBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: Colors.green,
  },
  commentPopupSafeArea: {
    flex: 1,
    justifyContent: "center",
  },
  commentPopupCard: {
    flex: 1,
    width: "100%",
  },
  TextArea: {
    borderRadius: 10,
    padding: 10,
    fontSize: 14,
    backgroundColor: Colors.white,
    minHeight: 240,
    fontFamily: FONTS.Regular,
    color: Colors.black,
    marginTop: 10,
    borderWidth: 1,
    borderColor: Colors.litegray,
  },
  TextAreaFocused: {
    borderColor: Colors.primary,
  },
  TextAreaError: {
    borderColor: "#E8A0A0",
  },
  ButtonSubmit: {
    width: "100%",
    height: 50,
    backgroundColor: Colors.primary,
    borderRadius: 7,
    justifyContent: "center",
    alignItems: "center",
    marginVertical: 15,
    marginTop: 25
  },
  Error: {
    fontSize: 13,
    color: Colors.red,
    fontFamily: FONTS.Regular,
    marginTop: 10,
    marginLeft: 5,
  },
  Line: {
    marginVertical: 10,
  },
  Input: {
    width: "80%",
    fontSize: 14,
    fontFamily: FONTS.Medium,
    color: Colors.black,
  },
  InputBox: {
    width: "100%",
    backgroundColor: Colors.white,
    paddingHorizontal: 15,
    paddingVertical: Platform.OS == "android" ? 5 : 10,
    borderRadius: 7,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginVertical: 5,
  },
  CommentBox: {
    width: "90%",
    padding: 15,
    alignSelf: "center",
    // height:'80%',
    backgroundColor: Colors.background,
    borderRadius: 10,
    paddingBottom: 20,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalBox: {
    width: "80%",
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    alignItems: "center",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "600",
    textAlign: "center",
    marginBottom: 8,
  },
  modalMsg: {
    fontSize: 14,
    textAlign: "center",
    color: "#555",
    marginBottom: 16,
  },
  btnRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
  },
  modalBtn: {
    flex: 1,
    marginHorizontal: 5,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: "center",
  },
  primaryBtn: {
    backgroundColor: "#007bff",
  },
  secondaryBtn: {
    backgroundColor: "#eee",
  },
  btnText: {
    fontSize: 15,
    fontWeight: "500",
  },
  primaryText: {
    color: "#fff",
  },
  secondaryText: {
    color: "#333",
  },
});
