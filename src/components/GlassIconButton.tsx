import Feather from "@expo/vector-icons/Feather";
import React, { useCallback, useRef } from "react";
import {
  Animated,
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";

export type GlassIconName = "image" | "zap";

export interface GlassSurfaceProps {
  children: React.ReactNode;
  borderRadius: number;
  interactive?: boolean;
  pointerEvents?: "box-none" | "none" | "box-only" | "auto";
  style?: StyleProp<ViewStyle>;
}

export interface GlassIconButtonProps {
  icon: GlassIconName;
  onPress: () => void;
  active?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

const BUTTON_SIZE = 48;
const BUTTON_RADIUS = BUTTON_SIZE / 2;
const ICON_SIZE = 22;

export const GlassSurface: React.FC<GlassSurfaceProps> = React.memo(
  ({ children, borderRadius, pointerEvents, style }) => {
    return (
      <View
        pointerEvents={pointerEvents}
        style={[styles.fallbackGlassSurface, { borderRadius }, style]}
      >
        <View
          pointerEvents="none"
          style={[
            styles.topHighlight,
            {
              borderTopLeftRadius: borderRadius,
              borderTopRightRadius: borderRadius,
            },
          ]}
        />
        {children}
      </View>
    );
  },
);

const GlassIconButton: React.FC<GlassIconButtonProps> = ({
  icon,
  onPress,
  active = false,
  disabled = false,
  accessibilityLabel,
  style,
}) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePressIn = useCallback(() => {
    Animated.spring(scaleAnim, {
      toValue: 0.92,
      useNativeDriver: true,
      speed: 40,
      bounciness: 0,
    }).start();
  }, [scaleAnim]);

  const handlePressOut = useCallback(() => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      speed: 30,
      bounciness: 4,
    }).start();
  }, [scaleAnim]);

  const iconColor = active ? "#000000" : "#FFFFFF";
  const iconElement = (
    <Feather name={icon} size={ICON_SIZE} color={iconColor} />
  );

  return (
    <Animated.View
      style={[
        styles.wrapper,
        style,
        { transform: [{ scale: scaleAnim }] },
        disabled && styles.disabled,
      ]}
    >
      <Pressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ selected: active, disabled }}
        style={styles.pressable}
      >
        {active ? (
          <View style={styles.activeCircle}>{iconElement}</View>
        ) : (
          <GlassSurface
            borderRadius={BUTTON_RADIUS}
            interactive
            style={styles.circleFill}
          >
            {iconElement}
          </GlassSurface>
        )}
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_RADIUS,
  },
  disabled: {
    opacity: 0.45,
  },
  pressable: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_RADIUS,
    overflow: "hidden",
  },
  circleFill: {
    flex: 1,
  },
  fallbackGlassSurface: {
    backgroundColor: "rgba(20, 20, 24, 0.36)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.38)",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  topHighlight: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: "45%",
    backgroundColor: "rgba(255, 255, 255, 0.12)",
  },
  activeCircle: {
    flex: 1,
    borderRadius: BUTTON_RADIUS,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.9)",
    alignItems: "center",
    justifyContent: "center",
  },
});

export default React.memo(GlassIconButton);
