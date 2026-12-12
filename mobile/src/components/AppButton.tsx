import { MaterialIcons } from "@expo/vector-icons";
import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import { Colors, Fonts, Radius } from "../constants/theme";

type Props = { title: string; onPress: () => void; loading?: boolean };

export default function AppButton({ title, onPress, loading }: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        (pressed || loading) && styles.pressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={Colors.onPrimary} />
      ) : (
        <>
          <Text style={styles.text}>{title}</Text>
          <MaterialIcons
            name="arrow-forward"
            size={18}
            color={Colors.onPrimary}
          />
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.primary,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: Radius.input,
    minHeight: 48,
  },
  pressed: { backgroundColor: Colors.primaryContainer },
  text: { fontFamily: Fonts.label, fontSize: 14, color: Colors.onPrimary },
});
