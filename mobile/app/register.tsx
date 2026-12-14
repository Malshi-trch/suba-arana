import { MaterialIcons } from "@expo/vector-icons";
import { Link, useRouter } from "expo-router";
import { useState } from "react";
import {
    Alert,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { register } from "../src/api/auth";
import AppButton from "../src/components/AppButton";
import AppInput from "../src/components/AppInput";
import BrandBanner from "../src/components/BrandBanner";
import RoleTabs from "../src/components/RoleTabs";
import { Colors, Fonts, Radius } from "../src/constants/theme";
import {
    validateEmail,
    validateName,
    validatePassword,
    validatePhone,
} from "../src/utils/validation";

type SignUpRole = "guest" | "host";

const ROLES: { value: SignUpRole; label: string }[] = [
  { value: "guest", label: "Book Stays (Guest)" },
  { value: "host", label: "List Property (Host)" },
];

export default function Register() {
  const router = useRouter();
  const [role, setRole] = useState<SignUpRole>("guest");
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
  });
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    terms: "",
  });
  const [loading, setLoading] = useState(false);

  const update = (key: keyof typeof form) => (value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  const handleRegister = async () => {
    const e = {
      name: validateName(form.name),
      email: validateEmail(form.email),
      phone: validatePhone(form.phone),
      password: validatePassword(form.password),
      terms: agreed ? "" : "You must agree to the Terms & Privacy Policy",
    };
    setErrors(e);
    if (Object.values(e).some(Boolean)) return;

    try {
      setLoading(true);
      await register({ ...form, role });
      Alert.alert("Account created", "Welcome to Suba-Arana!", [
        { text: "Continue", onPress: () => router.replace("/home") },
      ]);
    } catch (err: any) {
      Alert.alert("Sign up failed", err.message);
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
          tagline="Join the Community"
          headline="Create your Suba-Arana account"
        />

        <View style={styles.main}>
          <View style={styles.card}>
            <RoleTabs options={ROLES} selected={role} onChange={setRole} />

            <View style={{ gap: 14 }}>
              <AppInput
                label="Full Name"
                value={form.name}
                onChangeText={update("name")}
                autoCapitalize="words"
                placeholder="e.g., Kasun Perera"
                error={errors.name}
              />
              <AppInput
                label="Email Address"
                value={form.email}
                onChangeText={update("email")}
                keyboardType="email-address"
                placeholder="kasun.perera@mail.lk"
                error={errors.email}
              />
              <AppInput
                label="Contact Number"
                value={form.phone}
                onChangeText={update("phone")}
                keyboardType="phone-pad"
                placeholder="+94 77 123 4567"
                error={errors.phone}
              />
              <AppInput
                label="Password"
                isPassword
                value={form.password}
                onChangeText={update("password")}
                placeholder="Min. 8 characters"
                error={errors.password}
              />

              <View style={{ gap: 6 }}>
                <Pressable
                  style={styles.termsRow}
                  onPress={() => setAgreed(!agreed)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: agreed }}
                >
                  <View style={[styles.checkbox, agreed && styles.checkboxOn]}>
                    {agreed && (
                      <MaterialIcons
                        name="check"
                        size={14}
                        color={Colors.onPrimary}
                      />
                    )}
                  </View>
                  <Text style={styles.termsText}>
                    I agree to the Suba-Arana Terms &amp; Privacy Policy.
                  </Text>
                </Pressable>
                {!!errors.terms && (
                  <Text style={styles.error}>{errors.terms}</Text>
                )}
              </View>

              <AppButton
                title={
                  role === "guest"
                    ? "Create Traveler Account"
                    : "Create Host Account"
                }
                onPress={handleRegister}
                loading={loading}
              />
            </View>

            <Text style={styles.footer}>
              Already have an account?{" "}
              <Link href="/login" style={styles.link}>
                Sign in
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
  main: { padding: 16, paddingTop: 24, paddingBottom: 32 },
  card: {
    backgroundColor: Colors.card,
    borderRadius: Radius.card,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 20,
    gap: 16,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  termsRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.field,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  checkboxOn: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  termsText: {
    flex: 1,
    fontFamily: Fonts.body,
    fontSize: 12,
    lineHeight: 18,
    color: Colors.textMuted,
  },
  error: { fontFamily: Fonts.body, fontSize: 12, color: Colors.error },
  footer: {
    textAlign: "center",
    fontFamily: Fonts.body,
    fontSize: 12,
    color: Colors.textMuted,
  },
  link: { fontFamily: Fonts.label, fontSize: 12, color: Colors.primary },
});
