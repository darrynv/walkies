import { useEffect, useRef, useState } from "react";
import { Fraunces_700Bold } from "@expo-google-fonts/fraunces/700Bold";
import { Manrope_400Regular } from "@expo-google-fonts/manrope/400Regular";
import { Manrope_600SemiBold } from "@expo-google-fonts/manrope/600SemiBold";
import { Manrope_700Bold } from "@expo-google-fonts/manrope/700Bold";
import { Manrope_800ExtraBold } from "@expo-google-fonts/manrope/800ExtraBold";
import { NavigationContainer } from "@react-navigation/native";
import { useFonts } from "expo-font";
import * as Linking from "expo-linking";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthScreen } from "./src/auth-screen";
import { LoadingScreen, MotionProvider } from "./src/components";
import { publicConfig } from "./src/config";
import { SignedInApp } from "./src/owner-screen";
import { parsePackInvitation } from "./src/pack-invitation";
import { pendingPackInvitationStorage } from "./src/pending-pack-invitation";
import { useSession } from "./src/use-session";

function AppContent() {
  const { session, loading } = useSession();
  const inboundUrl = Linking.useLinkingURL();
  const [pendingInvitation, setPendingInvitation] = useState<string | null>(null);
  const receivedInvitation = useRef(false);

  useEffect(() => {
    let active = true;
    void pendingPackInvitationStorage.get().then((code) => {
      if (active && !receivedInvitation.current) setPendingInvitation(code);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!inboundUrl) return;
    try {
      const code = parsePackInvitation(inboundUrl, publicConfig.inviteUrl);
      receivedInvitation.current = true;
      setPendingInvitation(code);
      void pendingPackInvitationStorage.set(code);
    } catch {
      // Authentication callbacks and unrelated links are handled elsewhere.
    }
  }, [inboundUrl]);

  function clearPendingInvitation() {
    setPendingInvitation(null);
    void pendingPackInvitationStorage.clear();
  }

  if (loading) return <LoadingScreen />;
  return session ? (
    <SignedInApp
      accessToken={session.access_token}
      onInvitationJoined={clearPendingInvitation}
      pendingInvitation={pendingInvitation}
    />
  ) : <AuthScreen />;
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
