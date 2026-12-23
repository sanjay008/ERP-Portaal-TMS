import PickUpBox from '@/src/components/PickUpBox';
import { Colors } from '@/src/utils/colors';
import {
  isAdditionalAddressType,
} from '@/src/utils/additionalAddressPickup';
import { isReadyForPickupSlide } from '@/src/utils/pickupPlanned';
import { FONTS } from '@/src/utils/storeData';
import React, { useContext, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlobalContextData } from '../context/GlobalContext';

type Props = {
  visible: boolean;
  orderData: any;
  scanItemId?: number | string | null;
  loading?: boolean;
  errorMessage?: string | null;
  onPickupWithPhoto: () => void;
  onCancelAndNewScan: () => void;
  onCancelPickup: () => void;
  onPickupNextScan: () => void;
  /** additional_address: Next Scan + Camera (Camera = finish → labels) */
  additionalAddressMode?: boolean;
  /** AA Bulk Pickup: no photo button, no 4-option popup path */
  bulkMode?: boolean;
  /** When every remaining parcel is already in the AA session — Camera only */
  onlyCamera?: boolean;
  scannedCount?: number;
};

export default function PickupPlannedSheet({
  visible,
  orderData,
  loading = false,
  errorMessage = null,
  onPickupWithPhoto,
  onCancelAndNewScan,
  onCancelPickup,
  onPickupNextScan,
  additionalAddressMode = false,
  bulkMode = false,
  onlyCamera = false,
  scannedCount = 0,
}: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const progress = useSharedValue(0);
  const [mounted, setMounted] = useState(false);
  const { GloblyTypeSlide } = useContext(GlobalContextData);
  const isReadyForPickup = isReadyForPickupSlide(GloblyTypeSlide, GloblyTypeSlide);
  const isAa =
    additionalAddressMode ||
    isAdditionalAddressType(GloblyTypeSlide, GloblyTypeSlide);
  const hasError = Boolean(errorMessage);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      progress.value = withTiming(1, {
        duration: 280,
        easing: Easing.out(Easing.cubic),
      });
      return;
    }

    if (!mounted) return;

    progress.value = withTiming(
      0,
      { duration: 220, easing: Easing.in(Easing.cubic) },
      (finished) => {
        if (finished) {
          runOnJS(setMounted)(false);
        }
      },
    );
  }, [visible, mounted]);

  const panelStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0, 1], Extrapolation.CLAMP),
    transform: [
      {
        translateY: interpolate(
          progress.value,
          [0, 1],
          [24, 0],
          Extrapolation.CLAMP,
        ),
      },
    ],
  }));

  if (!mounted || !orderData) {
    return null;
  }

  // AA normal: 4 buttons. AA bulk: no photo → 3 buttons.
  // Remaining finished (onlyCamera): hide "next & new scan".
  const showNextScan = !hasError;
  const showCamera = !hasError && !(isAa && bulkMode);
  const showCancelNewScan = !hasError && !(isAa && onlyCamera);
  const showBackToMenu = true;
  // AA 3-button layouts (bulk or remaining done): Back to menu last.
  const backToMenuLast =
    isAa && (bulkMode || !showCancelNewScan || !showCamera);

  // Button layout: 1 → 100% | 2 → 50%/50% row | 3 → 100% each (stacked) | 4+ → 50% grid
  const visibleButtonCount =
    (showCamera ? 1 : 0) +
    (showCancelNewScan ? 1 : 0) +
    (showBackToMenu ? 1 : 0) +
    (showNextScan ? 1 : 0);
  const fullWidthButtons =
    visibleButtonCount === 1 || visibleButtonCount === 3;
  const btnLayout = { width: fullWidthButtons ? '100%' : '48.5%' } as const;

  const backToMenuBtn = showBackToMenu ? (
    <Pressable
      style={({ pressed }) => [
        styles.actionBtn,
        styles.btnGrey,
        btnLayout,
        { opacity: pressed || loading ? 0.85 : 1 },
      ]}
      onPress={onCancelPickup}
      disabled={loading}
    >
      <Text style={styles.btnTextDark}>
        {isReadyForPickup && !isAa ? t('Go to menu') : t('Back to menu')}
      </Text>
    </Pressable>
  ) : null;

  const pickupNextScanBtn = showNextScan ? (
    <Pressable
      style={({ pressed }) => [
        styles.actionBtn,
        styles.btnGreen,
        btnLayout,
        { opacity: pressed || loading ? 0.85 : 1 },
      ]}
      onPress={onPickupNextScan}
      disabled={loading}
    >
      {loading ? (
        <ActivityIndicator color={Colors.white} />
      ) : (
        <Text style={styles.btnTextLight}>
          {isReadyForPickup && !isAa
            ? t('Ready volgende scan')
            : t('pickup & next scan')}
        </Text>
      )}
    </Pressable>
  ) : null;

  const nextNewScanBtn = showCancelNewScan ? (
    <Pressable
      style={({ pressed }) => [
        styles.actionBtn,
        styles.btnBlue,
        btnLayout,
        { opacity: pressed || loading ? 0.85 : 1 },
      ]}
      onPress={onCancelAndNewScan}
      disabled={loading}
    >
      <Text style={styles.btnTextLight}>
        {isAa ? t('next & new scan') : t('Cancel & new scan')}
      </Text>
    </Pressable>
  ) : null;

  return (
    <View style={styles.host} pointerEvents="box-none">
      <Animated.View
        style={[
          styles.panel,
          panelStyle,
          {
            paddingTop: Math.max(insets.top, 12),
            paddingBottom: Math.max(insets.bottom, 16),
          },
        ]}
      >
        <ScrollView
          bounces={false}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <PickUpBox
            AllisCollapsed={true}
            downButton={true}
            LableStatus={orderData?.tmsstatus?.status_name}
            OrderId={orderData?.id}
            ProductItem={orderData?.items}
            driver_note={orderData?.driver_note || null}
            LableBackground={orderData?.tmsstatus?.color}
            start={orderData?.pickup_location}
            end={orderData?.deliver_location}
            ItemData={orderData}
            additional_cost_label={orderData?.additional_cost_label}
            customerData={orderData?.customer}
            external_platform_data={orderData?.display_name}
            external_order_id={orderData?.external_order_id}
            statusData={orderData?.tmsstatus}
            contact={true}
            is_whatsapp_btn={!isReadyForPickup}
          />

          {isAa && scannedCount > 0 ? (
            <Text style={styles.scannedHint}>
              {t('Scanned')}: {scannedCount}
            </Text>
          ) : null}

          {hasError ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          <View style={styles.actions}>
            {/* Bulk: pickup & next scan first */}
            {isAa && bulkMode ? pickupNextScanBtn : null}

            {showCamera ? (
              <Pressable
                style={({ pressed }) => [
                  styles.actionBtn,
                  styles.btnBlack,
                  btnLayout,
                  { opacity: pressed || loading ? 0.85 : 1 },
                ]}
                onPress={onPickupWithPhoto}
                disabled={loading}
              >
                <Text style={styles.btnTextLight}>
                  {isReadyForPickup && !isAa
                    ? t('Ready met foto')
                    : t('pickup with photo')}
                </Text>
              </Pressable>
            ) : null}

            {nextNewScanBtn}

            {!backToMenuLast ? backToMenuBtn : null}

            {!(isAa && bulkMode) ? pickupNextScanBtn : null}

            {backToMenuLast ? backToMenuBtn : null}
          </View>
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1000,
    elevation: 1000,
  },
  panel: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: Colors.white,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 15,
    paddingBottom: 8,
  },
  scannedHint: {
    marginTop: 10,
    textAlign: 'center',
    fontSize: 13,
    fontFamily: FONTS.Medium,
    color: Colors.darkText,
  },
  errorBox: {
    marginTop: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 7,
    backgroundColor: Colors.diclinelite,
    borderWidth: 1,
    borderColor: Colors.red,
  },
  errorText: {
    color: Colors.red,
    fontSize: 14,
    fontFamily: FONTS.Medium,
    textAlign: 'center',
  },
  actions: {
    marginTop: 16,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  actionBtn: {
    minHeight: 48,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  btnBlack: {
    backgroundColor: Colors.black,
  },
  btnBlue: {
    backgroundColor: Colors.primary,
  },
  btnGrey: {
    backgroundColor: Colors.Boxgray,
  },
  btnGreen: {
    backgroundColor: Colors.green,
  },
  btnTextLight: {
    color: Colors.white,
    fontSize: 15,
    fontFamily: FONTS.SemiBold,
    textAlign: 'center',
  },
  btnTextDark: {
    color: Colors.black,
    fontSize: 15,
    fontFamily: FONTS.SemiBold,
    textAlign: 'center',
  },
});
