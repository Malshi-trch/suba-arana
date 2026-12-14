import { Image, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Colors, Fonts } from "../constants/theme";

// Photo used behind the banner in the design. If it fails to load (offline / link
// expired) the banner simply stays solid green, so the app never breaks.
const BANNER_PHOTO =
  "https://lh3.googleusercontent.com/aida/ALJJyrDNTnQ5yIMaNuCm1m57havBKIs0KHsIWHcbntsE-SZkUR_A7WqUSuD3-o9uGs_rMG--Ose_mJCh2Dh-K060lErYucROxARAL4Tjv1IAv1nMl5ZJHDUzQbxcFj1Pvcyp6m42ON1NKvSAwMxyuAgvCpETICPJawJDOMGu1541lXLTtOnGOhGdSo-P8kFzrrg654Ye4MAHR3q1jF5qvdodEjyc0htlqB5yq08rps3UHRmlRBSdwWm7TjCryQ";

type Props = { tagline: string; headline: string };

export default function BrandBanner({ tagline, headline }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.banner, { paddingTop: insets.top + 24 }]}>
      <Image
        source={{ uri: BANNER_PHOTO }}
        style={styles.photo}
        resizeMode="cover"
      />
      <View style={styles.row}>
        <Image
          source={require("../../assets/images/logo.png")}
          style={styles.logo}
        />
        <View>
          <Text style={styles.brand}>Suba-Arana</Text>
          <Text style={styles.tagline}>{tagline}</Text>
        </View>
      </View>
      <Text style={styles.headline}>{headline}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 20,
    paddingBottom: 28,
    overflow: "hidden",
    gap: 16,
  },
  photo: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0.3,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  logo: { width: 40, height: 40, borderRadius: 8, backgroundColor: "#FFFFFF" },
  brand: { fontFamily: Fonts.headline, fontSize: 20, color: Colors.onPrimary },
  tagline: {
    fontFamily: Fonts.label,
    fontSize: 10,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: Colors.onPrimaryContainer,
    marginTop: 2,
  },
  headline: {
    fontFamily: Fonts.display,
    fontSize: 30,
    lineHeight: 36,
    color: Colors.onPrimary,
  },
});
