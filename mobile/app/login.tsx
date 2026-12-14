import { Link, useRouter } from "expo-router";
import { useState } from "react";
import {
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { login, Role } from "../src/api/auth";
import AppButton from "../src/components/AppButton";
import AppInput from "../src/components/AppInput";
import BrandBanner from "../src/components/BrandBanner";
import RoleTabs from "../src/components/RoleTabs";
import { Colors, Fonts, Radius } from "../src/constants/theme";
import { validateEmail } from "../src/utils/validation";

const ROLES: { value: Role; label: string }[] = [
  { value: "guest", label: "Guest" },
  { value: "host", label: "Host" },
  { value: "admin", label: "Admin" },
];

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function Login() {
  const router = useRouter();
  const [role, setRole] = useState<Role>("guest");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({ email: "", password: "" });
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    const e = {
      email: validateEmail(email),
      password: password ? "" : "Enter your password",
    };
    setErrors(e);
    if (e.email || e.password) return;

    try {
      setLoading(true);
      await login(email, password, role);
      router.replace("/home");
    } catch (err: any) {
      Alert.alert("Sign in failed", err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <BrandBanner
          tagline="Direct Booking Network"
          headline="Welcome back to island stays"
        />

        <View style={styles.main}>
          <View style={styles.card}>
            <View style={{ gap: 4 }}>
              <Text style={styles.title}>Sign in</Text>
              <Text style={styles.subtitle}>
                Discover, compare, and directly book local homestays.
              </Text>
            </View>

            <RoleTabs options={ROLES} selected={role} onChange={setRole} />

            <View style={{ gap: 16 }}>
              <AppInput
                label="Email address"
                icon="mail"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                placeholder="you@mail.lk"
                error={errors.email}
              />
              <AppInput
                label="Password"
                icon="lock"
                isPassword
                value={password}
                onChangeText={setPassword}
                placeholder="Your password"
                error={errors.password}
                rightLabel={{
                  text: "Forgot?",
                  onPress: () =>
                    Alert.alert(
                      "Forgot password",
                      "Password reset will be added with the backend.",
                    ),
                }}
              />
              <AppButton
                title={`Sign in as ${capitalize(role)}`}
                onPress={handleLogin}
                loading={loading}
              />
            </View>

            <Text style={styles.footer}>
              New to Suba-Arana?{" "}
              <Link href="/register" style={styles.link}>
                Create account
              </Link>
            </Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: Colors.background },
  scroll: { flexGrow: 1 },
  main: { padding: 16, paddingTop: 24 },
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.card,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 20,
    gap: 20,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  title: {
    fontFamily: Fonts.headline,
    fontSize: 26,
    lineHeight: 32,
    color: Colors.text,
  },
  subtitle: {
    fontFamily: Fonts.body,
    fontSize: 12,
    lineHeight: 18,
    color: Colors.textMuted,
  },
  footer: {
    textAlign: "center",
    fontFamily: Fonts.body,
    fontSize: 12,
    color: Colors.textMuted,
  },
  link: { fontFamily: Fonts.label, fontSize: 12, color: Colors.primary },
});
