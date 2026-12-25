import React from "react";
import {
  Insets,
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";

export interface GradientActionButtonProps {
  onPress: () => void;
  children: React.ReactNode;
  borderRadius?: number;
  hitSlop?: Insets | number;
  accessibilityLabel?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

const GradientActionButton: React.FC<GradientActionButtonProps> = ({
  onPress,
  children,
  borderRadius = 4,
  hitSlop,
  accessibilityLabel,
  disabled = false,
  style,
}) => {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.wrap,
        { borderRadius, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      <View style={[styles.inner, { borderRadius }]}>{children}</View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  wrap: {
    width: 40,
    height: 40,
    overflow: "hidden",
  },
  inner: {
    flex: 1,
    backgroundColor: "#4E83E7",
    alignItems: "center",
    justifyContent: "center",
  },
});

export default React.memo(GradientActionButton);
