import { useEffect, useRef, useState } from "react";
import type { OwnerProfile } from "@walkies/contracts";
import type { DogSummary } from "@walkies/contracts";
import { ownerProfileInputSchema } from "@walkies/contracts";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { LogOut, UserRound } from "lucide-react-native";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import { getMediaManifest, getOwnerProfile, messageForApiError, saveOwnerProfile } from "./api";
import { Field, LoadingScreen, Notice, PrimaryButton, Screen, ScreenHeading, SetupProgress } from "./components";
import { DogExperience } from "./dog-screen";
import { loadStagedPhotos, saveLocalPhotos, type LocalPhoto } from "./media";
import { PackWorkspace } from "./pack-screen";
import { OwnerPortraitEditor } from "./photo-components";
import { supabase } from "./supabase";
import { styles } from "./theme";

type SignedInStackParams = {
  Dogs: undefined;
  Profile: undefined;
  Packs: undefined;
};

const SignedInStack = createNativeStackNavigator<SignedInStackParams>();

function OwnerOnboarding({ accessToken, onSaved }: { accessToken: string; onSaved: (owner: OwnerProfile) => void }) {
  const { fontScale, width } = useWindowDimensions();
  const [firstName, setFirstName] = useState("");
  const [suburbCode, setSuburbCode] = useState("");
  const [birthMonth, setBirthMonth] = useState("");
  const [birthYear, setBirthYear] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [savedOwner, setSavedOwner] = useState<OwnerProfile | null>(null);
  const [photo, setPhoto] = useState<LocalPhoto | null>(null);

  async function submit() {
    const parsed = ownerProfileInputSchema.safeParse({ firstName, suburbCode, birthMonth: Number(birthMonth), birthYear: Number(birthYear) });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your name, suburb and birth date, then try again.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const owner = await saveOwnerProfile(accessToken, parsed.data);
      if (!owner) throw new Error("Your profile may have been saved, but Walkies could not load it. Return to sign in before trying again.");
      setSavedOwner(owner);
    } catch (caught) {
      setError(messageForApiError(caught));
    } finally {
      setLoading(false);
    }
  }

  async function savePhoto() {
    if (!savedOwner || !photo) return;
    setLoading(true);
    setError(null);
    try {
      const manifest = await saveLocalPhotos(accessToken, { type: "owner" }, 0, [photo]);
      onSaved({ ...savedOwner, portrait: manifest.assets[0] ?? null });
    } catch (caught) {
      setError(messageForApiError(caught));
    } finally {
      setLoading(false);
    }
  }

  if (savedOwner) {
    return (
      <Screen>
        <SetupProgress step={2} total={7} />
        <ScreenHeading>Add a photo of you.</ScreenHeading>
        <Text style={styles.body}>A clear, current photo helps relevant Pack members recognise who they are meeting. It stays private outside Packs you join.</Text>
        <OwnerPortraitEditor photo={photo} onChange={setPhoto} onError={setError} />
        {error ? <Notice kind="error" text={error} /> : null}
        {photo ? <PrimaryButton label="Save and continue" loading={loading} loadingLabel="Saving your photo" onPress={() => void savePhoto()} /> : null}
        <Pressable accessibilityRole="button" disabled={loading} onPress={() => onSaved(savedOwner)} style={({ pressed }) => [styles.textButton, styles.deferButton, pressed && styles.buttonPressed]}>
          <Text style={styles.textButtonLabel}>Add later</Text>
        </Pressable>
      </Screen>
    );
  }

  return (
    <Screen>
      <SetupProgress step={1} total={7} /><ScreenHeading>First, tell us about you.</ScreenHeading><Text style={styles.body}>Other owners only see your first name and suburb. Your precise home location and birth date stay private.</Text>
      <Field label="First name" maxLength={80} onChangeText={setFirstName} placeholder="Darryn" value={firstName} />
      <Field autoCapitalize="words" label="Suburb or postcode" maxLength={24} onChangeText={setSuburbCode} placeholder="Newtown or 2042" value={suburbCode} />
      <View style={[styles.row, (fontScale >= 1.5 || width < 360) && styles.rowStacked]}><View style={styles.rowItem}><Field keyboardType="number-pad" label="Birth month" maxLength={2} onChangeText={setBirthMonth} placeholder="MM" value={birthMonth} /></View><View style={styles.rowItem}><Field keyboardType="number-pad" label="Birth year" maxLength={4} onChangeText={setBirthYear} placeholder="YYYY" value={birthYear} /></View></View>
      <Text style={styles.helper}>We use your birth month and year only to confirm you are 17 or older.</Text>
      {error ? <Notice kind="error" text={error} /> : null}
      <PrimaryButton label="Save and continue" loading={loading} loadingLabel="Saving your profile" onPress={() => void submit()} />
    </Screen>
  );
}

function OwnerPhotoSettings({ accessToken, owner, onBack, onSaved }: {
  accessToken: string;
  owner: OwnerProfile;
  onBack: () => void;
  onSaved: (owner: OwnerProfile) => void;
}) {
  const [photo, setPhoto] = useState<LocalPhoto | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manifestVersion, setManifestVersion] = useState(0);

  useEffect(() => {
    void getMediaManifest(accessToken, { type: "owner" })
      .then(async (manifest) => {
        setManifestVersion(manifest.version);
        setPhoto((await loadStagedPhotos(accessToken, manifest.assets))[0] ?? null);
      })
      .catch((caught: unknown) => setError(messageForApiError(caught)));
  }, [accessToken]);

  async function save() {
    setLoading(true);
    setError(null);
    try {
      const manifest = await saveLocalPhotos(accessToken, { type: "owner" }, manifestVersion, photo ? [photo] : []);
      onSaved({ ...owner, portrait: manifest.assets[0] ?? null });
      onBack();
    } catch (caught) {
      setError(messageForApiError(caught));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <Pressable accessibilityRole="button" onPress={onBack} style={({ pressed }) => [styles.textButton, pressed && styles.buttonPressed]}><Text style={styles.textButtonLabel}>Back to your dogs</Text></Pressable>
      <ScreenHeading>Your profile photo</ScreenHeading>
      <Text style={styles.body}>Relevant Pack members use this photo to recognise who they are meeting. It is not shown publicly.</Text>
      <OwnerPortraitEditor photo={photo} onChange={setPhoto} onError={setError} />
      {error ? <Notice kind="error" text={error} /> : null}
      <PrimaryButton label="Save profile photo" loading={loading} loadingLabel="Saving profile photo" onPress={() => void save()} />
    </Screen>
  );
}

export function SignedInApp({ accessToken, pendingInvitation, onInvitationJoined }: { accessToken: string; pendingInvitation: string | null; onInvitationJoined: () => void }) {
  const [owner, setOwner] = useState<OwnerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dogs, setDogs] = useState<DogSummary[]>([]);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const routedInvitation = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void getOwnerProfile(accessToken).then((profile) => { if (active) setOwner(profile); }).catch((caught: unknown) => { if (active) setError(messageForApiError(caught)); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [accessToken, loadAttempt]);

  if (loading) return <LoadingScreen label="Loading your profile" />;
  if (error) return <Screen><ScreenHeading>Your profile did not load.</ScreenHeading><Notice kind="error" text={error} /><PrimaryButton label="Try loading again" onPress={() => setLoadAttempt((attempt) => attempt + 1)} /><Pressable accessibilityRole="button" style={({ pressed }) => [styles.secondaryButton, pressed && styles.buttonPressed]} onPress={() => void supabase.auth.signOut()}><Text style={styles.secondaryButtonText}>Return to sign in</Text></Pressable></Screen>;
  if (!owner) return <OwnerOnboarding accessToken={accessToken} onSaved={setOwner} />;
  return (
    <SignedInStack.Navigator screenOptions={{ animation: "default", animationMatchesGesture: true, headerShown: false }}>
      <SignedInStack.Screen name="Dogs">
        {({ navigation }) => <DogExperience accessToken={accessToken} onEditOwner={() => navigation.navigate("Profile")} onOpenPacks={() => navigation.navigate("Packs")} onReady={(loadedDogs) => { setDogs(loadedDogs); if (pendingInvitation && loadedDogs.length > 0 && routedInvitation.current !== pendingInvitation) { routedInvitation.current = pendingInvitation; navigation.navigate("Packs"); } }} ownerName={owner.firstName} />}
      </SignedInStack.Screen>
      <SignedInStack.Screen name="Profile">
        {({ navigation }) => <OwnerPhotoSettings accessToken={accessToken} owner={owner} onBack={() => navigation.goBack()} onSaved={setOwner} />}
      </SignedInStack.Screen>
      <SignedInStack.Screen name="Packs">
        {({ navigation }) => <PackWorkspace accessToken={accessToken} dogs={dogs} initialInvitation={pendingInvitation} onBackToDogs={() => navigation.goBack()} onInvitationJoined={onInvitationJoined} />}
      </SignedInStack.Screen>
    </SignedInStack.Navigator>
  );
}