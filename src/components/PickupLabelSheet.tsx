import { Colors } from '@/src/utils/colors';
import type { PickupLabel } from '@/src/utils/additionalAddressPickup';
import { FONTS, height, width } from '@/src/utils/storeData';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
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
  withSpring,
  withTiming,
} from 'react-native-reanimated';

type Props = {
  visible: boolean;
  labels: PickupLabel[];
  loading?: boolean;
  onClose: () => void;
  onConfirm: (label: PickupLabel) => void;
};

/**
 * Choose one pickup status label (order_label_mapping_pickup) then Next.
 * Used by additional_address scanner + list flows.
 */
export default function PickupLabelSheet({
  visible,
  labels,
  loading = false,
  onClose,
  onConfirm,
}: Props) {
  const { t } = useTranslation();
  const progress = useSharedValue(0);
  const [mounted, setMounted] = useState(false);
  const [pending, setPending] = useState<PickupLabel | null>(null);

  useEffect(() => {
    if (visible) {
      setPending(null);
      setMounted(true);
      progress.value = withSpring(1, {
        damping: 20,
        stiffness: 280,
        mass: 0.82,
      });
      return;
    }
    if (!mounted) return;
    progress.value = withTiming(
      0,
      { duration: 220, easing: Easing.in(Easing.cubic) },
      (finished) => {
        if (finished) runOnJS(setMounted)(false);
      },
    );
  }, [visible, mounted]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0, 1], Extrapolation.CLAMP),
  }));

  const cardStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.5, 1], [0, 1, 1], Extrapolation.CLAMP),
    transform: [
      {
        scale: interpolate(progress.value, [0, 1], [0.92, 1], Extrapolation.CLAMP),
      },
    ],
  }));

  if (!mounted) return null;

  return (
    <View style={styles.host} pointerEvents="box-none">
      <Animated.View style={[styles.backdrop, backdropStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      </Animated.View>

      <Animated.View style={[styles.card, cardStyle]}>
        <View style={styles.header}>
          <Text style={styles.title}>{t('Select pickup status')}</Text>
          <Pressable style={styles.closeBtn} onPress={onClose} hitSlop={10}>
            <Ionicons name="close" size={22} color={Colors.darkText} />
          </Pressable>
        </View>

        <FlatList
          data={labels}
          keyExtractor={(item, index) => String(item?.id ?? index)}
          style={styles.list}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <Text style={styles.empty}>{t('No pickup labels found')}</Text>
          }
          renderItem={({ item }) => {
            const isSelected = String(pending?.id) === String(item?.id);
            return (
              <Pressable
                style={[styles.row, isSelected && styles.rowActive]}
                onPress={() => setPending(item)}
                disabled={loading}
              >
                <View
                  style={[
                    styles.radioOuter,
                    isSelected && styles.radioOuterActive,
                  ]}
                >
                  {isSelected ? <View style={styles.radioInner} /> : null}
                </View>
                <Text style={styles.rowText} numberOfLines={2}>
                  {t(String(item?.title || ''))}
                </Text>
              </Pressable>
            );
          }}
        />

        <View style={styles.footer}>
          <Pressable
            style={({ pressed }) => [
              styles.nextBtn,
              (!pending || loading) && styles.nextBtnDisabled,
              pressed && pending && !loading && styles.nextBtnPressed,
            ]}
            disabled={!pending || loading}
            onPress={() => {
              if (pending) onConfirm(pending);
            }}
          >
            {loading ? (
              <ActivityIndicator color={Colors.white} />
            ) : (
              <Text style={styles.nextBtnText}>{t('Next')}</Text>
            )}
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 11000,
    elevation: 11000,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
  },
  card: {
    width: Math.min(width - 40, 420),
    maxHeight: height * 0.72,
    backgroundColor: Colors.white,
    borderRadius: 16,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 12,
  },
  title: {
    fontSize: 18,
    fontFamily: FONTS.SemiBold,
    color: Colors.black,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.litegray1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    flexGrow: 0,
  },
  listContent: {
    paddingHorizontal: 18,
    paddingBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 10,
    borderRadius: 10,
    marginBottom: 6,
    backgroundColor: Colors.litegray1,
  },
  rowActive: {
    backgroundColor: '#E8F1FF',
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: Colors.litegray,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterActive: {
    borderColor: Colors.primary,
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.primary,
  },
  rowText: {
    flex: 1,
    fontSize: 15,
    fontFamily: FONTS.Medium,
    color: Colors.black,
  },
  empty: {
    textAlign: 'center',
    paddingVertical: 24,
    fontSize: 14,
    fontFamily: FONTS.Regular,
    color: Colors.darkText,
  },
  footer: {
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 18,
  },
  nextBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 10,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextBtnPressed: {
    opacity: 0.85,
  },
  nextBtnDisabled: {
    opacity: 0.45,
  },
  nextBtnText: {
    color: Colors.white,
    fontSize: 16,
    fontFamily: FONTS.SemiBold,
  },
});
