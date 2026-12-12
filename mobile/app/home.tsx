import { useRouter } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { getCurrentUser, logout } from "../src/api/auth";
import AppButton from "../src/components/AppButton";
import BrandBanner from "../src/components/BrandBanner";
import { Colors, Fonts } from "../src/constants/theme";

// Placeholder screen shown after a successful sign in / sign up.
export default function Home() {
  const router = useRouter();
  const user = getCurrentUser();

  const handleLogout = () => {
    logout();
    router.replace("/login");
  };

  return (
    <View style={styles.container}>
      <BrandBanner
        tagline="Direct Booking Network"
        headline={`Ayubowan, ${user?.name ?? "traveler"}!`}
      />
      <View style={styles.body}>
        <Text style={styles.title}>
          You are signed in as {user?.role ?? "guest"}
        </Text>
        <Text style={styles.sub}>
          The home screen (search and discovery) will be built in the next
          sprint.
        </Text>
        <AppButton title="Log out" onPress={handleLogout} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  body: { padding: 24, gap: 12 },
  title: { fontFamily: Fonts.headline, fontSize: 22, color: Colors.text },
  sub: {
    fontFamily: Fonts.body,
    fontSize: 14,
    color: Colors.textMuted,
    marginBottom: 12,
  },
});
