import apiConstants from "@/src/api/apiConstants";
import { Images } from "@/src/assets/images";
import AddCommentModal from "@/src/components/AddCommentModal";
import AdditionalStopBox from "@/src/components/AdditionalStopBox";
import AnimatedTooltip from "@/src/components/AnimatedTooltip";
import CalenderDate from "@/src/components/CalenderDate";
import { toApiDateString } from "@/src/components/DateFormate";
import DetailsHeader from "@/src/components/DetailsHeader";
import GradientActionButton from "@/src/components/GradientActionButton";
import OutlinedInputRow from "@/src/components/OutlinedInputRow";
import DropDownBox from "@/src/components/DropDownBox";
import { useErrorHandle } from "@/src/components/ErrorHandle";
import GpsPermissionSheet from "@/src/components/GpsPermissionSheet";
import GpsTrackingStartPopup from "@/src/components/GpsTrackingStartPopup";
import Loader from "@/src/components/loading";
import ParcelVerifyOverlays from "@/src/components/ParcelVerifyOverlays";
import PickupLabelSheet from "@/src/components/PickupLabelSheet";
import PickUpBox from "@/src/components/PickUpBox";
import SearchInput from "@/src/components/SearchInput";
import TwoTypeButton from "@/src/components/TwoTypeButton";
import { GlobalContextData } from "@/src/context/GlobalContext";
import { setLatestPickupCameraSetData } from "@/src/context/ParcelVerifySessionContext";
import { useParcelVerifyFlow } from "@/src/hooks/useParcelVerifyFlow";
import {
  lockParcelCameraCallback,
  unlockParcelCameraCallback,
} from "@/src/utils/parcelVerifyCameraReturn";
import {
  aaLabelRequiresComment,
  aaLabelRequiresPhoto,
  getAaPickupLabelKind,
  isAdditionalAddressType,
  MANCO_PICKUP_LABEL_ID,
  resolveAaMissedItemLabel,
  submitAdditionalAddressMissedBackorder,
  submitAdditionalAddressNotAtHome,
  submitAdditionalAddressPickupStatus,
  submitAdditionalAddressComment,
  type PickupLabel,
} from "@/src/utils/additionalAddressPickup";
import {
  openAppSettings,
  recheckLocationAccess,
  resolveLocationAccess,
  resolveScanLocationAccess,
  retryLocationPermission,
  type LocationAccessStatus,
} from "@/src/hooks/useUserGPS";
import ApiService from "@/src/utils/Apiservice";
import { getChauffeurLocation } from "@/src/utils/chauffeurLocationCache";
import { prefetchScanFreshLocation, setScanLocationRole } from "@/src/utils/scanFreshLocation";
import { Colors } from "@/src/utils/colors";
import {
  LIVE_LOCATION_REASON,
  sendDriverLocationUpdate,
} from "@/src/utils/driverLocationApi";
import { stopNativeDriverTracking } from "@/src/utils/nativeDriverLocation";
import { getActiveVerifyDeliveryLabel } from "@/src/utils/parcelVerifyDeliveryLabelStore";
import {
  buildDateTime,
  getCurrentTimeString,
  tripOff,
  tripOn,
} from "@/src/utils/regionTripApi";
import {
  doesShiftBelongToUser,
  isShiftActive,
  isShiftActiveForRegion,
  saveActiveShift,
  saveShiftToRegistry,
  saveTrackingRegion,
  wipeShiftLocalData,
  type ActiveShiftSession,
} from "@/src/utils/shiftSession";
import { FONTS } from "@/src/utils/storeData";
import { Ionicons } from "@expo/vector-icons";
import { useIsFocused } from "@react-navigation/native";
import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Animated, { Easing, LinearTransition, SlideInUp, SlideOutUp } from "react-native-reanimated";
import { useTranslation } from "react-i18next";
import {
  AppState,
  FlatList,
  Image,
  RefreshControl,
  Pressable,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { styles } from "./styles";

export default function FilterScreen({ navigation, route }: any) {
  const { item, Type } = route?.params || {};
  const [SlideType, setSlideType] = useState(item?.type || Type);
  const [tooltipVisible, setTooltipVisible] = useState(false);
  const [tooltipMessage, setTooltipMessage] = useState('');
  const Focused = useIsFocused();
  const [ScanerbtnDisableTiptool, setScanerbtnDisableTiptool] = useState(false);
  const {
    UserData,
    setUserData,
    Toast,
    setToast,
    AllRegion,
    setAllRegion,
    SelectCurrentDate,
    GloblyTypeSlide,
    setGloblyTypeSlide,
    setSelectCurrentDate,
    AllDeliveyLabel, setAllDeliveyLabel,
    setSelectCurrentDeliveryLabel,
    EffectiveDeliveryLabel,
    PinnedDeliveryLabel,
    AllDamageListReason, setAllDamageListReason,
    selectRegionData, setSelectRegionData,
    isGpsTracking, setIsGpsTracking,
    activeShift, setActiveShift,
    SelectActiveDate, setSelectActiveDate,
    setSelectActiveRegionData,
    GloblySlideTitle,
    setGloblySlideTitle,
    PickupLabels,
    setPickUpDataSave,

  } = useContext(GlobalContextData);

  const isAaList = isAdditionalAddressType(
    SlideType,
    GloblyTypeSlide || item?.type,
  );
  const [aaExpandedOrderId, setAaExpandedOrderId] = useState<string | null>(null);
  const [aaSelectedIds, setAaSelectedIds] = useState<string[]>([]);
  const [aaOrderSnapshot, setAaOrderSnapshot] = useState<any>(null);
  const [aaLabelVisible, setAaLabelVisible] = useState(false);
  const [aaListLoading, setAaListLoading] = useState(false);
  const [aaCommentVisible, setAaCommentVisible] = useState(false);
  const aaPendingLabelRef = useRef<PickupLabel | null>(null);
  const aaPhotosRef = useRef<any[]>([]);
  const initialShiftDate =
    !route?.params?.date &&
    UserData?.user?.role === "chauffeur" &&
    doesShiftBelongToUser(activeShift, UserData) &&
    activeShift?.planning_date
      ? toApiDateString(activeShift.planning_date) ||
        String(activeShift.planning_date)
      : "";
  const [SelectDate, setSelectDate] = useState<string>(
    initialShiftDate || SelectActiveDate || "",
  );
  const [IsLoading, setLoading] = useState<boolean>(false);
  const [isFetchingRegions, setIsFetchingRegions] = useState<boolean>(false);
  const [regionListLoadedDate, setRegionListLoadedDate] = useState<string>("");
  const [isPullRefreshing, setIsPullRefreshing] = useState<boolean>(false);
  const [AllFilterData, setAllFilterDataGet] = useState<object[]>([]);
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [isCollapsed, setisCollapsed] = useState<boolean>(true);
  const { ErrorHandle } = useErrorHandle();
  const [ScanBTNAvailble, setScanBTNAvailble] = useState<boolean>(
    !(
      GloblyTypeSlide == "pickup_dropoff" ||
      GloblyTypeSlide == "additional_address" ||
      item?.type == "additional_address"
    )
  );

  useEffect(() => {
    if (isAaList) {
      setScanBTNAvailble(false);
      setisCollapsed(true);
    }
  }, [isAaList]);
  const [RegionOrderData, setRegionOrderData] = useState([]);
  const [TemopryryDataStore, setTemopryryDataStore] = useState([]);
  const [TotalCountParcel, setTotalCountParcel] = useState<{ pickup: number, dropoff: number }>({ pickup: 0, dropoff: 0 });
  const [isGpsPermissionLoading, setIsGpsPermissionLoading] = useState(false);
  const [gpsPermissionSheet, setGpsPermissionSheet] = useState<{
    visible: boolean;
    reason: LocationAccessStatus | null;
  }>({ visible: false, reason: null });
  const [gpsStartPopupVisible, setGpsStartPopupVisible] = useState(false);
  const [gpsTrackingStartDate, setGpsTrackingStartDate] = useState("");
  const [gpsTrackingStartTime, setGpsTrackingStartTime] = useState("");
  const [isTripSubmitting, setIsTripSubmitting] = useState(false);
  const [isBannerClosingTrip, setIsBannerClosingTrip] = useState(false);
  const restoredShiftDateRef = useRef(false);
  const [Loading, setIsLoading] = useState(false);
  const [bulkCommentVisible, setBulkCommentVisible] = useState(false);
  const [deviceLocationStatus, setDeviceLocationStatus] =
    useState<LocationAccessStatus>('denied');
  const pendingShiftStartRef = useRef(false);
  const jumpRegionIdRef = useRef<string | null>(
    route?.params?.region_id != null ? String(route.params.region_id) : null,
  );

  const isPickupDropoffChauffeur = useMemo(
    () =>
      (GloblyTypeSlide === "pickup_dropoff" ||
        SlideType === "pickup_dropoff" ||
        Type === "pickup_dropoff" ||
        item?.type === "pickup_dropoff") &&
      UserData?.user?.role === "chauffeur",
    [GloblyTypeSlide, SlideType, Type, item?.type, UserData?.user?.role],
  );

  // Scan/open guard depends on slide type only (not role).
  const isPickupDropoffGuard =
    GloblyTypeSlide === 'pickup_dropoff' || SlideType === 'pickup_dropoff';

  const isPickupDropoffScreen =
    GloblyTypeSlide === "pickup_dropoff" ||
    SlideType === "pickup_dropoff" ||
    item?.type === "pickup_dropoff" ||
    Type === "pickup_dropoff";

  const goToRouteMap = useCallback(() => {
    const tripIsOn =
      isShiftActive(activeShift) && doesShiftBelongToUser(activeShift, UserData);
    const date = tripIsOn
      ? toApiDateString(activeShift?.planning_date) ||
        activeShift?.planning_date ||
        toApiDateString(SelectDate) ||
        SelectDate
      : toApiDateString(SelectDate) || SelectDate;
    const regionId = tripIsOn
      ? activeShift?.region_id
      : selectRegionData?.id;
    const regionName = tripIsOn
      ? activeShift?.region_name
      : selectRegionData?.name;
    if (date) setSelectActiveDate(date);
    if (regionId != null) {
      setSelectActiveRegionData({
        id: regionId,
        name: regionName,
        region_color: tripIsOn ? undefined : selectRegionData?.region_color,
      });
    }
    navigation.navigate("DriverRouteMap", {
      item: { type: "driver_route_map", item_title: "Route" },
      date,
      region_id: regionId,
      region_name: regionName,
      region_color: tripIsOn ? undefined : selectRegionData?.region_color,
    });
  }, [
    SelectDate,
    UserData,
    activeShift,
    navigation,
    selectRegionData,
    setSelectActiveDate,
    setSelectActiveRegionData,
  ]);

  const isDeviceLocationReady = deviceLocationStatus === 'granted';

  useEffect(() => {
    if (!Focused || !UserData?.user?.role) return;
    let cancelled = false;
    setScanLocationRole(UserData.user.role);

    const prepareScanLocation = async () => {
      const status = await resolveScanLocationAccess();
      if (cancelled) return;
      setDeviceLocationStatus(status);
      if (status !== 'granted') {
        setGpsPermissionSheet({ visible: true, reason: status });
      }
      if (status === 'granted') {
        prefetchScanFreshLocation();
      }
    };

    void prepareScanLocation();
    return () => {
      cancelled = true;
    };
  }, [Focused, UserData?.user?.role]);

  const userActiveShift = useMemo(
    () =>
      isPickupDropoffChauffeur && doesShiftBelongToUser(activeShift, UserData)
        ? activeShift
        : null,
    [isPickupDropoffChauffeur, activeShift, UserData],
  );

  const isShiftReadyForRegion = useMemo(() => {
    if (!userActiveShift || !selectRegionData?.id) return false;
    const sameRegion =
      String(userActiveShift.region_id) === String(selectRegionData.id);
    const activeDate =
      toApiDateString(userActiveShift.planning_date) ||
      String(userActiveShift.planning_date || "");
    const currentDate = toApiDateString(SelectDate) || String(SelectDate || "");
    return sameRegion && (!activeDate || !currentDate || activeDate === currentDate);
  }, [userActiveShift, selectRegionData?.id, SelectDate]);

  const isRouteReady = isDeviceLocationReady && isShiftReadyForRegion;

  const shiftBlockedMessage = t(
    'Please start your shift for the selected region before continuing.',
  );
  const selectRegionFirstMessage = t(
    'Please select a region first, then start your shift.',
  );

  const syncTrackingFlag = useCallback(
    (locationStatus: LocationAccessStatus, shiftActive: boolean) => {
      setDeviceLocationStatus(locationStatus);
      if (UserData?.user?.role === 'chauffeur') {
        return;
      }
      setIsGpsTracking(locationStatus === 'granted' && shiftActive);
    },
    [setIsGpsTracking, UserData?.user?.role],
  );

  const handleGpsPermissionResult = useCallback(
    (status: LocationAccessStatus) => {
      if (status === 'granted') {
        setGpsPermissionSheet({ visible: false, reason: null });
        syncTrackingFlag('granted', isShiftReadyForRegion);
        if (pendingShiftStartRef.current) {
          pendingShiftStartRef.current = false;
          if (selectRegionData) {
            setGpsTrackingStartDate(SelectDate || '');
            setGpsTrackingStartTime(getCurrentTimeString());
            setGpsStartPopupVisible(true);
          } else {
            setTooltipMessage(selectRegionFirstMessage);
            setTooltipVisible(true);
          }
        }
        return;
      }

      syncTrackingFlag(status, isShiftReadyForRegion);
      setGpsPermissionSheet({ visible: true, reason: status });
    },
    [isShiftReadyForRegion, syncTrackingFlag, selectRegionData, SelectDate, selectRegionFirstMessage],
  );

  const handleLocationIconPress = useCallback(async () => {
    setIsGpsPermissionLoading(true);
    try {
      const status = await resolveLocationAccess();
      handleGpsPermissionResult(status);
    } finally {
      setIsGpsPermissionLoading(false);
    }
  }, [handleGpsPermissionResult]);

  const handleShiftIconPress = useCallback(async () => {
    if (!isDeviceLocationReady) {
      pendingShiftStartRef.current = true;
      await handleLocationIconPress();
      return;
    }

    if (!selectRegionData) {
      setTooltipMessage(selectRegionFirstMessage);
      setTooltipVisible(true);
      return;
    }

    setGpsTrackingStartDate(SelectDate || '');
    setGpsTrackingStartTime(getCurrentTimeString());
    setGpsStartPopupVisible(true);
  }, [
    SelectDate,
    handleLocationIconPress,
    isDeviceLocationReady,
    selectRegionData,
    selectRegionFirstMessage,
    t,
  ]);

  const endPreviousTrip = useCallback(
    async (previous: ActiveShiftSession, ended_at: string) => {
      const response = await tripOff({
        UserData,
        region_id: previous.region_id,
        planning_date: previous.planning_date,
        ended_at,
      });

      if (!response?.status) {
        setToast({
          top: 45,
          text: t(response?.message) || t("Failed to close shift"),
          type: "error",
          visible: true,
        });
        return false;
      }

      const cached = getChauffeurLocation();
      if (cached.latitude && cached.longitude) {
        let capturedAtMs: number | null = null;
        let heading: number | null = null;
        let speed: number | null = null;
        let accuracy: number | null = null;
        let source: string | null = 'published_cache';
        try {
          const { getLastLocation } = await import('expo-driver-location');
          const last = await getLastLocation();
          if (last?.capturedAtMs) {
            capturedAtMs = Number(last.capturedAtMs);
            heading = last.heading ?? null;
            speed = last.speed ?? null;
            accuracy = last.accuracy ?? null;
            source = last.source ?? 'published_cache';
          }
        } catch {
          // ignore
        }
        await sendDriverLocationUpdate(
          {
            latitude: cached.latitude,
            longitude: cached.longitude,
            heading,
            speed,
            accuracy,
            capturedAtMs,
            source,
          },
          UserData,
          previous.region_id,
          previous.planning_date,
          0,
          LIVE_LOCATION_REASON.REGION_CHANGED,
        ).catch(() => undefined);
      }

      await stopNativeDriverTracking().catch(() => undefined);
      const { disableShiftLocationGuard } = await import(
        '@/src/utils/shiftLocationGuard'
      );
      await disableShiftLocationGuard().catch(() => undefined);
      await wipeShiftLocalData(previous.region_id, 'replaced_by_new_trip');
      setActiveShift(null);
      console.log('[Shift] previous trip ended before new trip', {
        region_id: previous.region_id,
        planning_date: previous.planning_date,
        ended_at,
      });
      return true;
    },
    [UserData, setActiveShift, setToast, t],
  );

  const handleGpsStartConfirm = useCallback(
    async (date: string, time: string) => {
      if (!selectRegionData) {
        setTooltipMessage(selectRegionFirstMessage);
        setTooltipVisible(true);
        return;
      }

      setIsGpsPermissionLoading(true);
      let access: LocationAccessStatus;
      try {
        access = await resolveLocationAccess();
      } finally {
        setIsGpsPermissionLoading(false);
      }
      if (access !== "granted") {
        setGpsStartPopupVisible(false);
        handleGpsPermissionResult(access);
        return;
      }

      setGpsTrackingStartDate(date);
      setGpsTrackingStartTime(time);
      setIsTripSubmitting(true);

      try {
        const started_at = buildDateTime(date, time);

        if (
          activeShift?.shiftActive &&
          String(activeShift.region_id) !== String(selectRegionData?.id)
        ) {
          const ended = await endPreviousTrip(activeShift, started_at);
          if (!ended) {
            return;
          }
        }

        const response = await tripOn({
          UserData,
          selectRegionData,
          planning_date: date,
          started_at,
        });

        if (!response?.status) {
          setToast({
            top: 45,
            text: t(response?.message) || t("Failed to start trip"),
            type: "error",
            visible: true,
          });
          return;
        }

        const session: ActiveShiftSession = {
          shiftActive: true,
          region_id: selectRegionData?.id,
          region_name: selectRegionData?.name || "",
          planning_date: date,
          started_at,
          user_id: UserData?.user?.id,
          relaties_id: UserData?.relaties?.id,
          role: UserData?.user?.role,
        };
        await saveActiveShift(session);
        await saveShiftToRegistry(session);
        setActiveShift(session);
        setSelectCurrentDate(date);
        await saveTrackingRegion({
          region_id: selectRegionData?.id,
          planning_date: date,
        });
        console.log('[Shift] ON', session);
        console.log('[Shift] ON trip API success', {
          region_id: session.region_id,
          planning_date: session.planning_date,
          started_at: session.started_at,
        });

        setGpsStartPopupVisible(false);
        syncTrackingFlag('granted', true);
        const { enableShiftLocationGuard } = await import(
          '@/src/utils/shiftLocationGuard'
        );
        await enableShiftLocationGuard(
          UserData,
          session,
          LIVE_LOCATION_REASON.TRIP_STARTED,
        );
      } catch (error: any) {
        setToast({
          top: 45,
          text: ErrorHandle(error)?.message || t("Failed to start trip"),
          type: "error",
          visible: true,
        });
      } finally {
        setIsTripSubmitting(false);
      }
    },
    [
      UserData,
      activeShift,
      endPreviousTrip,
      selectRegionData,
      selectRegionFirstMessage,
      handleGpsPermissionResult,
      syncTrackingFlag,
      setActiveShift,
      setSelectCurrentDate,
      setToast,
      t,
      ErrorHandle,
    ],
  );

  const handleGpsSheetPrimaryAction = useCallback(async () => {
    const reason = gpsPermissionSheet.reason;
    if (!reason || reason === 'granted') return;

    setIsGpsPermissionLoading(true);
    try {
      if (reason === 'denied' || reason === 'services_disabled') {
        const status = await retryLocationPermission();
        handleGpsPermissionResult(status);
        return;
      }

      await openAppSettings();
    } finally {
      setIsGpsPermissionLoading(false);
    }
  }, [gpsPermissionSheet.reason, handleGpsPermissionResult]);

  useEffect(() => {
    if (!gpsPermissionSheet.visible) return;

    const subscription = AppState.addEventListener('change', async (nextState) => {
      if (nextState !== 'active') return;

      const status = await recheckLocationAccess();
      if (status === 'granted') {
        setGpsPermissionSheet({ visible: false, reason: null });
        syncTrackingFlag('granted', isShiftReadyForRegion);
        return;
      }

      syncTrackingFlag(status, isShiftReadyForRegion);
      setGpsPermissionSheet((prev) =>
        prev.visible ? { visible: true, reason: status } : prev,
      );
    });

    return () => subscription.remove();
  }, [gpsPermissionSheet.visible, isShiftReadyForRegion, syncTrackingFlag]);

  const shouldMonitorDeviceGps =
    Focused && isPickupDropoffChauffeur;

  useEffect(() => {
    if (!shouldMonitorDeviceGps) return;

    let cancelled = false;

    const syncDeviceGpsStatus = async () => {
      if (cancelled) return;

      const status = await recheckLocationAccess();
      if (cancelled) return;

      if (status === 'granted') {
        setGpsPermissionSheet((prev) =>
          prev.visible ? { visible: false, reason: null } : prev,
        );
        syncTrackingFlag('granted', isShiftReadyForRegion);
        return;
      }

      syncTrackingFlag(status, isShiftReadyForRegion);
      setGpsPermissionSheet({ visible: true, reason: status });
    };

    syncDeviceGpsStatus();
    const intervalId = setInterval(syncDeviceGpsStatus, 4000);
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        syncDeviceGpsStatus();
      }
    });

    return () => {
      cancelled = true;
      clearInterval(intervalId);
      appStateSub.remove();
    };
  }, [shouldMonitorDeviceGps, isShiftReadyForRegion, syncTrackingFlag]);

  useEffect(() => {
    if (SelectActiveDate && !SelectDate) {
      setSelectDate(SelectActiveDate);
    }
  }, [SelectActiveDate, SelectDate]);

  // Quick jump from Route map: apply that screen's date + region.
  useEffect(() => {
    const incomingDate = route?.params?.date;
    const incomingRegionId = route?.params?.region_id;
    if (!incomingDate && incomingRegionId == null) return;

    if (incomingDate) {
      const nextDate = toApiDateString(incomingDate) || String(incomingDate);
      setSelectDate((prev) => (prev === nextDate ? prev : nextDate));
      setSelectActiveDate(nextDate);
    }
    if (incomingRegionId != null) {
      jumpRegionIdRef.current = String(incomingRegionId);
      const regionPayload = {
        id: incomingRegionId,
        name: route?.params?.region_name || "",
        region_color: route?.params?.region_color,
      };
      setSelectRegionData((prev: any) => {
        if (
          prev &&
          String(prev.id) === String(incomingRegionId) &&
          prev.name
        ) {
          return prev;
        }
        return { ...(prev || {}), ...regionPayload, name: regionPayload.name || prev?.name || "" };
      });
      setSelectActiveRegionData(regionPayload);
    }
    if (
      route?.params?.Type === "pickup_dropoff" ||
      route?.params?.item?.type === "pickup_dropoff"
    ) {
      setGloblyTypeSlide("pickup_dropoff");
    }
  }, [
    route?.params?.date,
    route?.params?.region_id,
    route?.params?.region_name,
    route?.params?.region_color,
    route?.params?.Type,
    route?.params?.item?.type,
    setGloblyTypeSlide,
    setSelectActiveDate,
    setSelectActiveRegionData,
    setSelectRegionData,
  ]);

  useEffect(() => {
    if (
      !isPickupDropoffChauffeur ||
      !isShiftReadyForRegion ||
      !selectRegionData?.id ||
      !SelectDate
    ) {
      return;
    }

    saveTrackingRegion({
      region_id: selectRegionData.id,
      planning_date: SelectDate,
    }).catch(() => undefined);
  }, [
    isPickupDropoffChauffeur,
    isShiftReadyForRegion,
    selectRegionData?.id,
    SelectDate,
  ]);


  // Restore active shift date on open / app reopen (chauffeur only).
  useEffect(() => {
    if (
      restoredShiftDateRef.current ||
      route?.params?.date ||
      !userActiveShift?.planning_date
    ) {
      return;
    }
    const shiftDate =
      toApiDateString(userActiveShift.planning_date) ||
      String(userActiveShift.planning_date);
    if (shiftDate) {
      restoredShiftDateRef.current = true;
      setSelectDate(shiftDate);
    }
  }, [userActiveShift?.planning_date, route?.params?.date]);

  const handleCloseActiveTripFromBanner = useCallback(async () => {
    if (!userActiveShift || isBannerClosingTrip) return;
    setIsBannerClosingTrip(true);
    try {
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, "0");
      const endedAt = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
      const ok = await endPreviousTrip(userActiveShift, endedAt);
      if (ok) {
        setToast({
          top: 45,
          text: t("Shift closed successfully"),
          type: "success",
          visible: true,
        });
      }
    } finally {
      setIsBannerClosingTrip(false);
    }
  }, [userActiveShift, isBannerClosingTrip, endPreviousTrip, setToast, t]);

  const getFilterDataFun = useCallback(async () => {
    const requestedDateStr = toApiDateString(SelectDate) || String(SelectDate || "");
    setIsFetchingRegions(true);
    try {
      const payload = {
        token: UserData?.user?.verify_token,
        role: UserData?.user?.role,
        relaties_id: UserData?.relaties?.id,
        user_id: UserData?.user?.id,
        date: SelectDate,
        type: GloblyTypeSlide ?? item?.type ?? Type,
      };

      const missingFields = [
        !payload.token && "token",
        !payload.role && "role",
        payload.relaties_id == null && "relaties_id",
        payload.user_id == null && "user_id",
        !payload.date && "date",
        !payload.type && "type",
      ].filter(Boolean);

      if (missingFields.length > 0) {
        console.warn("Invalid payload:", payload);
        console.warn("Missing fields:", missingFields);

        setToast({
          top: 45,
          text: "Required data is missing. Please try again.",
          type: "error",
          visible: true,
        });

        return;
      }
      console.log("payload", payload);

      const response = await ApiService(apiConstants.getOrderByDriver, {
        customData: payload,
      });

      if (response?.status) {
        const newData = Array.isArray(response?.data) ? response.data : [];
        setTemopryryDataStore(newData);
        setAllFilterDataGet(newData);

        if (newData.length === 0) {
          setRegionOrderData([]);
          if (selectRegionData?.id) {
            await RegionDetailsDataFun(selectRegionData);
          }

          return;
        }

        let selectedRegion: any = null;

        const jumpId = jumpRegionIdRef.current;
        if (jumpId) {
          const jumpedRegion = newData.find(
            (region: any) => String(region?.id) === jumpId,
          );
          if (jumpedRegion) {
            selectedRegion = jumpedRegion;
            jumpRegionIdRef.current = null;
          }
        }

        // Prefer active shift region when Filter opens / refreshes
        const activeShiftDate =
          toApiDateString(userActiveShift?.planning_date) ||
          String(userActiveShift?.planning_date || "");
        const currentApiDate =
          toApiDateString(SelectDate) || String(SelectDate || "");
        const isViewingActiveShiftDate = Boolean(
          userActiveShift && activeShiftDate && activeShiftDate === currentApiDate,
        );

        let activeShiftRegionMissing = false;
        if (!selectedRegion && isViewingActiveShiftDate && userActiveShift?.region_id != null) {
          const shiftRegion = newData.find(
            (region: any) =>
              String(region?.id) === String(userActiveShift.region_id),
          );
          if (shiftRegion) {
            selectedRegion = shiftRegion;
          } else {
            activeShiftRegionMissing = true;
          }
        }

        if (!selectedRegion && activeShiftRegionMissing) {
          // Active trip's region is not in this date's list: keep dropdown blank
          // unless the user already picked a valid region from this list.
          const userPickedInList = selectRegionData?.id
            ? newData.find(
                (region: any) =>
                  String(region?.id) === String(selectRegionData.id),
              )
            : null;
          selectedRegion = userPickedInList || null;
        } else if (!selectedRegion && selectRegionData?.id) {
          const matchedRegion = newData.find(
            (region: any) => String(region?.id) === String(selectRegionData.id),
          );
          selectedRegion = matchedRegion || newData[0] || null;
        } else if (!selectedRegion) {
          selectedRegion = newData[0] || null;
        }

        setTotalCountParcel({
          pickup: selectedRegion?.pickup_orders?.length || 0,
          dropoff: selectedRegion?.deliver_orders?.length || 0,
        });

        if (selectedRegion?.id) {
          if (String(selectedRegion.id) !== String(selectRegionData?.id ?? "")) {
            setSelectRegionData(selectedRegion);
          }
        } else {
          setSelectRegionData(null);
        }

        const regionForDetails = selectedRegion?.id ? selectedRegion : null;

        if (regionForDetails?.id) {
          await RegionDetailsDataFun(regionForDetails);
        } else {
          setRegionOrderData([]);
        }
      } else {
        setAllFilterDataGet([]);
        setTemopryryDataStore([]);
        setTotalCountParcel({ pickup: 0, dropoff: 0 });
        setSelectRegionData(null);
        setRegionOrderData([]);

        if (response?.message && response?.message !== "No Data Found.") {
          setToast({
            top: 45,
            text: response?.message || "Something went wrong",
            type: "error",
            visible: true,
          });
        }
      }
    } catch (error: any) {
      console.warn("Get FilterWise Data Error:", error?.message || error);

      setAllFilterDataGet([]);
      setTemopryryDataStore([]);
      setTotalCountParcel({ pickup: 0, dropoff: 0 });
      setSelectRegionData(null);
      setRegionOrderData([]);

      setToast({
        top: 45,
        text: ErrorHandle(error)?.message || "Something went wrong",
        type: "error",
        visible: true,
      });
    } finally {
      setIsFetchingRegions(false);
      if (requestedDateStr) {
        setRegionListLoadedDate(requestedDateStr);
      }
    }
  }, [
    SelectDate,
    UserData,
    GloblyTypeSlide,
    item?.type,
    Type,
    selectRegionData?.id,
    userActiveShift,
  ]);

  const handlePullRefresh = useCallback(async () => {
    setIsPullRefreshing(true);
    try {
      await getFilterDataFun();
    } finally {
      setIsPullRefreshing(false);
    }
  }, [getFilterDataFun]);

  const parcelVerifyFlow = useParcelVerifyFlow({
    slideType: SlideType ?? GloblyTypeSlide ?? item?.type ?? Type,
    selectCurrentDate: SelectDate || SelectCurrentDate,
    source: 'filter',
    isScanRoute: false,
    isManualDirectVerify: true,
    onSuccess: getFilterDataFun,
    onGoToListPage: getFilterDataFun,
  });

  const handleParcelManualVerify = useCallback(
    ({
      order_id,
      item_id,
      item,
    }: {
      order_id: number | string;
      item_id: number | string;
      item?: any;
    }) => {
      if (isPickupDropoffGuard && !isRouteReady) {
        if (!isDeviceLocationReady) {
          handleLocationIconPress();
          return;
        }
        setTooltipMessage(shiftBlockedMessage);
        setTooltipVisible(true);
        return;
      }
      parcelVerifyFlow.startVerify({ order_id, item_id, item });
    },
    [
      isPickupDropoffGuard,
      isRouteReady,
      isDeviceLocationReady,
      handleLocationIconPress,
      shiftBlockedMessage,
      parcelVerifyFlow,
    ],
  );

  useEffect(() => {
    const keepLabel =
      EffectiveDeliveryLabel != null ||
      PinnedDeliveryLabel != null ||
      getActiveVerifyDeliveryLabel() != null ||
      parcelVerifyFlow.comment ||
      parcelVerifyFlow.showSig ||
      parcelVerifyFlow.evetyTimeShowDeliveryLabelList ||
      parcelVerifyFlow.alertModalOpen?.visible;
    if (!keepLabel) {
      setSelectCurrentDeliveryLabel(null);
    }
  }, [
    parcelVerifyFlow.comment,
    parcelVerifyFlow.showSig,
    parcelVerifyFlow.evetyTimeShowDeliveryLabelList,
    parcelVerifyFlow.alertModalOpen?.visible,
    EffectiveDeliveryLabel,
    PinnedDeliveryLabel,
    setSelectCurrentDeliveryLabel,
  ]);

  useEffect(() => {
    if (UserData !== null && Focused && SelectDate) {
      getFilterDataFun();
      if (SelectDate) {
        setSelectCurrentDate(SelectDate);
      }
    }
    const currentType = Type || item?.type;
    setSlideType(currentType);
    if (currentType) setGloblyTypeSlide(currentType);
    if (item?.item_title) {
      setGloblySlideTitle(item.item_title);
    }
    const shouldAllowNavigation = currentType === "pickup_dropoff";
    setScanBTNAvailble(!shouldAllowNavigation);
  }, [
    SelectDate,
    UserData,
    Focused,
    Type,
    item,
    setGloblyTypeSlide,
  ]);

  const RegionDetailsDataFun = async (
    selectRegion = selectRegionData,
  ) => {
    if (!selectRegion?.id) {
      setRegionOrderData([]);
      return null;
    }

    try {
      if (RegionOrderData.length === 0) {
        setLoading(true);
      }

      const payload = {
        token: UserData?.user?.verify_token,
        role: UserData?.user?.role,
        relaties_id: UserData?.relaties?.id,
        user_id: UserData?.user?.id,
        date: SelectDate,
        type: GloblyTypeSlide ?? item?.type ?? Type,
        region_id: selectRegion?.id,
      };

      const response = await ApiService(
        apiConstants.get_tms_orders_flat_by_region,
        {
          customData: payload,
        },
      );

      if (response?.status) {
        if (AllDamageListReason?.length == 0) {
          setAllDamageListReason(response?.damaged_parcel || [])
        }
    
          setAllDeliveyLabel(response?.delivery_label_title_map || []);
      
        setRegionOrderData(
          Array.isArray(response?.data)
            ? response.data
            : [],
        );
      } else {
        setRegionOrderData([]);

        if (response?.message !== 'No Data Found.') {
          setToast({
            top: 45,
            text: response?.message || 'Something went wrong',
            type: 'error',
            visible: true,
          });
        }
      }

      return response;
    } catch (error: any) {
      setRegionOrderData([]);

      setToast({
        top: 45,
        text: ErrorHandle(error)?.message || 'Something went wrong',
        type: 'error',
        visible: true,
      });

      return null;
    } finally {
      setLoading(false);
    }
  };

  const handleRegionSelect = useCallback(
    async (region: any) => {
      if (!region?.id) {
        setSelectRegionData(null);
        setRegionOrderData([]);
        return;
      }

      setSelectRegionData(region);

      if (!isPickupDropoffChauffeur) {
        await RegionDetailsDataFun(region);
        return;
      }

      // Viewing another region never ends the active trip; only starting a
      // new trip (handleGpsStartConfirm) replaces it.
      const isActiveTripRegion = isShiftActiveForRegion(activeShift, region.id);
      if (isActiveTripRegion) {
        await saveTrackingRegion({
          region_id: region.id,
          planning_date: activeShift!.planning_date,
        });
      }
      syncTrackingFlag(deviceLocationStatus, isActiveTripRegion);
      await RegionDetailsDataFun(region);
    },
    [
      SelectDate,
      UserData,
      activeShift,
      deviceLocationStatus,
      isPickupDropoffChauffeur,
      setActiveShift,
      syncTrackingFlag,
    ],
  );

  const FilterData = useMemo(() => {
    const q = search?.trim().toLowerCase();
    if (!q) return RegionOrderData ?? [];

    const cleaned = q.startsWith('#') ? q.slice(1) : q;
    const parts = cleaned.split(/\s+/);
    const idPart = parts[0];
    const namePart = parts.slice(1).join(' ').trim();

    return (RegionOrderData ?? []).filter((item: any) => {
      const isAdditionalStop = item?.row_type === 'additional_address';
      const itemId = item?.id?.toString().toLowerCase() ?? '';
      const itemName = isAdditionalStop
        ? (item?.name?.toLowerCase() ?? '')
        : (item?.display_name?.toLowerCase() ?? '');
      const itemExtId = item?.external_order_id?.toString().toLowerCase() ?? '';
      const itemAddress = isAdditionalStop
        ? (item?.address?.toLowerCase() ?? '')
        : '';
      const itemRoute = isAdditionalStop
        ? (item?.route_name?.toLowerCase() ?? '')
        : '';

      if (namePart) {
        return itemId.includes(idPart) && itemName.includes(namePart);
      }

      return (
        itemId.includes(cleaned) ||
        itemName.includes(cleaned) ||
        itemExtId.includes(cleaned) ||
        itemAddress.includes(cleaned) ||
        itemRoute.includes(cleaned)
      );
    });
  }, [search, RegionOrderData]);

  const listOrderIds = useMemo(
    () =>
      (RegionOrderData ?? [])
        .filter((item: any) => item?.row_type !== 'additional_address')
        .map((item: any) => item?.id)
        .filter((id: any) => id != null),
    [RegionOrderData],
  );

  const showBulkCommentButton =
    isPickupDropoffChauffeur &&
    isShiftReadyForRegion &&
    !!SelectDate &&
    activeShift?.planning_date === SelectDate &&
    listOrderIds.length > 0;

  const handleBulkCommentSubmit = useCallback(
    (comment: string) => {
      console.log('[BulkComment] submit', {
        comment,
        order_ids: listOrderIds,
        region_id: selectRegionData?.id,
        planning_date: SelectDate,
      });
    },
    [listOrderIds, selectRegionData?.id, SelectDate],
  );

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
        type: GloblyTypeSlide,
      };
      const res = await ApiService(apiConstants.revert_order_item_status, {
        customData: payload,
      });
      console.log("ReversParcelFun", res);

      if (res?.status) {
        setToast({
          top: 45,
          text: t(res?.message) || t("Success to update status"),
          type: "success",
          visible: true,
        });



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

  useEffect(() => {
    if (selectRegionData?.id && AllFilterData?.length > 0) {
      const matchedRegion = TemopryryDataStore.find(
        (item: any) => String(item?.id) === String(selectRegionData?.id),
      );
      setTotalCountParcel({
        pickup: matchedRegion?.pickup_orders?.length || 0,
        dropoff: matchedRegion?.deliver_orders?.length || 0,
      });
    } else {
      setTotalCountParcel({ pickup: 0, dropoff: 0 });
    }
    if (!isShiftReadyForRegion) {
      syncTrackingFlag(deviceLocationStatus, false);
    }
  }, [
    selectRegionData,
    AllFilterData,
    TemopryryDataStore,
    isShiftReadyForRegion,
    deviceLocationStatus,
    syncTrackingFlag,
  ]);

  const activeShiftDateStr =
    toApiDateString(userActiveShift?.planning_date) ||
    String(userActiveShift?.planning_date || "");
  const currentDateStr = toApiDateString(SelectDate) || String(SelectDate || "");
  const isOnActiveShiftDate =
    Boolean(activeShiftDateStr) && activeShiftDateStr === currentDateStr;
  const activeShiftRegionInList = Boolean(
    userActiveShift &&
      isOnActiveShiftDate &&
      AllFilterData.some(
        (r: any) => String(r?.id) === String(userActiveShift.region_id),
      ),
  );
  const isCurrentDateLoaded =
    Boolean(currentDateStr) &&
    !isFetchingRegions &&
    regionListLoadedDate === currentDateStr;
  const showActiveShiftBanner =
    Boolean(userActiveShift) &&
    isCurrentDateLoaded &&
    !IsLoading &&
    (!isShiftReadyForRegion || (isOnActiveShiftDate && !activeShiftRegionInList));
  const activeShiftBannerMessage =
    isOnActiveShiftDate && !activeShiftRegionInList
      ? `${t("Trip is active for")} ${activeShiftDateStr}, ${t("but region is not available")}`
      : `${t("Trip is active for")} ${userActiveShift?.region_name || activeShiftDateStr} (${activeShiftDateStr})`;

  return (
    <SafeAreaView style={styles.container}>
      <View style={{ zIndex: 20, backgroundColor: Colors.white }}>
        <DetailsHeader
          title={t(item?.item_title || GloblySlideTitle || "")}
          right={
            isPickupDropoffScreen ? (
              <GradientActionButton
                onPress={goToRouteMap}
                borderRadius={5}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityLabel={t("Route")}
              >
                <Ionicons name="map-outline" size={20} color={Colors.white} />
              </GradientActionButton>
            ) : null
          }
        />
      </View>
      <Animated.View
        layout={LinearTransition.duration(350).easing(Easing.out(Easing.cubic))}
        style={{ overflow: "hidden", zIndex: 10 }}
      >
        {showActiveShiftBanner ? (
          <Animated.View
            entering={SlideInUp.duration(1500).easing(Easing.out(Easing.cubic))}
            exiting={SlideOutUp.duration(600).easing(Easing.inOut(Easing.cubic))}
            style={{
              width: "100%",
              backgroundColor: "#FFD9D9",
              paddingHorizontal: 14,
              paddingVertical: 8,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              borderBottomLeftRadius: 6,
              borderBottomRightRadius: 6,
            }}
          >
            <Text
              style={{
                flex: 1,
                color: "#FF0000",
                fontSize: 12.5,
                lineHeight: 16,
                fontFamily: FONTS.Medium,
              }}
              numberOfLines={2}
            >
              {activeShiftBannerMessage}
            </Text>
            <Pressable
              onPress={handleCloseActiveTripFromBanner}
              disabled={isBannerClosingTrip}
              style={{
                backgroundColor: "#E52525",
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderRadius: 5,
                opacity: isBannerClosingTrip ? 0.65 : 1,
              }}
            >
              <Text
                style={{
                  color: Colors.white,
                  fontSize: 12,
                  fontFamily: FONTS.SemiBold,
                }}
                numberOfLines={1}
              >
                {isBannerClosingTrip ? t("Closing...") : t("Close Trip")}
              </Text>
            </Pressable>
          </Animated.View>
        ) : null}
      </Animated.View>
      <View style={styles.wrapper}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.ContainerStyle}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          nestedScrollEnabled
          refreshControl={
            <RefreshControl
              refreshing={isPullRefreshing}
              onRefresh={handlePullRefresh}
            />
          }
        >
          <OutlinedInputRow
            active={Boolean(SelectDate)}
            right={
              <GradientActionButton onPress={() => setisCollapsed(!isCollapsed)}>
                <Ionicons
                  name={isCollapsed ? "chevron-down" : "chevron-up"}
                  size={20}
                  color={Colors.white}
                />
              </GradientActionButton>
            }
          >
            <CalenderDate date={SelectDate} setDate={setSelectDate} borderless />
          </OutlinedInputRow>

          <OutlinedInputRow
            active={Boolean(selectRegionData?.id)}
            right={
              !isAaList ? (
                <>
                  <GradientActionButton
                    onPress={async () => {
                      if (isPickupDropoffGuard && !isRouteReady) {
                        if (!isDeviceLocationReady) {
                          await handleLocationIconPress();
                          return;
                        }
                        setTooltipMessage(shiftBlockedMessage);
                        setTooltipVisible(true);
                        return;
                      }
                      navigation.navigate('Scanner', {
                        fun: getFilterDataFun,
                        type: SlideType,
                        is_scan: false,
                      });
                    }}
                  >
                    <Ionicons name="scan-outline" size={20} color={Colors.white} />
                  </GradientActionButton>
                  <AnimatedTooltip
                    visible={ScanerbtnDisableTiptool}
                    message={t("GPS/Location Services must be enabled before you can scan.")}
                    onClose={() => setScanerbtnDisableTiptool(false)}
                    style={{ top: "14%", right: 10 }}
                  />
                </>
              ) : null
            }
          >
            <DropDownBox
              data={AllFilterData}
              value={selectRegionData}
              setValue={handleRegionSelect}
              labelFieldKey="name"
              valueFieldKey="id"
              ContainerStyle={styles.BlueInputInner}
              borderless
            />
          </OutlinedInputRow>
          <View style={[styles.Flex, styles.SearchRow]}>
            <SearchInput
              value={search}
              setValue={setSearch}
              suggestions={RegionOrderData}
              placeholder={t("Search by ID and name") + "..."}
              onSelect={() => { }}
              inputContainerStyle={styles.SearchInputContainer}
              containerStyle={{
                flex:
                  isPickupDropoffChauffeur &&
                    selectRegionData?.id &&
                    !isShiftReadyForRegion
                    ? 1 / 1.05
                    : 1,
              }}
            />
            {isPickupDropoffChauffeur &&
              selectRegionData?.id &&
              !isShiftReadyForRegion && (
                <TouchableOpacity
                  style={[
                    styles.button,
                    {
                      backgroundColor: Colors.red,
                      opacity: isGpsPermissionLoading ? 0.6 : 1,
                    },
                  ]}
                  onPress={
                    isDeviceLocationReady
                      ? handleShiftIconPress
                      : handleLocationIconPress
                  }
                  activeOpacity={0.8}
                  disabled={isGpsPermissionLoading}
                >
                  <Ionicons
                    name={isDeviceLocationReady ? 'car-sport' : 'location'}
                    size={22}
                    color={Colors.white}
                  />
                </TouchableOpacity>
              )}
          </View>
          <View style={styles.CountContainer}>
            <View style={styles.CountHalf}>
              <Text style={styles.CountContainerText} numberOfLines={1}>
                {`${t("Pick Up")} - ${TotalCountParcel.pickup}`}
              </Text>
            </View>
            <View
              style={[
                styles.CountDivider,
                { backgroundColor: "rgba(255, 255, 255, 0.45)" },
              ]}
            />
            <View style={styles.CountHalf}>
              <Text style={styles.CountContainerText} numberOfLines={1}>
                {`${t("Drop")} - ${TotalCountParcel.dropoff}`}
              </Text>
            </View>
          </View>

          {selectRegionData && AllFilterData?.length > 0 ? (
            <FlatList
              data={FilterData}
              ListEmptyComponent={() =>
                IsLoading ? null : (
                  <View style={styles.FooterContainer}>
                    <Text style={[styles.Text, { color: Colors.darkText }]}>
                      {t("No Order Found")}
                    </Text>
                  </View>
                )
              }
              ListFooterComponent={() => {
                return IsLoading ? (
                  <View style={styles.FooterContainer}>
                    <Loader />
                  </View>
                ) : null;
              }}
              scrollEnabled={false}
              initialNumToRender={10}
              maxToRenderPerBatch={10}
              windowSize={5}
              removeClippedSubviews={true}
              updateCellsBatchingPeriod={30}
              contentContainerStyle={{ gap: 15 }}
              keyExtractor={(item: any, index) =>
                item?.row_type === 'additional_address'
                  ? `aa-${item?.route_stop_id ?? item?.assignment_id ?? item?.id ?? index}`
                  : `order-${item?.id ?? index}`
              }
              renderItem={({ item, index }) => {
                // Stop rows (row_type additional_address): AdditionalStopBox, no checkbox
                // (same as pickup_dropoff). Orders keep the AA accordion + checkbox flow.
                if (item?.row_type === 'additional_address') {
                  return <AdditionalStopBox item={item} index={index} />;
                }

                const orderKey = String(item?.id ?? '');
                const expanded = isAaList
                  ? aaExpandedOrderId === orderKey
                  : isCollapsed;

                return (
                  <PickUpBox
                    AllisCollapsed={expanded}
                    downButton={isAaList}
                    index={index}
                    onParcelManualVerify={
                      isAaList ? undefined : handleParcelManualVerify
                    }
                    LableStatus={item?.tmsstatus?.status_name}
                    OrderId={item?.id}
                    ProductItem={item?.items}
                    driver_note={item?.driver_note || ""}
                    LableBackground={item?.tmsstatus?.color}
                    additional_cost_label={item?.additional_cost_label}
                    onPress={() => {
                      if (isAaList) return;
                      if (
                        ScanBTNAvailble ||
                        (isPickupDropoffGuard && !isRouteReady)
                      ) {
                        if (isPickupDropoffGuard && !isRouteReady) {
                          if (!isDeviceLocationReady) {
                            handleLocationIconPress();
                            return;
                          }
                          setTooltipMessage(shiftBlockedMessage);
                          setTooltipVisible(true);
                        }
                        return;
                      }
                      navigation.navigate("Details", { item, type: SlideType });
                    }}
                    start={item?.pickup_location}
                    end={item?.deliver_location}
                    customerData={item?.customer}
                    external_platform_data={item?.display_name}
                    external_order_id={item?.external_order_id}
                    ItemData={item}
                    statusData={item?.tmsstatus}
                    backOrder={true}
                    selectableParcels={isAaList && aaExpandedOrderId === orderKey}
                    selectedParcelIds={
                      isAaList && aaExpandedOrderId === orderKey
                        ? aaSelectedIds
                        : []
                    }
                    onToggleParcelId={(id: any) => {
                      const key = String(id);
                      setAaSelectedIds((prev) =>
                        prev.includes(key)
                          ? prev.filter((x) => x !== key)
                          : [...prev, key],
                      );
                    }}
                    onExpandChange={(open: boolean, orderId: any, order: any) => {
                      if (!isAaList) return;
                      if (open) {
                        setAaExpandedOrderId(String(orderId));
                        setAaOrderSnapshot(order);
                        setAaSelectedIds([]);
                      } else if (String(orderId) === aaExpandedOrderId) {
                        setAaExpandedOrderId(null);
                        setAaSelectedIds([]);
                        setAaOrderSnapshot(null);
                      }
                    }}
                  />
                );
              }}
            />
          ) : IsLoading ? (
            <View style={styles.FooterContainer}>
              <Loader />
            </View>
          ) : (
            <View style={styles.FooterContainer}>
              <Text style={[styles.Text, { color: Colors.darkText }]}>
                {t("No Order Found")}
              </Text>
            </View>
          )}
        </ScrollView>

        {isAaList ? (
          <View
            style={{
              padding: 14,
              borderTopWidth: 1,
              borderTopColor: Colors.litegray,
              backgroundColor: Colors.white,
            }}
          >
            <Pressable
              disabled={aaSelectedIds.length === 0 || aaListLoading}
              onPress={() => setAaLabelVisible(true)}
              style={{
                minHeight: 48,
                borderRadius: 8,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: Colors.primary,
                opacity: aaSelectedIds.length === 0 || aaListLoading ? 0.45 : 1,
              }}
            >
              <Text
                style={{
                  color: Colors.white,
                  fontSize: 16,
                  fontFamily: "System",
                  fontWeight: "600",
                }}
              >
                {t("Next")}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      <PickupLabelSheet
        visible={aaLabelVisible}
        labels={PickupLabels || []}
        loading={aaListLoading}
        onClose={() => setAaLabelVisible(false)}
        onConfirm={async (label) => {
          aaPendingLabelRef.current = label;
          setAaLabelVisible(false);
          const kind = getAaPickupLabelKind(label);
          console.log("[AA][List] label", { id: label?.id, kind, aaSelectedIds });

          const runOphalen = async () => {
            setAaListLoading(true);
            try {
              const res: any = await submitAdditionalAddressPickupStatus({
                userData: UserData,
                orderId: aaOrderSnapshot?.id ?? aaExpandedOrderId,
                itemIds: aaSelectedIds,
                pickupStatusId: label.id,
                type: "additional_address",
              });
              if (Boolean(res?.status)) {
                setToast({
                  top: 45,
                  text: t(res?.message || "Success"),
                  type: "success",
                  visible: true,
                });
                setAaSelectedIds([]);
                setAaExpandedOrderId(null);
                setAaOrderSnapshot(null);
                getFilterDataFun?.();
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
              setAaListLoading(false);
            }
          };

          // Manco: same No-parcel step after select → photo → comment
          // (list already selected items via accordion checkboxes)
          if (aaLabelRequiresPhoto(label)) {
            // Lock + register so CustomCamera runs this AA callback, not
            // useParcelVerifyFlow's pickup handler (its comment modal can't submit AA).
            lockParcelCameraCallback();
            const setData = async (data: any[]) => {
              try {
                if (!(data?.length > 0)) return;
                aaPhotosRef.current = data;
                if (kind === "ophalen" || kind === "other") {
                  await runOphalen();
                  return;
                }
                setAaCommentVisible(true);
              } finally {
                unlockParcelCameraCallback();
              }
            };
            setLatestPickupCameraSetData(setData);
            setPickUpDataSave({ setData });
            navigation.navigate("Camera", { from: "Pickup" });
            return;
          }

          if (aaLabelRequiresComment(label)) {
            setAaCommentVisible(true);
            return;
          }

          await runOphalen();
        }}
      />

      <AddCommentModal
        IsVisible={aaCommentVisible}
        setIsVisible={setAaCommentVisible}
        fun={async (commentText: string) => {
          const label = aaPendingLabelRef.current;
          const kind = getAaPickupLabelKind(label);
          const orderId = aaOrderSnapshot?.id ?? aaExpandedOrderId;
          if (!orderId || !aaSelectedIds.length) return false;
          setAaListLoading(true);
          try {
            let res: any;

            if (kind === "niet_thuis") {
              // Details: comment → is_customer_not_at_home (no item_id)
              const commentRes = await submitAdditionalAddressComment({
                userData: UserData,
                orderId,
                comment: commentText,
              });
              if (!Boolean(commentRes?.status)) {
                setToast({
                  top: 45,
                  text: t(commentRes?.message || "Failed to save comment"),
                  type: "error",
                  visible: true,
                });
                return false;
              }
              res = await submitAdditionalAddressNotAtHome({
                userData: UserData,
                orderId,
                type: "additional_address",
              });
            } else {
              // Manco (16): update-order-item-status (multi_pickup_status=16, no qr_data)
              // Close (64): Details BackOrderFun missed_backorder → then comment
              res =
                kind === "manco"
                  ? await submitAdditionalAddressPickupStatus({
                      userData: UserData,
                      orderId,
                      itemIds: aaSelectedIds,
                      pickupStatusId: MANCO_PICKUP_LABEL_ID,
                      type: "additional_address",
                    })
                  : await submitAdditionalAddressMissedBackorder({
                      userData: UserData,
                      orderId,
                      itemIds: aaSelectedIds,
                      itemLabel: resolveAaMissedItemLabel(aaOrderSnapshot),
                    });
              if (!Boolean(res?.status)) {
                setToast({
                  top: 45,
                  text: t(res?.message || "Something went wrong"),
                  type: "error",
                  visible: true,
                });
                return false;
              }
              const commentRes = await submitAdditionalAddressComment({
                userData: UserData,
                orderId,
                comment: commentText,
              });
              if (!Boolean(commentRes?.status)) {
                setToast({
                  top: 45,
                  text: t(commentRes?.message || "Failed to save comment"),
                  type: "error",
                  visible: true,
                });
                return false;
              }
            }

            if (Boolean(res?.status)) {
              setToast({
                top: 45,
                text: t(res?.message || "Success"),
                type: "success",
                visible: true,
              });
              setAaCommentVisible(false);
              setAaSelectedIds([]);
              setAaExpandedOrderId(null);
              setAaOrderSnapshot(null);
              aaPhotosRef.current = [];
              getFilterDataFun?.();
              return true;
            }
            setToast({
              top: 45,
              text: t(res?.message || "Something went wrong"),
              type: "error",
              visible: true,
            });
            return false;
          } catch (error: any) {
            setToast({
              top: 45,
              text: ErrorHandle(error)?.message,
              type: "error",
              visible: true,
            });
            return false;
          } finally {
            setAaListLoading(false);
          }
        }}
      />

      <AnimatedTooltip
        visible={tooltipVisible}
        message={tooltipMessage}
        onClose={() => setTooltipVisible(false)}
      />

      <GpsTrackingStartPopup
        visible={gpsStartPopupVisible}
        mode="start"
        initialDate={gpsTrackingStartDate || SelectDate}
        initialTime={gpsTrackingStartTime || getCurrentTimeString()}
        regionName={selectRegionData?.name || ""}
        loading={isTripSubmitting || isGpsPermissionLoading}
        onClose={() => setGpsStartPopupVisible(false)}
        onConfirm={handleGpsStartConfirm}
      />
      <GpsPermissionSheet
        visible={gpsPermissionSheet.visible}
        reason={gpsPermissionSheet.reason}
        loading={isGpsPermissionLoading}
        onClose={() => {
          pendingShiftStartRef.current = false;
          setGpsPermissionSheet({ visible: false, reason: null });
        }}
        onPrimaryAction={handleGpsSheetPrimaryAction}
      />

      <AddCommentModal
        IsVisible={bulkCommentVisible}
        setIsVisible={setBulkCommentVisible}
        fun={handleBulkCommentSubmit}
      />

      <ParcelVerifyOverlays flow={parcelVerifyFlow} navigation={navigation} />
    </SafeAreaView>
  );
}
