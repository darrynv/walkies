import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import * as Linking from "expo-linking";
import { AppState } from "react-native";
import { supabase } from "./supabase";

export function useSession(): { session: Session | null; loading: boolean } {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function applySessionUrl(url: string | null) {
      if (!url) return;
      const parsed = new URL(url);
      const params = new URLSearchParams(parsed.hash.replace(/^#/, ""));
      const accessToken = params.get("access_token");
      const refreshToken = params.get("refresh_token");
      if (!accessToken || !refreshToken) return;
      await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
    }

    void Linking.getInitialURL().then(applySessionUrl);
    const linkingSubscription = Linking.addEventListener("url", ({ url }) => {
      void applySessionUrl(url);
    });
    void supabase.auth.getSession().then(({ data }) => {
      if (active) {
        setSession(data.session);
        setLoading(false);
      }
    });

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setLoading(false);
    });
    if (AppState.currentState === "active") {
      supabase.auth.startAutoRefresh();
    }
    const appStateSubscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        supabase.auth.startAutoRefresh();
      } else {
        supabase.auth.stopAutoRefresh();
      }
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
      appStateSubscription.remove();
      linkingSubscription.remove();
      supabase.auth.stopAutoRefresh();
    };
  }, []);

  return { session, loading };
}