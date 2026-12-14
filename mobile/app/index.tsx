import { Redirect } from "expo-router";

// The app opens on the Sign in screen.
export default function Index() {
  return <Redirect href="/login" />;
}
