import { useState } from "react";
import * as Linking from "expo-linking";
import { Pressable, Text, View } from "react-native";
import { ShieldCheck } from "lucide-react-native";
import { Field, Notice, PrimaryButton, Screen, ScreenHeading } from "./components";
import { publicConfig } from "./config";
import { supabase } from "./supabase";
import { colors, styles } from "./theme";

type AuthMode = "sign-in" | "sign-up";

function messageForAuthError(message: string, mode: AuthMode): string {
  const normalized = message.toLowerCase();
  if (normalized.includes("invalid login credentials")) return "That email and password do not match. Check both and try again.";
  if (normalized.includes("email not confirmed")) return "Confirm your email before signing in. Open the confirmation email from Walkies, then return here.";
  if (normalized.includes("user already registered")) return "An account already uses this email. Choose Sign in instead.";
  if (normalized.includes("password")) return mode === "sign-up" ? "Choose a password with at least 8 characters." : "Check your password and try again.";
  if (normalized.includes("email")) return "Check that your email address is complete, then try again.";
  return mode === "sign-up" ? "Walkies could not create your account. Check your details and try again." : "Walkies could not sign you in. Check your details and try again.";
}

export function AuthScreen() {
  const authRedirectUrl = publicConfig.authRedirectUrl ?? Linking.createURL("auth/callback");
  const [mode, setMode] = useState<AuthMode>("sign-up");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (!email.trim().includes("@")) {
      setError("Enter a complete email address, such as name@example.com.");
      return;
    }
    if (password.length < 8) {
      setError("Enter a password with at least 8 characters.");
      return;
    }
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const credentials = { email: email.trim(), password };
      const result = mode === "sign-up"
        ? await supabase.auth.signUp({
            ...credentials,
            options: { emailRedirectTo: authRedirectUrl },
          })
        : await supabase.auth.signInWithPassword(credentials);
      if (result.error) {
        setError(messageForAuthError(result.error.message, mode));
      } else if (mode === "sign-up" && !result.data.session) {
        setMessage("We sent a confirmation link to your email. Open it to confirm your account, then return here and sign in.");
        setMode("sign-in");
      }
    } catch {
      setError("Walkies could not connect. Check that you are online, then try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <View style={styles.brandRow}><View style={styles.mark}><Text style={styles.markText}>W</Text></View><Text style={styles.brand}>Walkies</Text></View>
      <View style={styles.authIntro}><Text style={styles.eyebrow}>BETTER WALKS, TOGETHER</Text><ScreenHeading>Meet the dogs your dog will actually enjoy.</ScreenHeading><Text style={styles.body}>Thoughtful groups, clear expectations and no public home locations.</Text></View>
      <View style={styles.segment} accessibilityRole="tablist">
        {(["sign-up", "sign-in"] as const).map((value) => <Pressable accessibilityRole="tab" accessibilityState={{ selected: mode === value }} key={value} onPress={() => { setMode(value); setError(null); setMessage(null); }} style={({ pressed }) => [styles.segmentItem, mode === value && styles.segmentItemActive, pressed && styles.buttonPressed]}><Text style={[styles.segmentText, mode === value && styles.segmentTextActive]}>{value === "sign-up" ? "Create account" : "Sign in"}</Text></Pressable>)}
      </View>
      <Field autoCapitalize="none" autoComplete="email" keyboardType="email-address" label="Email" onChangeText={setEmail} placeholder="you@example.com" value={email} />
      <Field autoCapitalize="none" autoComplete={mode === "sign-up" ? "new-password" : "current-password"} label="Password" onChangeText={setPassword} placeholder="At least 8 characters" secureTextEntry value={password} />
      {message ? <Notice kind="success" text={message} /> : null}
      {error ? <Notice kind="error" text={error} /> : null}
      <PrimaryButton label={mode === "sign-up" ? "Create account" : "Sign in"} loading={loading} loadingLabel={mode === "sign-up" ? "Creating account" : "Signing in"} onPress={() => void submit()} />
      <View style={styles.trustLine}><ShieldCheck accessibilityElementsHidden color={colors.leaf} importantForAccessibility="no-hide-descendants" size={18} /><Text style={styles.trustText}>Your dog profile is private until you choose to share it.</Text></View>
    </Screen>
  );
}