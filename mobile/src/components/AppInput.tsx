import { MaterialIcons } from "@expo/vector-icons";
import { ComponentProps, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from "react-native";
import { Colors, Fonts, Radius } from "../constants/theme";

type Props = TextInputProps & {
  label: string;
  error?: string;
  icon?: ComponentProps<typeof MaterialIcons>["name"]; // icon on the left
  isPassword?: boolean; // adds the show/hide eye
  rightLabel?: { text: string; onPress: () => void }; // e.g. "Forgot?"
};

export default function AppInput({
  label,
  error,
  icon,
  isPassword,
  rightLabel,
  ...rest
}: Props) {
  const [hidden, setHidden] = useState(true);
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrapper}>
      <View style={styles.labelRow}>
        <Text style={styles.label}>{label}</Text>
        {rightLabel && (
          <Pressable onPress={rightLabel.onPress} hitSlop={8}>
            <Text style={styles.rightLabel}>{rightLabel.text}</Text>
          </Pressable>
        )}
      </View>

      <View
        style={[
          styles.field,
          focused && styles.fieldFocused,
          !!error && styles.fieldError,
        ]}
      >
        {icon && (
          <MaterialIcons
            name={icon}
            size={20}
            color={Colors.icon}
            style={styles.leftIcon}
          />
        )}
        <TextInput
          style={styles.input}
          placeholderTextColor={Colors.icon}
          secureTextEntry={isPassword && hidden}
          autoCapitalize="none"
          autoCorrect={false}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          {...rest}
        />
        {isPassword && (
          <Pressable
            onPress={() => setHidden(!hidden)}
            hitSlop={10}
            accessibilityLabel="Show or hide password"
          >
            <MaterialIcons
              name={hidden ? "visibility" : "visibility-off"}
              size={20}
              color={Colors.icon}
            />
          </Pressable>
        )}
      </View>

      {!!error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 6 },
  labelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  label: { fontFamily: Fonts.label, fontSize: 12, color: Colors.text },
  rightLabel: { fontFamily: Fonts.label, fontSize: 12, color: Colors.primary },
  field: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.field,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.input,
    paddingHorizontal: 14,
  },
  fieldFocused: { borderColor: Colors.primary, borderWidth: 1.5 },
  fieldError: { borderColor: Colors.error },
  leftIcon: { marginRight: 10 },
  input: {
    flex: 1,
    paddingVertical: 11,
    fontFamily: Fonts.body,
    fontSize: 14,
    color: Colors.text,
  },
  error: { fontFamily: Fonts.body, fontSize: 12, color: Colors.error },
});
