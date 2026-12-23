import { Colors } from '@/src/utils/colors';
import { FONTS, width } from '@/src/utils/storeData';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BackHandler,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  FadeInDown,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Props = {
  visible: boolean;
  title?: string;
  onClose: () => void;
  onOpenScanner: () => void;
  onOpenBulkPickup: () => void;
  onOpenOrderList: () => void;
};

/**
 * Premium choice sheet for additional_address (Pakket Ophalen).
 * Close only via X or Android back — backdrop does not dismiss.
 */
export default function AdditionalAddressChoiceSheet({
  visible,
  title,
  onClose,
  onOpenScanner,
  onOpenBulkPickup,
  onOpenOrderList,
}: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(visible ? 1 : 0, {
      duration: visible ? 280 : 200,
      easing: visible ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
    });
  }, [visible, progress]);

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0, 1], Extrapolation.CLAMP),
  }));

  const cardStyle = useAnimatedStyle(() => {
    return {
      opacity: interpolate(progress.value, [0, 1], [0, 1], Extrapolation.CLAMP),
      transform: [
        {
          translateY: interpolate(
            progress.value,
            [0, 1],
            [36, 0],
            Extrapolation.CLAMP,
          ),
        },
        {
          scale: interpolate(progress.value, [0, 1], [0.96, 1], Extrapolation.CLAMP),
        },
      ],
    } as any;
  });

  if (!visible) return null;

  return (
    <View style={styles.host} pointerEvents="box-none">
      {/* Backdrop — visual only, no dismiss */}
      <Animated.View
        style={[styles.backdrop, backdropStyle] as any}
        pointerEvents="auto"
      />

      <Animated.View
        style={
          [
            styles.card,
            cardStyle,
            { marginBottom: Math.max(insets.bottom, 16) },
          ] as any
        }
      >
        <View style={styles.header}>
          <View style={styles.headerTextWrap}>
            <Text style={styles.eyebrow}>{t('Pickup')}</Text>
            <Text style={styles.title} numberOfLines={2}>
              {title || t('Pakket Ophalen')}
            </Text>
            <Text style={styles.subtitle}>
              {t('Choose how you want to continue')}
            </Text>
          </View>
          <Pressable
            style={({ pressed }) => [
              styles.closeBtn,
              pressed && styles.closeBtnPressed,
            ]}
            onPress={onClose}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={t('Close')}
          >
            <Ionicons name="close" size={22} color={Colors.black} />
          </Pressable>
        </View>

        <View style={styles.actions}>
          <Animated.View entering={FadeInDown.delay(40).duration(280)}>
            <Pressable
              style={({ pressed }) => [
                styles.actionCard,
                styles.actionPrimary,
                pressed && styles.actionPressed,
              ]}
              onPress={onOpenScanner}
              accessibilityRole="button"
            >
              <View style={[styles.iconWrap, styles.iconWrapPrimary]}>
                <Ionicons name="scan-outline" size={26} color={Colors.white} />
              </View>
              <View style={styles.actionTextWrap}>
                <Text style={styles.actionTitleLight}>{t('Open Scanner')}</Text>
                <Text style={styles.actionHintLight}>
                  {t('Scan parcels with the camera')}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={Colors.white} />
            </Pressable>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(100).duration(280)}>
            <Pressable
              style={({ pressed }) => [
                styles.actionCard,
                styles.actionBulk,
                pressed && styles.actionPressed,
              ]}
              onPress={onOpenBulkPickup}
              accessibilityRole="button"
            >
              <View style={[styles.iconWrap, styles.iconWrapBulk]}>
                <Ionicons name="layers-outline" size={26} color={Colors.white} />
              </View>
              <View style={styles.actionTextWrap}>
                <Text style={styles.actionTitleLight}>{t('Bulk Pickup')}</Text>
                <Text style={styles.actionHintLight}>
                  {t('Scan → pickup → scan → pickup')}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={Colors.white} />
            </Pressable>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(160).duration(280)}>
            <Pressable
              style={({ pressed }) => [
                styles.actionCard,
                styles.actionSecondary,
                pressed && styles.actionPressed,
              ]}
              onPress={onOpenOrderList}
              accessibilityRole="button"
            >
              <View style={[styles.iconWrap, styles.iconWrapSecondary]}>
                <Ionicons name="list-outline" size={26} color={Colors.primary} />
              </View>
              <View style={styles.actionTextWrap}>
                <Text style={styles.actionTitleDark}>{t('Pickup Order List')}</Text>
                <Text style={styles.actionHintDark}>
                  {t('Select parcels from the order list')}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={Colors.darkText} />
            </Pressable>
          </Animated.View>
        </View>
      </Animated.View>
    </View>
  );
}

const CARD_WIDTH = Math.min(width - 32, 420);

const styles = StyleSheet.create({
  host: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 12000,
    elevation: 12000,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
  },
  card: {
    width: CARD_WIDTH,
    backgroundColor: Colors.white,
    borderRadius: 22,
    paddingTop: 20,
    paddingBottom: 18,
    paddingHorizontal: 18,
    // Soft depth without multi-layer glow noise
    shadowColor: '#0F172A',
    shadowOpacity: 0.16,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 18,
  },
  headerTextWrap: {
    flex: 1,
    paddingRight: 4,
  },
  eyebrow: {
    fontSize: 12,
    fontFamily: FONTS.SemiBold,
    color: Colors.primary,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  title: {
    fontSize: 22,
    lineHeight: 28,
    fontFamily: FONTS.Bold,
    color: Colors.black,
  },
  subtitle: {
    marginTop: 6,
    fontSize: 14,
    lineHeight: 20,
    fontFamily: FONTS.Regular,
    color: Colors.darkText,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.litegray1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnPressed: {
    opacity: 0.75,
  },
  actions: {
    gap: 12,
  },
  actionCard: {
    minHeight: 78,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  actionPrimary: {
    backgroundColor: Colors.primary,
  },
  actionBulk: {
    backgroundColor: Colors.black,
  },
  actionSecondary: {
    backgroundColor: Colors.primaryopacity,
    borderWidth: 1,
    borderColor: Colors.lightprimary1,
  },
  actionPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapPrimary: {
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  iconWrapBulk: {
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  iconWrapSecondary: {
    backgroundColor: Colors.white,
  },
  actionTextWrap: {
    flex: 1,
  },
  actionTitleLight: {
    fontSize: 16,
    fontFamily: FONTS.SemiBold,
    color: Colors.white,
  },
  actionHintLight: {
    marginTop: 3,
    fontSize: 12,
    lineHeight: 16,
    fontFamily: FONTS.Regular,
    color: 'rgba(255,255,255,0.85)',
  },
  actionTitleDark: {
    fontSize: 16,
    fontFamily: FONTS.SemiBold,
    color: Colors.black,
  },
  actionHintDark: {
    marginTop: 3,
    fontSize: 12,
    lineHeight: 16,
    fontFamily: FONTS.Regular,
    color: Colors.darkText,
  },
});
