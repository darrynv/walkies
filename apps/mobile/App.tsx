import { Fraunces_700Bold } from "@expo-google-fonts/fraunces/700Bold";
import { Manrope_400Regular } from "@expo-google-fonts/manrope/400Regular";
import { Manrope_600SemiBold } from "@expo-google-fonts/manrope/600SemiBold";
import { Manrope_700Bold } from "@expo-google-fonts/manrope/700Bold";
import { Manrope_800ExtraBold } from "@expo-google-fonts/manrope/800ExtraBold";
import { NavigationContainer } from "@react-navigation/native";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthScreen } from "./src/auth-screen";
import { LoadingScreen, MotionProvider } from "./src/components";
import { SignedInApp } from "./src/owner-screen";
import { useSession } from "./src/use-session";

function AppContent() {
  const { session, loading } = useSession();
  if (loading) return <LoadingScreen />;
  return session ? <SignedInApp accessToken={session.access_token} /> : <AuthScreen />;
}

export default function App() {
  const [fontsLoaded] = useFonts({
    Fraunces_700Bold,
    Manrope_400Regular,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });

  return (
    <SafeAreaProvider>
      <MotionProvider>
        <StatusBar style="dark" />
        {fontsLoaded ? <NavigationContainer><AppContent /></NavigationContainer> : <LoadingScreen />}
      </MotionProvider>
    </SafeAreaProvider>
  );
}
