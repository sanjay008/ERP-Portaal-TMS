import React from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";

export interface OutlinedInputRowProps {
  children: React.ReactNode;
  right?: React.ReactNode;
  active?: boolean;
  style?: StyleProp<ViewStyle>;
}

const OutlinedInputRow: React.FC<OutlinedInputRowProps> = ({
  children,
  right,
  active = false,
  style,
}) => {
  return (
    <View
      style={[
        styles.row,
        { borderColor: active ? "#4E83E7" : "#E0E5EA" },
        style,
      ]}
    >
      <View style={styles.content}>{children}</View>
      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    width: "100%",
    minHeight: 50,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  content: {
    flex: 1,
    justifyContent: "center",
  },
  right: {
    flexDirection: "row",
    alignItems: "center",
  },
});

export default React.memo(OutlinedInputRow);
