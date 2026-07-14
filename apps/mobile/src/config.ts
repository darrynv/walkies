interface PublicConfig {
  supabaseUrl: string;
  supabasePublishableKey: string;
  apiUrl: string;
  inviteUrl: string;
  authRedirectUrl: string | undefined;
}

function requirePublicValue(name: string, value: string | undefined): string {
  if (!value || /replace_me|PROJECT_REF/.test(value)) {
    throw new Error(`${name} is not configured`);
  }
  return value.replace(/\/$/, "");
}

export const publicConfig: PublicConfig = {
  supabaseUrl: requirePublicValue(
    "EXPO_PUBLIC_SUPABASE_URL",
    process.env.EXPO_PUBLIC_SUPABASE_URL,
  ),
  supabasePublishableKey: requirePublicValue(
    "EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  ),
  apiUrl: requirePublicValue("EXPO_PUBLIC_API_URL", process.env.EXPO_PUBLIC_API_URL),
  inviteUrl: requirePublicValue("EXPO_PUBLIC_INVITE_URL", process.env.EXPO_PUBLIC_INVITE_URL),
  authRedirectUrl: process.env.EXPO_PUBLIC_AUTH_REDIRECT_URL?.replace(/\/$/, ""),
};