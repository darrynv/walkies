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
import { Image } from "expo-image";
import { Check, Image as ImageIcon, LogOut, Plus, UserRound } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
import {
  ApiError,
  createDog,
  getMediaManifest,
  getMediaReadUrl,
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
import { loadStagedPhotos, saveLocalPhotos, type LocalPhoto } from "./media";
import { DogGalleryEditor } from "./photo-components";

const sexOptions = [
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
] as const;
const yesNoOptions = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
] as const;
const weightOptions = [
  { value: "toy", label: "Toy" },
  { value: "small", label: "Small" },
  { value: "medium", label: "Medium" },
  { value: "large", label: "Large" },
  { value: "giant", label: "Giant" },
] as const;
const playOptions = [
  { value: "chase", label: "Chase" },
  { value: "wrestle", label: "Wrestle" },
  { value: "tug", label: "Tug" },
  { value: "parallel-walker", label: "Parallel walks" },
  { value: "ball-obsessed", label: "Loves a ball" },
  { value: "non-player", label: "Prefers not to play" },
] as const;
const triggerOptions = [
  { value: "bikes", label: "Bikes" },
  { value: "skateboards", label: "Skateboards" },
  { value: "small-dogs", label: "Small dogs" },
  { value: "intact-males", label: "Intact males" },
  { value: "resource-guarding-toys", label: "Toys" },
  { value: "resource-guarding-food", label: "Food" },
  { value: "resource-guarding-water", label: "Water" },
  { value: "prey-drive", label: "Prey drive" },
] as const;
const protocolOptions = [
  { value: "yellow-ribbon", label: "Needs extra space" },
  { value: "muzzle-trained", label: "Muzzle trained" },
  { value: "on-lead-only", label: "On lead only" },
] as const;
const vaccinationOptions = [
  { value: "unknown", label: "Not sure" },
  { value: "c3", label: "C3 recorded (core vaccines)" },
  { value: "c5", label: "C5 recorded (core and respiratory vaccines)" },
] as const;
const preventionOptions = [
  { value: "current", label: "Current" },
  { value: "not-current", label: "Not current" },
  { value: "unknown", label: "Not sure" },
] as const;

function messageFor(error: unknown): string {
  if (error instanceof ApiError && error.status === 401) {
    void supabase.auth.signOut();
    return "Your session expired. Sign in again to continue.";
  }
  return messageForApiError(error);
}

function DogIdentityScreen({
  accessToken,
  onCreated,
}: {
  accessToken: string;
  onCreated: (dog: DogSummary) => void;
}) {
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
      breedLabels: breeds
        .split(",")
        .map((breed) => breed.trim())
        .filter(Boolean),
      sex,
      desexed: desexed === "yes",
      dateOfBirth: dateOfBirth.trim() || null,
      councilRegistrationConfirmed: registered === "yes",
    });
    if (!sex || !desexed || !registered || !parsed.success) {
      setError(
        parsed.success
          ? "Choose an option for each dog detail."
          : (parsed.error.issues[0]?.message ?? "Check your dog's details."),
      );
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
      <SetupProgress step={3} total={7} />
      <ScreenHeading>Now, who are we walking with?</ScreenHeading>
      <Text style={styles.body}>
        Start with the facts. Next, three short steps cover how your dog walks,
        plays and feels around others. There are no “good dog” or “bad dog”
        labels.
      </Text>
      <Field
        label="Dog's name"
        maxLength={80}
        onChangeText={setName}
        placeholder="Banjo"
        value={name}
      />
      <Field
        label="Breed or breed mix"
        maxLength={323}
        onChangeText={setBreeds}
        placeholder="Greyhound, mixed breed"
        value={breeds}
      />
      <Field
        autoCapitalize="none"
        label="Date of birth (optional)"
        onChangeText={setDateOfBirth}
        placeholder="YYYY-MM-DD"
        value={dateOfBirth}
      />
      <ChoiceGroup
        label="Sex"
        onChange={(value) => setSex(value[0] ?? null)}
        options={sexOptions}
        selected={sex ? [sex] : []}
      />
      <ChoiceGroup
        label="Desexed"
        onChange={(value) => setDesexed(value[0] ?? null)}
        options={yesNoOptions}
        selected={desexed ? [desexed] : []}
      />
      <ChoiceGroup
        label="Council registration confirmed"
        onChange={(value) => setRegistered(value[0] ?? null)}
        options={yesNoOptions}
        selected={registered ? [registered] : []}
      />
      {error ? <Notice kind="error" text={error} /> : null}
      <PrimaryButton
        label="Save dog details"
        loading={loading}
        loadingLabel="Saving dog details"
        onPress={() => void submit()}
      />
    </Screen>
  );
}

function DogPhotoScreen({ accessToken, dog, onContinue }: {
  accessToken: string;
  dog: DogSummary;
  onContinue: (dog: DogSummary) => void;
}) {
  const [photos, setPhotos] = useState<LocalPhoto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function save() {
    setLoading(true);
    setError(null);
    try {
      const manifest = await saveLocalPhotos(accessToken, { type: "dog", dogId: dog.id }, 0, photos);
      onContinue({ ...dog, photos: manifest.assets });
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <SetupProgress step={4} total={7} />
      <ScreenHeading>Show us {dog.name}.</ScreenHeading>
      <Text style={styles.body}>Add up to five clear photos. The cover photo appears first when relevant Pack members view {dog.name}'s profile.</Text>
      <DogGalleryEditor photos={photos} onChange={setPhotos} onError={setError} />
      {error ? <Notice kind="error" text={error} /> : null}
      {photos.length > 0 ? <PrimaryButton label="Save photos and continue" loading={loading} loadingLabel="Saving photos" onPress={() => void save()} /> : null}
      <Pressable accessibilityRole="button" disabled={loading} onPress={() => onContinue(dog)} style={({ pressed }) => [styles.textButton, styles.deferButton, pressed && styles.buttonPressed]}>
        <Text style={styles.textButtonLabel}>Add later</Text>
      </Pressable>
    </Screen>
  );
}

function TemperamentWizard({
  accessToken,
  dog,
  onDeferred,
  onSaved,
}: {
  accessToken: string;
  dog: DogSummary;
  onDeferred: () => void;
  onSaved: () => void;
}) {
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
  const [vaccinationTier, setVaccinationTier] =
    useState<VaccinationTier>("unknown");
  const [vaccinationDate, setVaccinationDate] = useState("");
  const [prevention, setPrevention] = useState<
    "current" | "not-current" | "unknown"
  >("unknown");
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
      parasitePreventionCurrent:
        prevention === "unknown" ? null : prevention === "current",
    };
    const parsed = temperamentProfileInputSchema.safeParse(candidate);
    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message ??
          "Check the walking and social details, then try again.",
      );
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await saveTemperamentProfile(
        accessToken,
        dog.id,
        parsed.data,
        requestKey,
      );
      onSaved();
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setLoading(false);
    }
  }

  const footer = (
    <>
      {step < 3 ? (
        <PrimaryButton label="Continue" onPress={next} />
      ) : (
        <PrimaryButton
          label="Save walking profile"
          loading={loading}
          loadingLabel="Saving walking profile"
          onPress={() => void submit()}
        />
      )}
      {step > 1 ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setError(null);
            setStep((current) => current - 1);
          }}
          style={({ pressed }) => [
            styles.secondaryButton,
            pressed && styles.buttonPressed,
          ]}
        >
          <Text style={styles.secondaryButtonText}>Back</Text>
        </Pressable>
      ) : null}
      {step === 1 ? (
        <Pressable
          accessibilityRole="button"
          onPress={onDeferred}
          style={({ pressed }) => [
            styles.textButton,
            styles.deferButton,
            pressed && styles.buttonPressed,
          ]}
        >
          <Text style={styles.textButtonLabel}>Finish later</Text>
        </Pressable>
      ) : null}
    </>
  );

  return (
    <Screen footer={footer}>
      <FadeThrough motionKey={step}>
        <SetupProgress step={step + 4} total={7} />
        <ScreenHeading focusKey={step}>
          {step === 1
            ? `How comfortable is ${dog.name} around others?`
            : step === 2
              ? `What helps ${dog.name} feel settled?`
              : "Add health details for group walks."}
        </ScreenHeading>
        {step === 1 ? (
          <>
            <Text style={styles.body}>
              Answer from everyday experience. These details help plan
              introductions; they do not diagnose or judge your dog.
            </Text>
            <ChoiceGroup
              label="Size"
              onChange={(value) => setWeightClass(value[0] ?? null)}
              options={weightOptions}
              selected={weightClass ? [weightClass] : []}
            />
            <ScaleControl
              highLabel="Very social"
              label="Comfort around dogs"
              lowLabel="Needs distance"
              onChange={setDogSociability}
              value={dogSociability}
            />
            <ScaleControl
              highLabel="Very social"
              label="Comfort around people"
              lowLabel="Slow to warm"
              onChange={setPeopleSociability}
              value={peopleSociability}
            />
            <ScaleControl
              highLabel="High energy"
              label="Energy"
              lowLabel="Easy going"
              onChange={setEnergy}
              value={energy}
            />
            <Field
              keyboardType="number-pad"
              label="Comfortable walk duration (minutes)"
              onChangeText={setStaminaMinutes}
              value={staminaMinutes}
            />
          </>
        ) : null}
        {step === 2 ? (
          <>
            <Text style={styles.body}>
              Select everything that applies. Honest context helps other owners
              plan a calmer first meeting.
            </Text>
            <ChoiceGroup
              label="Play and walking style"
              multiple
              onChange={setPlayStyles}
              options={playOptions}
              selected={playStyles}
            />
            <ChoiceGroup
              label="Situations to plan for"
              multiple
              onChange={setTriggers}
              options={triggerOptions}
              selected={triggers}
            />
            <ChoiceGroup
              label="Support that helps"
              multiple
              onChange={setProtocols}
              options={protocolOptions}
              selected={protocols}
            />
          </>
        ) : null}
        {step === 3 ? (
          <>
            <Text style={styles.body}>
              Use the latest details you have. These records are owner-provided
              and are not yet verified by Walkies.
            </Text>
            <ChoiceGroup
              label="Vaccination record"
              onChange={(value) => setVaccinationTier(value[0] ?? "unknown")}
              options={vaccinationOptions}
              selected={[vaccinationTier]}
            />
            {vaccinationTier !== "unknown" ? (
              <Field
                autoCapitalize="none"
                label="Date recorded on vaccination certificate"
                onChangeText={setVaccinationDate}
                placeholder="YYYY-MM-DD"
                value={vaccinationDate}
              />
            ) : null}
            <ChoiceGroup
              label="Flea, tick and worm prevention"
              onChange={(value) => setPrevention(value[0] ?? "unknown")}
              options={preventionOptions}
              selected={[prevention]}
            />
          </>
        ) : null}
        {error ? <Notice kind="error" text={error} /> : null}
      </FadeThrough>
    </Screen>
  );
}

function HouseholdSummary({
  accessToken,
  ownerName,
  dogs,
  onAdd,
  onFinish,
  onOpenPacks,
  onEditOwner,
  onEditPhotos,
}: {
  accessToken: string;
  ownerName: string;
  dogs: DogSummary[];
  onAdd: () => void;
  onFinish: (dog: DogSummary) => void;
  onOpenPacks: () => void;
  onEditOwner: () => void;
  onEditPhotos: (dog: DogSummary) => void;
}) {
  const ready =
    dogs.length > 0 && dogs.every((dog) => dog.currentTemperamentRevision);
  const header = (
    <>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={styles.readyIcon}
      >
        <Check color={colors.paper} size={34} strokeWidth={2.6} />
      </View>
      <Text style={styles.eyebrow}>
        {ready ? "READY TO EXPLORE PACKS" : "DOG DETAILS SAVED"}
      </Text>
      <ScreenHeading>
        {ready ? `Nice work, ${ownerName}.` : `Good start, ${ownerName}.`}
      </ScreenHeading>
      <Text style={styles.body}>
        {ready
          ? "Your completed dog profiles can help Pack organisers plan introductions and will support future compatibility guidance. They stay private until you choose to share them."
          : "Your dog’s basic details are saved. Add their walking and social details when you are ready to help organisers plan introductions."}
      </Text>
    </>
  );
  const footer = (
    <>
      <Pressable accessibilityRole="button" onPress={onEditOwner} style={({ pressed }) => [styles.secondaryButton, pressed && styles.buttonPressed]}>
        <UserRound color={colors.forest} size={19} />
        <Text style={styles.secondaryButtonText}>Edit your profile photo</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={onAdd}
        style={({ pressed }) => [
          styles.secondaryButton,
          pressed && styles.buttonPressed,
        ]}
      >
        <Plus color={colors.forest} size={19} />
        <Text style={styles.secondaryButtonText}>Add another dog</Text>
      </Pressable>
      <PrimaryButton label="Explore local Packs" onPress={onOpenPacks} />
      <Text style={styles.disclaimer}>
        Compatibility is guidance, not a guarantee of behaviour or safety.
        Owners and organisers remain responsible for every physical
        introduction.
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => void supabase.auth.signOut()}
        style={({ pressed }) => [
          styles.textButton,
          pressed && styles.buttonPressed,
        ]}
      >
        <LogOut color={colors.forest} size={17} />
        <Text style={styles.textButtonLabel}>Sign out</Text>
      </Pressable>
    </>
  );
  return (
    <CollectionScreen
      data={dogs}
      empty={
        <Text style={styles.body}>
          Add a dog to start building their walking profile.
        </Text>
      }
      footer={footer}
      header={header}
      keyExtractor={(dog) => dog.id}
      renderItem={({ item: dog, index }) => (
        <View
          style={[
            styles.dogBand,
            index === dogs.length - 1 && styles.dogBandLast,
          ]}
        >
          <View style={styles.dogBandHeader}>
            <DogThumbnail accessToken={accessToken} dog={dog} />
            <View style={styles.flex}>
              <Text style={styles.dogName}>{dog.name}</Text>
              <Text style={styles.dogMeta}>
                {dog.breedLabels.join(" + ")} ·{" "}
                {dog.desexed ? "Desexed" : "Not desexed"}
              </Text>
            </View>
            <Text style={styles.statusText}>
              {dog.currentTemperamentRevision
                ? "PROFILE READY"
                : "DETAILS NEEDED"}
            </Text>
          </View>
          {!dog.currentTemperamentRevision ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => onFinish(dog)}
              style={({ pressed }) => [
                styles.textButton,
                pressed && styles.buttonPressed,
              ]}
            >
              <Text style={styles.textButtonLabel}>
                Add walking and social details
              </Text>
            </Pressable>
          ) : null}
          <Pressable accessibilityRole="button" onPress={() => onEditPhotos(dog)} style={({ pressed }) => [styles.textButton, pressed && styles.buttonPressed]}>
            <ImageIcon color={colors.leaf} size={17} />
            <Text style={styles.textButtonLabel}>Edit photos</Text>
          </Pressable>
        </View>
      )}
    />
  );
}

function DogThumbnail({ accessToken, dog }: { accessToken: string; dog: DogSummary }) {
  const [url, setUrl] = useState<string | null>(null);
  const cover = dog.photos[0];

  useEffect(() => {
    let active = true;
    if (!cover) {
      setUrl(null);
      return;
    }
    void getMediaReadUrl(accessToken, cover.id)
      .then((result) => { if (active) setUrl(result.url); })
      .catch(() => { if (active) setUrl(null); });
    return () => { active = false; };
  }, [accessToken, cover]);

  return url ? (
    <Image accessible accessibilityLabel={`${dog.name}'s cover photo`} cachePolicy="memory-disk" contentFit="cover" source={url} style={styles.dogThumbnail} transition={120} />
  ) : (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.dogThumbnailPlaceholder}>
      <Text style={styles.dogThumbnailInitial}>{dog.name.slice(0, 1).toUpperCase()}</Text>
    </View>
  );
}

function DogPhotoSettings({ accessToken, dog, onBack, onSaved }: {
  accessToken: string;
  dog: DogSummary;
  onBack: () => void;
  onSaved: (dog: DogSummary) => void;
}) {
  const [photos, setPhotos] = useState<LocalPhoto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manifestVersion, setManifestVersion] = useState(0);

  useEffect(() => {
    void getMediaManifest(accessToken, { type: "dog", dogId: dog.id })
      .then(async (manifest) => {
        setManifestVersion(manifest.version);
        setPhotos(await loadStagedPhotos(accessToken, manifest.assets));
      })
      .catch((caught: unknown) => setError(messageFor(caught)));
  }, [accessToken, dog.id]);

  async function save() {
    setLoading(true);
    setError(null);
    try {
      const manifest = await saveLocalPhotos(accessToken, { type: "dog", dogId: dog.id }, manifestVersion, photos);
      onSaved({ ...dog, photos: manifest.assets });
      onBack();
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <Pressable accessibilityRole="button" onPress={onBack} style={({ pressed }) => [styles.textButton, pressed && styles.buttonPressed]}><Text style={styles.textButtonLabel}>Back to your dogs</Text></Pressable>
      <ScreenHeading>{dog.name}'s photos</ScreenHeading>
      <Text style={styles.body}>The cover photo appears first. Relevant Pack members can view these photos when planning a walk with {dog.name}.</Text>
      <DogGalleryEditor photos={photos} onChange={setPhotos} onError={setError} />
      {error ? <Notice kind="error" text={error} /> : null}
      <PrimaryButton label="Save dog photos" loading={loading} loadingLabel="Saving dog photos" onPress={() => void save()} />
    </Screen>
  );
}

export function DogExperience({
  accessToken,
  ownerName,
  onReady,
  onOpenPacks,
  onEditOwner,
}: {
  accessToken: string;
  ownerName: string;
  onReady?: (dogs: DogSummary[]) => void;
  onOpenPacks: () => void;
  onEditOwner: () => void;
}) {
  const [dogs, setDogs] = useState<DogSummary[]>([]);
  const [selectedDog, setSelectedDog] = useState<DogSummary | null>(null);
  const [mode, setMode] = useState<"identity" | "photos" | "photo-settings" | "temperament" | "summary">(
    "summary",
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);

  useSystemBack(mode === "identity" && dogs.length > 0, () =>
    setMode("summary"),
  );

  useEffect(() => {
    let active = true;
    void listDogs(accessToken)
      .then((loaded) => {
        if (!active) return;
        setDogs(loaded);
        onReady?.(loaded);
        const incomplete = loaded.find(
          (dog) => !dog.currentTemperamentRevision,
        );
        if (incomplete) {
          setSelectedDog(incomplete);
          setMode("temperament");
        } else if (loaded.length === 0) setMode("identity");
      })
      .catch((caught: unknown) => {
        if (active) setError(messageFor(caught));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [accessToken, loadAttempt, onReady]);

  if (loading) return <LoadingScreen label="Loading your dogs" />;
  if (error)
    return (
      <Screen>
        <ScreenHeading>Your dogs did not load.</ScreenHeading>
        <Notice kind="error" text={error} />
        <PrimaryButton
          label="Try loading again"
          onPress={() => {
            setLoading(true);
            setLoadAttempt((attempt) => attempt + 1);
          }}
        />
      </Screen>
    );
  if (mode === "identity")
    return (
      <DogIdentityScreen
        accessToken={accessToken}
        onCreated={(dog) => {
          setDogs((current) => {
            const updated = [...current, dog];
            onReady?.(updated);
            return updated;
          });
          setSelectedDog(dog);
          setMode("photos");
        }}
      />
    );
  if (mode === "photos" && selectedDog)
    return (
      <DogPhotoScreen
        accessToken={accessToken}
        dog={selectedDog}
        onContinue={(dog) => {
          setDogs((current) => {
            const updated = current.map((candidate) => candidate.id === dog.id ? dog : candidate);
            onReady?.(updated);
            return updated;
          });
          setSelectedDog(dog);
          setMode("temperament");
        }}
      />
    );
  if (mode === "photo-settings" && selectedDog)
    return (
      <DogPhotoSettings
        accessToken={accessToken}
        dog={selectedDog}
        onBack={() => { setSelectedDog(null); setMode("summary"); }}
        onSaved={(dog) => {
          setDogs((current) => {
            const updated = current.map((candidate) => candidate.id === dog.id ? dog : candidate);
            onReady?.(updated);
            return updated;
          });
        }}
      />
    );
  if (mode === "temperament" && selectedDog)
    return (
      <TemperamentWizard
        accessToken={accessToken}
        dog={selectedDog}
        onDeferred={() => {
          setSelectedDog(null);
          setMode("summary");
        }}
        onSaved={() => {
          setDogs((current) => {
            const updated = current.map((dog) =>
              dog.id === selectedDog.id
                ? {
                    ...dog,
                    currentTemperamentRevision:
                      (dog.currentTemperamentRevision ?? 0) + 1,
                  }
                : dog,
            );
            onReady?.(updated);
            return updated;
          });
          setSelectedDog(null);
          setMode("summary");
        }}
      />
    );
  return (
    <HouseholdSummary
      accessToken={accessToken}
      dogs={dogs}
      onAdd={() => setMode("identity")}
      onFinish={(dog) => {
        setSelectedDog(dog);
        setMode("temperament");
      }}
      onOpenPacks={onOpenPacks}
      onEditOwner={onEditOwner}
      onEditPhotos={(dog) => { setSelectedDog(dog); setMode("photo-settings"); }}
      ownerName={ownerName}
    />
  );
}
