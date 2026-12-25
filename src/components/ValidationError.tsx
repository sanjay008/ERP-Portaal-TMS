import { FONTS } from "@/src/utils/storeData";
import React from "react";
import {
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from "react-native";

export const mergedFieldError: ViewStyle = {
  borderBottomLeftRadius: 0,
  borderBottomRightRadius: 0,
};

interface ValidationErrorProps {
  message?: string | null;
  style?: StyleProp<ViewStyle>;
}

export default function ValidationError({
  message,
  style,
}: ValidationErrorProps) {
  if (!message) return null;

  return (
    <View style={[styles.container, style]}>
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    backgroundColor: "#FFD9D9",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
  },
  text: {
    color: "#E52525",
    fontSize: 12,
    fontFamily: FONTS.Medium,
  },
});
