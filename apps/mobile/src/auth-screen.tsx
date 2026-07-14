import { useState } from "react";
import * as Linking from "expo-linking";
import { Pressable, Text, View } from "react-native";
import { ShieldCheck } from "lucide-react-native";
import { Field, Notice, PrimaryButton, Screen, ScreenHeading } from "./components";
import { publicConfig } from "./config";
import { supabase } from "./supabase";
import { colors, styles } from "./theme";

type AuthMode = "sign-in" | "sign-up";

export function AuthScreen() {
  const authRedirectUrl = publicConfig.authRedirectUrl ?? Linking.createURL("auth/callback");
  const [mode, setMode] = useState<AuthMode>("sign-up");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (!email.includes("@") || password.length < 8) {
      setError("Enter a valid email and a password of at least 8 characters.");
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
        setError(result.error.message);
      } else if (mode === "sign-up" && !result.data.session) {
        setMessage("Check your email to confirm your account. The confirmation link will return you to Walkies.");
        setMode("sign-in");
      }
    } catch {
      setError("Walkies could not reach the sign-in service. Try again shortly.");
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
      <PrimaryButton label={mode === "sign-up" ? "Create account" : "Sign in"} loading={loading} onPress={() => void submit()} />
      <View style={styles.trustLine}><ShieldCheck accessibilityElementsHidden color={colors.leaf} importantForAccessibility="no-hide-descendants" size={18} /><Text style={styles.trustText}>Your dog profile is private until you choose to share it.</Text></View>
    </Screen>
  );
}