import { useEffect, useState } from "react";
import {
  dogInputSchema,
  temperamentProfileInputSchema,
  type DogSummary,
  type PlayStyle,
  type Protocol,
  type TemperamentProfileInput,
  type Trigger,
  type VaccinationTier,
  type WeightClass,
} from "@walkies/contracts";
import { randomUUID } from "expo-crypto";
import { Check, LogOut, Plus } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import {
  ApiError,
  createDog,
  listDogs,
  messageForApiError,
  saveTemperamentProfile,
} from "./api";
import {
  ChoiceGroup,
  CollectionScreen,
  FadeThrough,
  Field,
  LoadingScreen,
  Notice,
  PrimaryButton,
  ScaleControl,
  Screen,
  ScreenHeading,
  SetupProgress,
  useSystemBack,
} from "./components";
import { supabase } from "./supabase";
import { colors, styles } from "./theme";
import { previousTemperamentStep } from "./navigation-decisions";

const sexOptions = [{ value: "female", label: "Female" }, { value: "male", label: "Male" }] as const;
const yesNoOptions = [{ value: "yes", label: "Yes" }, { value: "no", label: "No" }] as const;
const weightOptions = [
  { value: "toy", label: "Toy" }, { value: "small", label: "Small" },
  { value: "medium", label: "Medium" }, { value: "large", label: "Large" },
  { value: "giant", label: "Giant" },
] as const;
const playOptions = [
  { value: "chase", label: "Chase" }, { value: "wrestle", label: "Wrestle" },
  { value: "tug", label: "Tug" }, { value: "parallel-walker", label: "Parallel walks" },
  { value: "ball-obsessed", label: "Loves a ball" }, { value: "non-player", label: "Prefers not to play" },
] as const;
const triggerOptions = [
  { value: "bikes", label: "Bikes" }, { value: "skateboards", label: "Skateboards" },
  { value: "small-dogs", label: "Small dogs" }, { value: "intact-males", label: "Intact males" },
  { value: "resource-guarding-toys", label: "Toys" }, { value: "resource-guarding-food", label: "Food" },
  { value: "resource-guarding-water", label: "Water" }, { value: "prey-drive", label: "Prey drive" },
] as const;
const protocolOptions = [
  { value: "yellow-ribbon", label: "Needs extra space" },
  { value: "muzzle-trained", label: "Muzzle trained" },
  { value: "on-lead-only", label: "On lead only" },
] as const;
const vaccinationOptions = [
  { value: "unknown", label: "Not sure" }, { value: "c3", label: "C3" }, { value: "c5", label: "C5" },
] as const;
const preventionOptions = [
  { value: "current", label: "Current" }, { value: "not-current", label: "Not current" }, { value: "unknown", label: "Not sure" },
] as const;

function messageFor(error: unknown): string {
  if (error instanceof ApiError && error.status === 401) {
    void supabase.auth.signOut();
    return "Your session expired. Sign in again to continue.";
  }
  return messageForApiError(error);
}

function DogIdentityScreen({ accessToken, onCreated }: { accessToken: string; onCreated: (dog: DogSummary) => void }) {
  const [requestKey] = useState(() => randomUUID());
  const [name, setName] = useState("");
  const [breeds, setBreeds] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [sex, setSex] = useState<"female" | "male" | null>(null);
  const [desexed, setDesexed] = useState<"yes" | "no" | null>(null);
  const [registered, setRegistered] = useState<"yes" | "no" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit() {
    const parsed = dogInputSchema.safeParse({
      name,
      breedLabels: breeds.split(",").map((breed) => breed.trim()).filter(Boolean),
      sex,
      desexed: desexed === "yes",
      dateOfBirth: dateOfBirth.trim() || null,
      councilRegistrationConfirmed: registered === "yes",
    });
    if (!sex || !desexed || !registered || !parsed.success) {
      setError(parsed.success ? "Choose an option for each dog detail." : parsed.error.issues[0]?.message ?? "Check your dog's details.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      onCreated(await createDog(accessToken, parsed.data, requestKey));
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <SetupProgress step={2} /><ScreenHeading>Now, who are we walking with?</ScreenHeading><Text style={styles.body}>Start with the facts. Three short temperament steps come next, with no “good dog” or “bad dog” labels.</Text>
      <Field label="Dog's name" maxLength={80} onChangeText={setName} placeholder="Banjo" value={name} />
      <Field label="Breed or breed mix" maxLength={323} onChangeText={setBreeds} placeholder="Greyhound, mixed breed" value={breeds} />
      <Field autoCapitalize="none" label="Date of birth (optional)" onChangeText={setDateOfBirth} placeholder="YYYY-MM-DD" value={dateOfBirth} />
      <ChoiceGroup label="Sex" onChange={(value) => setSex(value[0] ?? null)} options={sexOptions} selected={sex ? [sex] : []} />
      <ChoiceGroup label="Desexed" onChange={(value) => setDesexed(value[0] ?? null)} options={yesNoOptions} selected={desexed ? [desexed] : []} />
      <ChoiceGroup label="Council registration confirmed" onChange={(value) => setRegistered(value[0] ?? null)} options={yesNoOptions} selected={registered ? [registered] : []} />
      {error ? <Notice kind="error" text={error} /> : null}
      <PrimaryButton label="Save dog details" loading={loading} onPress={() => void submit()} />
    </Screen>
  );
}

function TemperamentWizard({ accessToken, dog, onDeferred, onSaved }: { accessToken: string; dog: DogSummary; onDeferred: () => void; onSaved: () => void }) {
  const [requestKey] = useState(() => randomUUID());
  const [step, setStep] = useState(1);
  const [weightClass, setWeightClass] = useState<WeightClass | null>(null);
  const [dogSociability, setDogSociability] = useState(3);
  const [peopleSociability, setPeopleSociability] = useState(3);
  const [energy, setEnergy] = useState(3);
  const [staminaMinutes, setStaminaMinutes] = useState("45");
  const [playStyles, setPlayStyles] = useState<PlayStyle[]>([]);
  const [triggers, setTriggers] = useState<Trigger[]>([]);
  const [protocols, setProtocols] = useState<Protocol[]>([]);
  const [vaccinationTier, setVaccinationTier] = useState<VaccinationTier>("unknown");
  const [vaccinationDate, setVaccinationDate] = useState("");
  const [prevention, setPrevention] = useState<"current" | "not-current" | "unknown">("unknown");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useSystemBack(true, () => {
    setError(null);
    const previousStep = previousTemperamentStep(step);
    if (previousStep === null) {
      onDeferred();
      return;
    }
    setStep(previousStep);
  });

  function next() {
    if (step === 1 && !weightClass) {
      setError("Choose the size that best fits your dog.");
      return;
    }
    if (step === 2 && playStyles.length === 0) {
      setError("Choose at least one play or walking style.");
      return;
    }
    setError(null);
    setStep((current) => Math.min(3, current + 1));
  }

  async function submit() {
    const candidate: TemperamentProfileInput = {
      weightClass: weightClass ?? "medium",
      dogSociability,
      peopleSociability,
      energy,
      staminaMinutes: Number(staminaMinutes),
      playStyles,
      triggers,
      protocols,
      vaccinationTier,
      vaccinationDate: vaccinationDate.trim() || null,
      parasitePreventionCurrent: prevention === "unknown" ? null : prevention === "current",
    };
    const parsed = temperamentProfileInputSchema.safeParse(candidate);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check the temperament details.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await saveTemperamentProfile(accessToken, dog.id, parsed.data, requestKey);
      onSaved();
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setLoading(false);
    }
  }

  const footer = (
    <>
      {step < 3 ? <PrimaryButton label="Continue" onPress={next} /> : <PrimaryButton label="Save temperament profile" loading={loading} onPress={() => void submit()} />}
      {step > 1 ? <Pressable accessibilityRole="button" onPress={() => { setError(null); setStep((current) => current - 1); }} style={({ pressed }) => [styles.secondaryButton, pressed && styles.buttonPressed]}><Text style={styles.secondaryButtonText}>Back</Text></Pressable> : null}
      {step === 1 ? <Pressable accessibilityRole="button" onPress={onDeferred} style={({ pressed }) => [styles.textButton, styles.deferButton, pressed && styles.buttonPressed]}><Text style={styles.textButtonLabel}>Finish later</Text></Pressable> : null}
    </>
  );

  return (
    <Screen footer={footer}>
      <FadeThrough motionKey={step}><SetupProgress step={step + 2} /><ScreenHeading focusKey={step}>{step === 1 ? `How does ${dog.name} move through the world?` : step === 2 ? `What helps ${dog.name} feel comfortable?` : "A quick health check."}</ScreenHeading>{step === 1 ? <><Text style={styles.body}>Use your everyday experience. These answers guide introductions; they never diagnose your dog.</Text><ChoiceGroup label="Size" onChange={(value) => setWeightClass(value[0] ?? null)} options={weightOptions} selected={weightClass ? [weightClass] : []} /><ScaleControl highLabel="Very social" label="Comfort around dogs" lowLabel="Needs distance" onChange={setDogSociability} value={dogSociability} /><ScaleControl highLabel="Very social" label="Comfort around people" lowLabel="Slow to warm" onChange={setPeopleSociability} value={peopleSociability} /><ScaleControl highLabel="High energy" label="Energy" lowLabel="Easy going" onChange={setEnergy} value={energy} /><Field keyboardType="number-pad" label="Comfortable walk duration (minutes)" onChangeText={setStaminaMinutes} value={staminaMinutes} /></> : null}{step === 2 ? <><Text style={styles.body}>Select everything that applies. Sharing useful context is a strength, not a warning label.</Text><ChoiceGroup label="Play and walking style" multiple onChange={setPlayStyles} options={playOptions} selected={playStyles} /><ChoiceGroup label="Things that may need management" multiple onChange={setTriggers} options={triggerOptions} selected={triggers} /><ChoiceGroup label="Helpful protocols" multiple onChange={setProtocols} options={protocolOptions} selected={protocols} /></> : null}{step === 3 ? <><Text style={styles.body}>Self-declared for now. Verification can be added later without making safety a paid feature.</Text><ChoiceGroup label="Vaccination tier" onChange={(value) => setVaccinationTier(value[0] ?? "unknown")} options={vaccinationOptions} selected={[vaccinationTier]} />{vaccinationTier !== "unknown" ? <Field autoCapitalize="none" label="Vaccination date" onChangeText={setVaccinationDate} placeholder="YYYY-MM-DD" value={vaccinationDate} /> : null}<ChoiceGroup label="Parasite prevention" onChange={(value) => setPrevention(value[0] ?? "unknown")} options={preventionOptions} selected={[prevention]} /></> : null}{error ? <Notice kind="error" text={error} /> : null}</FadeThrough>
    </Screen>
  );
}

function HouseholdSummary({ ownerName, dogs, onAdd, onFinish, onOpenPacks }: { ownerName: string; dogs: DogSummary[]; onAdd: () => void; onFinish: (dog: DogSummary) => void; onOpenPacks: () => void }) {
  const ready = dogs.length > 0 && dogs.every((dog) => dog.currentTemperamentRevision);
  const header = <><View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.readyIcon}><Check color={colors.paper} size={34} strokeWidth={2.6} /></View><Text style={styles.eyebrow}>{ready ? "HOUSEHOLD READY" : "PROFILE SAVED"}</Text><ScreenHeading>{ready ? `Nice work, ${ownerName}.` : `Good start, ${ownerName}.`}</ScreenHeading><Text style={styles.body}>{ready ? "Your completed profiles can now support Pack screening and future compatibility guidance. They stay private until you choose to share them." : "Your dog’s facts are saved. Finish their temperament profile when you’re ready to improve Pack screening and future matches."}</Text></>;
  const footer = <><Pressable accessibilityRole="button" onPress={onAdd} style={({ pressed }) => [styles.secondaryButton, pressed && styles.buttonPressed]}><Plus color={colors.forest} size={19} /><Text style={styles.secondaryButtonText}>Add another dog</Text></Pressable><PrimaryButton label="Explore local Packs" onPress={onOpenPacks} /><Text style={styles.disclaimer}>Compatibility is guidance, not a guarantee of behaviour or safety. Owners and organisers remain responsible for every physical introduction.</Text><Pressable accessibilityRole="button" onPress={() => void supabase.auth.signOut()} style={({ pressed }) => [styles.textButton, pressed && styles.buttonPressed]}><LogOut color={colors.forest} size={17} /><Text style={styles.textButtonLabel}>Sign out</Text></Pressable></>;
  return <CollectionScreen data={dogs} empty={<Text style={styles.body}>No dog profiles yet.</Text>} footer={footer} header={header} keyExtractor={(dog)=>dog.id} renderItem={({item:dog,index})=><View style={[styles.dogBand, index===dogs.length-1&&styles.dogBandLast]}><View style={styles.dogBandHeader}><View style={styles.flex}><Text style={styles.dogName}>{dog.name}</Text><Text style={styles.dogMeta}>{dog.breedLabels.join(" + ")} · {dog.desexed?"Desexed":"Not desexed"}</Text></View><Text style={styles.statusText}>{dog.currentTemperamentRevision?`REV ${dog.currentTemperamentRevision}`:"INCOMPLETE"}</Text></View>{!dog.currentTemperamentRevision?<Pressable accessibilityRole="button" onPress={()=>onFinish(dog)} style={({ pressed }) => [styles.textButton, pressed && styles.buttonPressed]}><Text style={styles.textButtonLabel}>Finish temperament profile</Text></Pressable>:null}</View>}/>;
}

export function DogExperience({ accessToken, ownerName, onReady, onOpenPacks }: { accessToken: string; ownerName: string; onReady?: (dogs: DogSummary[]) => void; onOpenPacks: () => void }) {
  const [dogs, setDogs] = useState<DogSummary[]>([]);
  const [selectedDog, setSelectedDog] = useState<DogSummary | null>(null);
  const [mode, setMode] = useState<"identity" | "temperament" | "summary">("summary");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);

  useSystemBack(mode === "identity" && dogs.length > 0, () => setMode("summary"));

  useEffect(() => {
    let active = true;
    void listDogs(accessToken).then((loaded) => {
      if (!active) return;
      setDogs(loaded);
      onReady?.(loaded);
      const incomplete = loaded.find((dog) => !dog.currentTemperamentRevision);
      if (incomplete) { setSelectedDog(incomplete); setMode("temperament"); }
      else if (loaded.length === 0) setMode("identity");
    }).catch((caught: unknown) => { if (active) setError(messageFor(caught)); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [accessToken, loadAttempt, onReady]);

  if (loading) return <LoadingScreen />;
  if (error) return <Screen><ScreenHeading>We could not load your dogs.</ScreenHeading><Notice kind="error" text={error} /><PrimaryButton label="Try again" onPress={() => { setLoading(true); setLoadAttempt((attempt) => attempt + 1); }} /></Screen>;
  if (mode === "identity") return <DogIdentityScreen accessToken={accessToken} onCreated={(dog) => { setDogs((current) => { const updated=[...current,dog]; onReady?.(updated); return updated; }); setSelectedDog(dog); setMode("temperament"); }} />;
  if (mode === "temperament" && selectedDog) return <TemperamentWizard accessToken={accessToken} dog={selectedDog} onDeferred={() => { setSelectedDog(null); setMode("summary"); }} onSaved={() => { setDogs((current) => { const updated=current.map((dog) => dog.id === selectedDog.id ? { ...dog, currentTemperamentRevision: (dog.currentTemperamentRevision ?? 0) + 1 } : dog); onReady?.(updated); return updated; }); setSelectedDog(null); setMode("summary"); }} />;
  return <HouseholdSummary dogs={dogs} onAdd={() => setMode("identity")} onFinish={(dog) => { setSelectedDog(dog); setMode("temperament"); }} onOpenPacks={onOpenPacks} ownerName={ownerName} />;
}