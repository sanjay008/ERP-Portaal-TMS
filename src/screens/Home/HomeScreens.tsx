import apiConstants from "@/src/api/apiConstants";
import { Images } from "@/src/assets/images";
import AdditionalAddressChoiceSheet from "@/src/components/AdditionalAddressChoiceSheet";
import { useErrorHandle } from "@/src/components/ErrorHandle";
import GpsPermissionSheet from "@/src/components/GpsPermissionSheet";
import GpsTrackingStartPopup from "@/src/components/GpsTrackingStartPopup";
import Loader from "@/src/components/loading";
import { GlobalContextData } from "@/src/context/GlobalContext";
import { normalizePickupLabels } from "@/src/utils/additionalAddressPickup";
import {
  type LocationAccessStatus,
  openAppSettings,
  recheckLocationAccess,
  resolveLocationAccess,
  resolveScanLocationAccess,
  retryLocationPermission,
} from "@/src/hooks/useUserGPS";
import {
  REJECTION_SLIDE_TYPE,
  resetRejectionSession,
} from "@/src/screens/Rejection/rejectionSession";
import ApiService from "@/src/utils/Apiservice";
import { bootstrapAppDateTime } from "@/src/utils/appDateTime";
import { getOtaVersionLine } from "@/src/utils/appVersionMeta";
import { getChauffeurLocation } from "@/src/utils/chauffeurLocationCache";
import { Colors } from "@/src/utils/colors";
import {
  LIVE_LOCATION_REASON,
  REQUIRED_CHAUFFEUR_ROLE,
  sendDriverLocationUpdate,
} from "@/src/utils/driverLocationApi";
import { setScanLocationRole } from "@/src/utils/scanFreshLocation";
import { stopNativeDriverTracking } from "@/src/utils/nativeDriverLocation";
import {
  buildDateTime,
  getCurrentTimeString,
  tripOff,
} from "@/src/utils/regionTripApi";
import { disableShiftLocationGuard } from "@/src/utils/shiftLocationGuard";
import {
  doesShiftBelongToUser,
  isShiftActive,
  wipeShiftLocalData,
} from "@/src/utils/shiftSession";
import { getData } from "@/src/utils/storeData";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import Constants from "expo-constants";
import React, { useCallback, useContext, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  AppState,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  Text,
  View,
} from "react-native";
import { styles } from "./styles";

const PREMIUM_HOME_USER_IDS = new Set(["785"]);

const SlideItem = React.memo(
  function SlideItem({
    item,
    onPress,
    premium,
  }: {
    item: any;
    onPress: (item: any) => void;
    premium: boolean;
  }) {
    const { t } = useTranslation();

    const handlePress = useCallback(() => {
      onPress(item);
    }, [item, onPress]);

    if (!premium) {
      return (
        <Pressable
          style={[
            styles.SlideContainer,
            { backgroundColor: item?.color_code || Colors.Boxgray },
          ]}
          onPress={handlePress}
        >
          <Image
            source={item?.item_image ? { uri: item?.item_image } : Images.userblanck}
            style={styles.SlideIcon}
            tintColor={Colors.white}
          />
          <Text style={styles.SlideText}>{t(item?.item_title)}</Text>
        </Pressable>
      );
    }

    const accent = item?.color_code || Colors.primary;
    const softAccent =
      typeof accent === "string" && /^#([0-9A-Fa-f]{6})$/.test(accent.trim())
        ? `${accent.trim()}1A`
        : "rgba(15, 23, 42, 0.06)";

    return (
      <Pressable
        style={({ pressed }) => [
          styles.SlideContainerPremium,
          pressed && styles.SlidePressed,
        ]}
        onPress={handlePress}
      >
        <View style={[styles.SlideAccent, { backgroundColor: accent }]} />
        <View style={[styles.IconWrap, { backgroundColor: accent }]}>
          <Image
            source={item?.item_image ? { uri: item?.item_image } : Images.userblanck}
            style={styles.Icon}
            tintColor={Colors.white}
          />
        </View>
        <Text style={styles.Text} numberOfLines={2}>
          {t(item?.item_title)}
        </Text>
        <View style={[styles.SlideChevron, { backgroundColor: softAccent }]}>
          <Ionicons name="chevron-forward" size={16} color={accent} />
        </View>
      </Pressable>
    );
  },
  (prevProps, nextProps) =>
    prevProps.premium === nextProps.premium &&
    prevProps.item?.id === nextProps.item?.id &&
    prevProps.item?.color_code === nextProps.item?.color_code &&
    prevProps.item?.item_image === nextProps.item?.item_image &&
    prevProps.item?.item_title === nextProps.item?.item_title &&
    prevProps.item?.type === nextProps.item?.type,
);

export default function HomeScreens({ navigation, route }: any) {
  const { refresh } = route?.params || {};
  const [AllSlideData, setAllSlideData] = useState<any[]>([]);
  const [IsLoading, setIsLoading] = useState(false);
  const [IsRefreshing, setIsRefreshing] = useState(false);
  const [isGpsPermissionLoading, setIsGpsPermissionLoading] = useState(false);
  const [gpsPermissionSheet, setGpsPermissionSheet] = useState<{
    visible: boolean;
    reason: LocationAccessStatus | null;
  }>({ visible: false, reason: null });
  const [tripOffPopupVisible, setTripOffPopupVisible] = useState(false);
  const [isTripOffSubmitting, setIsTripOffSubmitting] = useState(false);
  const pendingFilterItemRef = useRef<any>(null);
  const pendingScanActionRef = useRef<(() => void) | null>(null);
  const isMountedRef = useRef(true);
  const hasFetchedRef = useRef(false);
  const [CurrentVersion, setCurrentVersion] = useState<string>("1");
  const { t } = useTranslation();
  const [aaChoiceModal, setAaChoiceModal] = useState<{
    visible: boolean;
    slideItem: any | null;
  }>({ visible: false, slideItem: null });
  const {
    UserData,
    setToast,
    setGloblyTypeSlide,
    setGloblySlideTitle,
    setPickupLabels,
    setPickUpDataSave,
    setNoParcelItemIds,
    setNoParcelDetailsScreenEvent,
    setTimeZone,
    SelectActiveDate,
    setSelectActiveDate,
    activeShift,
    setActiveShift,
    setIsGpsTracking,
  } = useContext(GlobalContextData);
  const { ErrorHandle } = useErrorHandle();
  const userId = UserData?.user?.id;
  const verifyToken = UserData?.user?.verify_token;
  const userRole = UserData?.user?.role;
  const relatiesId = UserData?.relaties?.id;
  const isPremiumHomeUi = PREMIUM_HOME_USER_IDS.has(String(userId ?? ""));
  const showTripOffButton =
    userRole === REQUIRED_CHAUFFEUR_ROLE && doesShiftBelongToUser(activeShift, UserData);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Wipe AA temp photo/session globals when returning Home.
  useFocusEffect(
    useCallback(() => {
      setPickUpDataSave(null);
      setNoParcelItemIds([]);
      setNoParcelDetailsScreenEvent(false);
    }, [
      setPickUpDataSave,
      setNoParcelItemIds,
      setNoParcelDetailsScreenEvent,
    ]),
  );

  const getSliderDataFun = useCallback(
    async (isPullToRefresh = false) => {
      if (isPullToRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }

      try {
        const CompanyLogin = await getData("COMPANYDATA");
        bootstrapAppDateTime(
          CompanyLogin?.default_company?.timezone,
          setTimeZone,
          setSelectActiveDate,
          SelectActiveDate,
        );

        const res = await ApiService(apiConstants.get_AllSlideDataApi, {
          customData: {
            token: verifyToken,
            role: userRole,
            relaties_id: relatiesId,
            user_id: userId,
          },
        });

        if (!isMountedRef.current) return;

        if (Boolean(res?.status)) {
          const rawList = Array.isArray(res?.data) ? res.data : [];
          const limitedList = rawList.slice(0, 30);
          const seenIds = new Set<string>();
          const uniqueList = limitedList.map((slideItem: any, idx: number) => {
            let safeId = slideItem?.id != null ? String(slideItem.id) : `idx-${idx}`;
            if (seenIds.has(safeId)) {
              safeId = `${safeId}-${idx}`;
            }
            seenIds.add(safeId);
            return { ...slideItem, id: safeId };
          });
          setAllSlideData(uniqueList);

          // AA pickup labels: order_label_mapping_pickup.pickup
          const aaSlide = uniqueList.find(
            (s: any) => s?.type === "additional_address",
          );
          const labels = normalizePickupLabels(
            aaSlide?.order_label_mapping_pickup ??
              res?.order_label_mapping_pickup ??
              res?.data?.order_label_mapping_pickup,
          );
          if (labels.length) {
            setPickupLabels(labels);
          }
        } else {
          setToast({
            top: 45,
            text: t(res?.message),
            type: "error",
            visible: true,
          });
        }
      } catch (error: any) {
        if (!isMountedRef.current) return;
        setToast({
          top: 45,
          text: ErrorHandle(error)?.message,
          type: "error",
          visible: true,
        });
      } finally {
        if (isMountedRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [
      userId,
      verifyToken,
      userRole,
      relatiesId,
      SelectActiveDate,
      setTimeZone,
      setSelectActiveDate,
      setPickupLabels,
      setToast,
      t,
      ErrorHandle,
    ],
  );

  const retrieveAppVersion = async () => {
    try {
      const version = Constants.expoConfig?.version || "Beta";
      const versionCode = Constants.expoConfig?.android?.versionCode ?? 0;
      setCurrentVersion(`${t("Version")} ${version} ${t("Build")} ${versionCode}`);
    } catch (error) {
      console.error("Error retrieving app version:", error);
    }
  };

  useEffect(() => {
    if (userId != null && !hasFetchedRef.current) {
      hasFetchedRef.current = true;
      getSliderDataFun(false);
    }
  }, [userId, getSliderDataFun]);

  useEffect(() => {
    if (refresh && hasFetchedRef.current) {
      getSliderDataFun(false);
    }
  }, [refresh]);

  const handlePullToRefresh = useCallback(() => {
    getSliderDataFun(true);
  }, [getSliderDataFun]);

  const navigateToFilterScreen = useCallback(
    (slideItem: any) => {
      setGloblyTypeSlide(slideItem?.type);
      setGloblySlideTitle(slideItem?.item_title || "");
      navigation.navigate("FilterScreen", { item: slideItem });
    },
    [navigation, setGloblyTypeSlide, setGloblySlideTitle],
  );

  const handleGpsPermissionResult = useCallback(
    (status: LocationAccessStatus) => {
      if (status === "granted") {
        setGpsPermissionSheet({ visible: false, reason: null });
        const pendingItem = pendingFilterItemRef.current;
        pendingFilterItemRef.current = null;
        if (pendingItem) {
          navigateToFilterScreen(pendingItem);
        }
        const pendingScanAction = pendingScanActionRef.current;
        pendingScanActionRef.current = null;
        pendingScanAction?.();
        return;
      }

      setGpsPermissionSheet({ visible: true, reason: status });
    },
    [navigateToFilterScreen],
  );

  const handlePickupDropoffPress = useCallback(
    async (slideItem: any) => {
      pendingFilterItemRef.current = slideItem;
      setIsGpsPermissionLoading(true);
      try {
        const status = await resolveLocationAccess();
        if (!isMountedRef.current) return;
        handleGpsPermissionResult(status);
      } finally {
        if (isMountedRef.current) {
          setIsGpsPermissionLoading(false);
        }
      }
    },
    [handleGpsPermissionResult],
  );

  const handleGpsSheetPrimaryAction = useCallback(async () => {
    const reason = gpsPermissionSheet.reason;
    if (!reason || reason === "granted") return;

    setIsGpsPermissionLoading(true);
    try {
      if (reason === "denied" || reason === "services_disabled") {
        const status = await retryLocationPermission();
        if (!isMountedRef.current) return;
        handleGpsPermissionResult(status);
        return;
      }

      await openAppSettings();
    } finally {
      if (isMountedRef.current) {
        setIsGpsPermissionLoading(false);
      }
    }
  }, [gpsPermissionSheet.reason, handleGpsPermissionResult]);

  useEffect(() => {
    retrieveAppVersion();
    if (!gpsPermissionSheet.visible) return;

    const subscription = AppState.addEventListener("change", async (nextState) => {
      if (nextState !== "active") return;

      const status = await recheckLocationAccess();
      if (!isMountedRef.current) return;
      handleGpsPermissionResult(status);
    });

    return () => subscription.remove();
  }, [gpsPermissionSheet.visible, handleGpsPermissionResult]);

  const handleSlidePress = useCallback(
    async (slideItem: any) => {
      const navigateToSlide = () => {
        setGloblyTypeSlide(slideItem?.type);
        setGloblySlideTitle(slideItem?.item_title || "");
        // Same as FilterScreen: role must be set before Scanner GPS resolve
        // so tms-client ready_for_pickup also attaches lat/lng like delivery.
        if (UserData?.user?.role) {
          setScanLocationRole(UserData.user.role);
        }
        if (slideItem?.type == "additional_address") {
          setAaChoiceModal({ visible: true, slideItem });
        } else if (
          slideItem?.type == "outbound_scan" ||
          slideItem?.type == "warehouse_unload" ||
          slideItem?.type == "ready_for_pickup"
        ) {
          navigation.navigate("Scanner", { item: slideItem });
        } else if (slideItem?.type == REJECTION_SLIDE_TYPE) {
          setGloblyTypeSlide(REJECTION_SLIDE_TYPE);
          resetRejectionSession();
          navigation.navigate("RejectionScanner", {
            item: slideItem,
            type: REJECTION_SLIDE_TYPE,
          });
        } else if (
          slideItem?.type == "driver_photos" ||
          slideItem?.type == "damage_photos"
        ) {
          navigation.navigate("DriverPhotosScanner", {
            type: slideItem.type,
            item: slideItem,
          });
        } else if (slideItem?.type == "AllOrder") {
          navigation.navigate("ScanDetails", { Type: slideItem?.type });
        } else if (slideItem?.type == "warehouse_change") {
          navigation.navigate("ScanManager", { item: slideItem });
        } else if (slideItem?.type == "driver_route_map") {
          navigation.navigate("DriverRouteMap", { item: slideItem });
        } else {
          navigation.navigate("FilterScreen", { item: slideItem });
        }
      };

      const locationRequiredTypes = [
        "outbound_scan",
        "additional_address",
        "warehouse_unload",
        "ready_for_pickup",
        REJECTION_SLIDE_TYPE,
        "driver_photos",
        "damage_photos",
        "AllOrder",
        "warehouse_change",
      ];
      if (!locationRequiredTypes.includes(slideItem?.type)) {
        navigateToSlide();
        return;
      }

      // Scanning needs a current location. Keep the requested action pending
      // while the permission sheet is shown, then continue after access returns.
      pendingScanActionRef.current = navigateToSlide;
      setIsGpsPermissionLoading(true);
      try {
        const status = await resolveScanLocationAccess();
        if (!isMountedRef.current) return;
        if (status === "granted") {
          pendingScanActionRef.current = null;
          navigateToSlide();
          return;
        }
        handleGpsPermissionResult(status);
      } finally {
        if (isMountedRef.current) setIsGpsPermissionLoading(false);
      }
    },
    [
      handleGpsPermissionResult,
      navigation,
      setGloblyTypeSlide,
      setGloblySlideTitle,
      UserData?.user?.role,
    ],
  );

  const handleTripOffConfirm = useCallback(
    async (date: string, time: string) => {
      if (!doesShiftBelongToUser(activeShift, UserData) || !isShiftActive(activeShift)) {
        setTripOffPopupVisible(false);
        return;
      }

      setIsTripOffSubmitting(true);
      try {
        const planning_date = activeShift!.planning_date;
        const ended_at = buildDateTime(date || planning_date, time);
        const response = await tripOff({
          UserData,
          region_id: activeShift!.region_id,
          planning_date,
          ended_at,
        });

        if (!response?.status) {
          setToast({
            top: 45,
            text: t(response?.message) || t("Failed to close shift"),
            type: "error",
            visible: true,
          });
          return;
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
            activeShift!.region_id,
            planning_date,
            0,
            LIVE_LOCATION_REASON.TRIP_ENDED_MANUAL,
          ).catch(() => undefined);
        }

        await stopNativeDriverTracking().catch(() => undefined);
        await disableShiftLocationGuard().catch(() => undefined);
        await wipeShiftLocalData(activeShift!.region_id, "manual_trip_off");
        setActiveShift(null);
        setIsGpsTracking(false);
        setTripOffPopupVisible(false);

        setToast({
          top: 45,
          text: t(response?.message) || t("Shift closed"),
          type: "success",
          visible: true,
        });
      } catch (error: any) {
        setToast({
          top: 45,
          text: ErrorHandle(error)?.message || t("Failed to close shift"),
          type: "error",
          visible: true,
        });
      } finally {
        if (isMountedRef.current) {
          setIsTripOffSubmitting(false);
        }
      }
    },
    [
      UserData,
      activeShift,
      setActiveShift,
      setIsGpsTracking,
      setToast,
      t,
      ErrorHandle,
    ],
  );

  const keyExtractor = useCallback((item: any) => item?.id, []);

  const renderItem = useCallback(
    ({ item }: any) => (
      <SlideItem item={item} onPress={handleSlidePress} premium={isPremiumHomeUi} />
    ),
    [handleSlidePress, isPremiumHomeUi],
  );

  const ListEmptyComponent = useCallback(() => {
    if (IsLoading) return null;
    return (
      <View style={styles.EmptyComponents}>
        <Text>{t("No Data Found")}</Text>
      </View>
    );
  }, [IsLoading, t]);

  const ListFooterComponent = useCallback(() => {
    if (!IsLoading) return (
      <View style={{ marginTop: 15, marginBottom: 8 }}>
        <Text
          style={[styles.SlideText, { textAlign: "center", color: Colors.black }]}
        >{`${CurrentVersion}`}</Text>
        <Text
          style={[styles.SlideText, { textAlign: "center", marginTop: 4, color: Colors.black }]}
        >{getOtaVersionLine()}</Text>
      </View>
    );
    return (
      <View style={styles.EmptyComponents}>
        <Loader />
      </View>
    );
  }, [IsLoading, CurrentVersion]);

  const handleGpsSheetClose = useCallback(() => {
    pendingFilterItemRef.current = null;
    pendingScanActionRef.current = null;
    setGpsPermissionSheet({ visible: false, reason: null });
  }, []);

  return (
    <View style={styles.container}>
      <FlatList
        data={AllSlideData}
        ListEmptyComponent={ListEmptyComponent}
        ListFooterComponent={ListFooterComponent}
        keyExtractor={keyExtractor}
        contentContainerStyle={[
          isPremiumHomeUi
            ? styles.ContentContainerPremium
            : styles.ContentContainerStyle,
          showTripOffButton ? { paddingBottom: 24 } : null,
        ]}
        renderItem={renderItem}
        removeClippedSubviews={true}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={7}
        updateCellsBatchingPeriod={50}
        refreshControl={
          <RefreshControl refreshing={IsRefreshing} onRefresh={handlePullToRefresh} />
        }
      />

      {showTripOffButton ? (
        <View style={styles.TripOffFooter}>
          <Pressable
            style={[
              styles.TripOffButton,
              { opacity: isTripOffSubmitting ? 0.7 : 1 },
            ]}
            onPress={() => setTripOffPopupVisible(true)}
            disabled={isTripOffSubmitting}
          >
            {isTripOffSubmitting ? (
              <ActivityIndicator color={Colors.white} />
            ) : (
              <Text style={styles.TripOffButtonText}>{t("Close shift")}</Text>
            )}
          </Pressable>
        </View>
      ) : null}

      <GpsTrackingStartPopup
        visible={tripOffPopupVisible}
        mode="end"
        initialDate={activeShift?.planning_date || ""}
        initialTime={getCurrentTimeString()}
        regionName={activeShift?.region_name || ""}
        loading={isTripOffSubmitting}
        onClose={() => {
          if (!isTripOffSubmitting) {
            setTripOffPopupVisible(false);
          }
        }}
        onConfirm={handleTripOffConfirm}
      />

      <GpsPermissionSheet
        visible={gpsPermissionSheet.visible}
        reason={gpsPermissionSheet.reason}
        loading={isGpsPermissionLoading}
        onClose={handleGpsSheetClose}
        onPrimaryAction={handleGpsSheetPrimaryAction}
      />

      <AdditionalAddressChoiceSheet
        visible={aaChoiceModal.visible}
        title={
          aaChoiceModal.slideItem?.item_title || t("Pakket Ophalen")
        }
        onClose={() =>
          setAaChoiceModal({ visible: false, slideItem: null })
        }
        onOpenScanner={() => {
          const slide = aaChoiceModal.slideItem;
          setAaChoiceModal({ visible: false, slideItem: null });
          if (slide) {
            navigation.navigate("Scanner", { item: slide, aaFlow: "scanner" });
          }
        }}
        onOpenBulkPickup={() => {
          const slide = aaChoiceModal.slideItem;
          setAaChoiceModal({ visible: false, slideItem: null });
          if (slide) {
            navigation.navigate("Scanner", { item: slide, aaFlow: "bulk" });
          }
        }}
        onOpenOrderList={() => {
          const slide = aaChoiceModal.slideItem;
          setAaChoiceModal({ visible: false, slideItem: null });
          if (slide) {
            navigation.navigate("FilterScreen", { item: slide });
          }
        }}
      />
    </View>
  );
}
