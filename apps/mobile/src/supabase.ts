import "react-native-url-polyfill/auto";
import { createClient } from "@supabase/supabase-js";
import { publicConfig } from "./config";
import { secureSessionStorage } from "./secure-storage";

export const supabase = createClient(
  publicConfig.supabaseUrl,
  publicConfig.supabasePublishableKey,
  {
    auth: {
      storage: secureSessionStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
);