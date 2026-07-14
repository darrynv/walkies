import { useEffect, useState } from "react";
import {
  packInputSchema,
  packJoinInputSchema,
  type DogSummary,
  type PackInvitation,
  type PackSummary,
  type PackVisibility,
} from "@walkies/contracts";
import { randomUUID } from "expo-crypto";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Linking from "expo-linking";
import { ArrowLeft, ChevronDown, Plus, ScanLine, Share2, Users } from "lucide-react-native";
import { Pressable, Share, Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import {
  ApiError,
  createPack,
  createPackInvitation,
  decidePackMembership,
  joinPack,
  listPackMembers,
  listPacks,
  lookupPackInvitation,
  messageForApiError,
} from "./api";
import {
  ChoiceGroup,
  CollectionScreen,
  Field,
  LoadingScreen,
  Notice,
  PrimaryButton,
  Screen,
  ScreenHeading,
  useSystemBack,
} from "./components";
import { publicConfig } from "./config";
import { createPackInvitationUrl, parsePackInvitation } from "./pack-invitation";
import { supabase } from "./supabase";
import { colors, styles } from "./theme";
import { returnToPackListState } from "./navigation-decisions";

const visibilityOptions = [
  { value: "open", label: "Anyone can join" },
  { value: "request-to-join", label: "Organiser approves each request" },
  { value: "hidden", label: "Invite only" },
] as const;

function messageFor(error: unknown): string {
  if (error instanceof ApiError && error.status === 401) {
    void supabase.auth.signOut();
    return "Your session expired. Sign in again to continue.";
  }
  return messageForApiError(error);
}

function DogSelector({
  dogs,
  selected,
  onChange,
}: {
  dogs: DogSummary[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  return (
    <ChoiceGroup
      label="Dogs joining this Pack"
      multiple
      onChange={onChange}
      options={dogs.map((dog) => ({ value: dog.id, label: dog.name }))}
      selected={selected}
    />
  );
}

function PackCreate({
  accessToken,
  dogs,
  onCreated,
  onCancel,
}: {
  accessToken: string;
  dogs: DogSummary[];
  onCreated: (pack: PackSummary) => void;
  onCancel: () => void;
}) {
  const [key] = useState(() => randomUUID());
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [focus, setFocus] = useState("");
  const [suburbCode, setSuburb] = useState("");
  const [visibility, setVisibility] =
    useState<PackVisibility>("request-to-join");
  const [rules, setRules] = useState("");
  const [questions, setQuestions] = useState("");
  const [dogIds, setDogIds] = useState<string[]>(dogs[0] ? [dogs[0].id] : []);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  async function submit() {
    const parsed = packInputSchema.safeParse({
      name,
      description,
      focus,
      suburbCode,
      visibility,
      rules: rules
        .split("\n")
        .map((v) => v.trim())
        .filter(Boolean),
      joiningQuestions: questions
        .split("\n")
        .map((v) => v.trim())
        .filter(Boolean),
      dogIds,
    });
    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message ??
          "Check the Pack name, location, access and selected dogs, then try again.",
      );
      return;
    }
    setLoading(true);
    setError(null);
    try {
      onCreated(await createPack(accessToken, parsed.data, key));
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setLoading(false);
    }
  }
  return (
    <Screen
      footer={
        <>
          <PrimaryButton
            label="Create Pack"
            loading={loading}
            loadingLabel="Creating Pack"
            onPress={() => void submit()}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: loading }}
            disabled={loading}
            onPress={onCancel}
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed && styles.buttonPressed,
              loading && styles.buttonDisabled,
            ]}
          >
            <Text style={styles.secondaryButtonText}>Cancel</Text>
          </Pressable>
        </>
      }
    >
      <Text style={styles.step}>NEW PACK</Text>
      <ScreenHeading>Give your community a useful home.</ScreenHeading>
      <Text style={styles.body}>
        Set expectations up front. Pack pages stay focused on membership,
        announcements and walks.
      </Text>
      <Field
        label="Pack name"
        maxLength={120}
        onChangeText={setName}
        placeholder="Inner West Greyhounds"
        value={name}
      />
      <Field
        label="Description"
        maxLength={2000}
        multiline
        onChangeText={setDescription}
        placeholder="Who this Pack is for"
        value={description}
      />
      <Field
        label="Who is this Pack for?"
        maxLength={160}
        onChangeText={setFocus}
        placeholder="Greyhounds, reactive-friendly, general"
        value={focus}
      />
      <Field
        label="Suburb or locality"
        maxLength={24}
        onChangeText={setSuburb}
        placeholder="Newtown"
        value={suburbCode}
      />
      <ChoiceGroup
        label="Visibility"
        onChange={(value) => setVisibility(value[0] ?? "request-to-join")}
        options={visibilityOptions}
        selected={[visibility]}
      />
      <DogSelector dogs={dogs} onChange={setDogIds} selected={dogIds} />
      <Field
        label="Pack rules"
        maxLength={6019}
        multiline
        onChangeText={setRules}
        placeholder="Use on-lead introductions"
        value={rules}
      />
      <Field
        label="Questions for new members"
        maxLength={3009}
        multiline
        onChangeText={setQuestions}
        placeholder="What kind of walk suits your dog?"
        value={questions}
      />
      {error ? <Notice kind="error" text={error} /> : null}
    </Screen>
  );
}

function PackJoin({
  accessToken,
  pack,
  dogs,
  invitationCode,
  onJoined,
  onCancel,
}: {
  accessToken: string;
  pack: PackSummary;
  dogs: DogSummary[];
  invitationCode: string | null;
  onJoined: (pack: PackSummary) => void;
  onCancel: () => void;
}) {
  const [key] = useState(() => randomUUID());
  const [dogIds, setDogIds] = useState<string[]>(dogs[0] ? [dogs[0].id] : []);
  const [answers, setAnswers] = useState<string[]>(() =>
    pack.joiningQuestions.map(() => ""),
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  async function submit() {
    const parsed = packJoinInputSchema.safeParse({
      dogIds,
      answers,
      invitationCode,
    });
    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message ??
          "Choose at least one dog and check your answers, then try again.",
      );
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const membership = await joinPack(accessToken, pack.id, parsed.data, key);
      onJoined({
        ...pack,
        currentOwnerRole: membership.role,
        currentMembershipState: membership.state,
      });
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setLoading(false);
    }
  }
  return (
    <Screen
      footer={
        <>
          <PrimaryButton
            label={
              pack.visibility === "request-to-join"
                ? "Send request"
                : "Join Pack"
            }
            loading={loading}
            loadingLabel={
              pack.visibility === "request-to-join"
                ? "Sending request"
                : "Joining Pack"
            }
            onPress={() => void submit()}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: loading }}
            disabled={loading}
            onPress={onCancel}
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed && styles.buttonPressed,
              loading && styles.buttonDisabled,
            ]}
          >
            <Text style={styles.secondaryButtonText}>Cancel</Text>
          </Pressable>
        </>
      }
    >
      <Text style={styles.step}>JOIN PACK</Text>
      <ScreenHeading>{pack.name}</ScreenHeading>
      <Text style={styles.body}>{pack.description}</Text>
      <DogSelector dogs={dogs} onChange={setDogIds} selected={dogIds} />
      {pack.joiningQuestions.map((question, index) => (
        <Field
          key={question}
          label={question}
          maxLength={1000}
          onChangeText={(value) =>
            setAnswers((current) =>
              current.map((answer, answerIndex) =>
                answerIndex === index ? value : answer,
              ),
            )
          }
          value={answers[index] ?? ""}
        />
      ))}
      {error ? <Notice kind="error" text={error} /> : null}
    </Screen>
  );
}

function OrganiserPack({
  accessToken,
  pack,
  onBack,
}: {
  accessToken: string;
  pack: PackSummary;
  onBack: () => void;
}) {
  const [inviteKey, setInviteKey] = useState(() => randomUUID());
  const [invitation, setInvitation] = useState<PackInvitation | null>(null);
  const [members, setMembers] = useState<
    import("@walkies/contracts").PackMembershipSummary[]
  >([]);
  const [error, setError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void listPackMembers(accessToken, pack.id)
      .then((value) => {
        if (active) setMembers(value);
      })
      .catch((caught) => {
        if (active) setError(messageFor(caught));
      });
    return () => {
      active = false;
    };
  }, [accessToken, pack.id]);
  async function invite() {
    if (busyAction) return;
    setBusyAction("invite");
    setError(null);
    try {
      setInvitation(
        await createPackInvitation(
          accessToken,
          pack.id,
          {
            expiresAt: new Date(
              Date.now() + 7 * 24 * 60 * 60 * 1000,
            ).toISOString(),
            maxUses: 25,
          },
          inviteKey,
        ),
      );
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setBusyAction(null);
    }
  }
  async function shareInvitation() {
    if (!invitation || busyAction) return;
    setBusyAction("share");
    setError(null);
    try {
      const url = createPackInvitationUrl(
        invitation.code,
        publicConfig.inviteUrl,
      );
      const expiry = new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
      }).format(new Date(invitation.expiresAt));
      await Share.share({
        message: `Join ${pack.name} on Walkies. This invitation expires ${expiry}.\n\n${url}`,
        url,
        title: `Join ${pack.name} on Walkies`,
      });
    } catch {
      setError(
        "Walkies could not open sharing. Try again or let the other owner scan the QR code.",
      );
    } finally {
      setBusyAction(null);
    }
  }
  function createAnotherInvitation() {
    setInvitation(null);
    setInviteKey(randomUUID());
    setError(null);
  }
  async function decide(ownerId: string, state: "active" | "declined") {
    if (busyAction) return;
    setBusyAction(ownerId);
    setError(null);
    try {
      const updated = await decidePackMembership(
        accessToken,
        pack.id,
        ownerId,
        { state },
      );
      setMembers((current) =>
        state === "declined"
          ? current.filter((member) => member.ownerId !== ownerId)
          : current.map((member) =>
              member.ownerId === ownerId ? updated : member,
            ),
      );
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setBusyAction(null);
    }
  }
  const pendingMembers = members.filter((member) => member.state === "pending");
  const header = (
    <>
      <Pressable
        accessibilityRole="button"
        onPress={onBack}
        style={({ pressed }) => [
          styles.textButton,
          pressed && styles.buttonPressed,
        ]}
      >
        <ArrowLeft
          accessibilityElementsHidden
          color={colors.forest}
          importantForAccessibility="no-hide-descendants"
          size={18}
        />
        <Text style={styles.textButtonLabel}>All Packs</Text>
      </Pressable>
      <Text style={styles.step}>MANAGE PACK</Text>
      <ScreenHeading>{pack.name}</ScreenHeading>
      <Text style={styles.body}>{pack.description}</Text>
      <View style={styles.summaryBand}>
        <Text style={styles.summaryLabel}>MEMBERS AND REQUESTS</Text>
        <Text style={styles.summaryValue}>{members.length}</Text>
      </View>
    </>
  );
  const invitationUrl = invitation
    ? createPackInvitationUrl(invitation.code, publicConfig.inviteUrl)
    : null;
  const footer = (
    <>
      {error ? <Notice kind="error" text={error} /> : null}
      {invitation && invitationUrl ? (
        <View style={styles.invitationPanel}>
          <Text style={styles.invitationTitle}>Invite owners to {pack.name}</Text>
          <Text style={styles.invitationText}>
            They can scan this QR code or open the link you share. This
            organiser invitation joins the Pack immediately.
          </Text>
          <View
            accessibilityLabel={`QR invitation for ${pack.name}`}
            style={styles.qrFrame}
          >
            <QRCode
              backgroundColor={colors.paper}
              color={colors.ink}
              quietZone={12}
              size={220}
              value={invitationUrl}
            />
          </View>
          <Text style={styles.invitationMeta}>
            Expires {new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(invitation.expiresAt))}
            {" · "}
            {invitation.maxUses - invitation.useCount} uses remaining
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{
              busy: busyAction === "share",
              disabled: busyAction !== null,
            }}
            disabled={busyAction !== null}
            onPress={() => void shareInvitation()}
            style={({ pressed }) => [
              styles.primaryButton,
              pressed && styles.buttonPressed,
              busyAction !== null && styles.buttonDisabled,
            ]}
          >
            <Text style={styles.primaryButtonText}>
              {busyAction === "share" ? "Opening sharing" : "Share invitation"}
            </Text>
            <Share2
              accessibilityElementsHidden
              color={colors.paper}
              importantForAccessibility="no-hide-descendants"
              size={19}
            />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={busyAction !== null}
            onPress={createAnotherInvitation}
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.secondaryButtonText}>Create a new invite</Text>
          </Pressable>
        </View>
      ) : (
        <PrimaryButton
          label="Create 7-day invite"
          loading={busyAction === "invite"}
          loadingLabel="Creating invitation"
          onPress={() => void invite()}
        />
      )}
    </>
  );
  return (
    <CollectionScreen
      data={pendingMembers}
      empty={
        <Text style={styles.body}>No requests are waiting for review.</Text>
      }
      footer={footer}
      header={header}
      keyExtractor={(member) => member.ownerId}
      renderItem={({ item: member }) => (
        <View style={styles.dogBand}>
          <Text style={styles.dogName}>{member.firstName}</Text>
          {pack.joiningQuestions.map((question, index) => (
            <Text key={question} style={styles.dogMeta}>
              {question}: {member.answers[index]?.trim() || "Not answered"}
            </Text>
          ))}
          <View style={styles.row}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{
                busy: busyAction === member.ownerId,
                disabled: busyAction !== null,
              }}
              disabled={busyAction !== null}
              onPress={() => void decide(member.ownerId, "active")}
              style={({ pressed }) => [
                styles.choice,
                pressed && styles.buttonPressed,
                busyAction !== null && styles.buttonDisabled,
              ]}
            >
              <Text style={styles.choiceTextActive}>Approve</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{
                busy: busyAction === member.ownerId,
                disabled: busyAction !== null,
              }}
              disabled={busyAction !== null}
              onPress={() => void decide(member.ownerId, "declined")}
              style={({ pressed }) => [
                styles.choice,
                pressed && styles.buttonPressed,
                busyAction !== null && styles.buttonDisabled,
              ]}
            >
              <Text style={styles.choiceText}>Decline</Text>
            </Pressable>
          </View>
        </View>
      )}
    />
  );
}

function MemberPack({
  pack,
  onBack,
}: {
  pack: PackSummary;
  onBack: () => void;
}) {
  return (
    <Screen>
      <Pressable
        accessibilityRole="button"
        onPress={onBack}
        style={({ pressed }) => [
          styles.textButton,
          pressed && styles.buttonPressed,
        ]}
      >
        <ArrowLeft
          accessibilityElementsHidden
          color={colors.forest}
          importantForAccessibility="no-hide-descendants"
          size={18}
        />
        <Text style={styles.textButtonLabel}>All Packs</Text>
      </Pressable>
      <Text style={styles.step}>
        {pack.currentMembershipState === "pending"
          ? "WAITING FOR ORGANISER REVIEW"
          : "YOU’RE A MEMBER"}
      </Text>
      <ScreenHeading>{pack.name}</ScreenHeading>
      <Text style={styles.body}>{pack.description}</Text>
      <View style={styles.summaryBand}>
        <Text style={styles.summaryLabel}>MEMBERS</Text>
        <Text style={styles.summaryValue}>{pack.memberCount}</Text>
      </View>
      <Text style={styles.disclaimer}>
        {pack.currentMembershipState === "pending"
          ? "An organiser will review your dogs and answers. Return here later to see whether your request was approved."
          : "Your membership is active. Follow the Pack’s rules and agree on a careful first introduction with the other owners."}
      </Text>
    </Screen>
  );
}

function PackInvitationScanner({
  loading,
  onBack,
  onScanned,
}: {
  loading: boolean;
  onBack: () => void;
  onScanned: (value: string) => Promise<void>;
}) {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanLocked, setScanLocked] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleScan(value: string) {
    if (scanLocked || loading) return;
    setScanLocked(true);
    setError(null);
    try {
      await onScanned(value);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Walkies could not open that invitation. Try scanning again.",
      );
      setScanLocked(false);
    }
  }

  if (!permission) return <LoadingScreen label="Checking camera access" />;
  if (!permission.granted) {
    return (
      <Screen>
        <Pressable accessibilityRole="button" onPress={onBack} style={styles.textButton}>
          <ArrowLeft accessibilityElementsHidden color={colors.forest} importantForAccessibility="no-hide-descendants" size={18} />
          <Text style={styles.textButtonLabel}>All Packs</Text>
        </Pressable>
        <Text style={styles.step}>SCAN INVITATION</Text>
        <ScreenHeading>Open a Pack invitation.</ScreenHeading>
        <Text style={styles.body}>Walkies only uses the camera while this scanner is open.</Text>
        {permission.canAskAgain ? (
          <PrimaryButton label="Allow camera access" onPress={() => void requestPermission()} />
        ) : (
          <>
            <Notice kind="error" text="Camera access is turned off. Enable it in Settings, then return to scan the invitation." />
            <PrimaryButton label="Open Settings" onPress={() => void Linking.openSettings()} />
          </>
        )}
      </Screen>
    );
  }

  return (
    <Screen>
      <Pressable accessibilityRole="button" onPress={onBack} style={styles.textButton}>
        <ArrowLeft accessibilityElementsHidden color={colors.forest} importantForAccessibility="no-hide-descendants" size={18} />
        <Text style={styles.textButtonLabel}>All Packs</Text>
      </Pressable>
      <Text style={styles.step}>SCAN INVITATION</Text>
      <ScreenHeading>Point at the organiser’s QR code.</ScreenHeading>
      <Text style={styles.body}>Hold the full square inside the frame. Walkies will open the Pack when it recognises a valid invitation.</Text>
      <View style={styles.scannerFrame}>
        <CameraView
          barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          facing="back"
          onBarcodeScanned={scanLocked ? undefined : ({ data }) => void handleScan(data)}
          style={styles.scannerCamera}
        />
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={styles.scannerGuide} />
      </View>
      {loading ? <Notice kind="success" text="Invitation recognised. Opening the Pack…" /> : null}
      {error ? <Notice kind="error" text={error} /> : null}
      {error ? (
        <Pressable accessibilityRole="button" onPress={() => { setError(null); setScanLocked(false); }} style={styles.secondaryButton}>
          <Text style={styles.secondaryButtonText}>Scan again</Text>
        </Pressable>
      ) : null}
    </Screen>
  );
}

export function PackWorkspace({
  accessToken,
  dogs,
  initialInvitation,
  onBackToDogs,
  onInvitationJoined,
}: {
  accessToken: string;
  dogs: DogSummary[];
  initialInvitation?: string | null;
  onBackToDogs: () => void;
  onInvitationJoined?: () => void;
}) {
  const [packs, setPacks] = useState<PackSummary[]>([]);
  const [mode, setMode] = useState<
    "list" | "create" | "join" | "organise" | "member" | "scan"
  >("list");
  const [selected, setSelected] = useState<PackSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [inviteCode, setInviteCode] = useState("");
  const [showInviteFallback, setShowInviteFallback] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [openingInvite, setOpeningInvite] = useState(false);
  const [openedInitialInvitation, setOpenedInitialInvitation] = useState<string | null>(null);
  function returnToList() {
    const next = returnToPackListState();
    setError(next.error);
    setSelected(next.selected);
    setMode(next.mode);
  }
  async function refreshList() {
    setLoading(true);
    setLoadError(null);
    try {
      setPacks(await listPacks(accessToken));
      setSelected(null);
      setMode("list");
    } catch (caught) {
      setSelected(null);
      setMode("list");
      setLoadError(messageFor(caught));
    } finally {
      setLoading(false);
    }
  }
  useSystemBack(mode !== "list", () => {
    setError(null);
    setSelected(null);
    setMode("list");
  });
  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    void listPacks(accessToken)
      .then((value) => {
        if (active) setPacks(value);
      })
      .catch((caught) => {
        if (active) setLoadError(messageFor(caught));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [accessToken, loadAttempt]);
  useEffect(() => {
    if (!initialInvitation || openedInitialInvitation === initialInvitation) return;
    setOpenedInitialInvitation(initialInvitation);
    void openInvite(initialInvitation).catch(() => undefined);
  }, [initialInvitation, openedInitialInvitation]);
  if (loading) return <LoadingScreen label="Loading local Packs" />;
  if (loadError)
    return (
      <Screen>
        <ScreenHeading>Local Packs did not load.</ScreenHeading>
        <Notice kind="error" text={loadError} />
        <PrimaryButton
          label="Try loading again"
          onPress={() => setLoadAttempt((attempt) => attempt + 1)}
        />
      </Screen>
    );
  if (mode === "create")
    return (
      <PackCreate
        accessToken={accessToken}
        dogs={dogs}
        onCancel={returnToList}
        onCreated={() => void refreshList()}
      />
    );
  if (mode === "join" && selected)
    return (
      <PackJoin
        accessToken={accessToken}
        dogs={dogs}
        invitationCode={inviteCode.trim() || null}
        onCancel={returnToList}
        onJoined={() => { onInvitationJoined?.(); void refreshList(); }}
        pack={selected}
      />
    );
  if (mode === "organise" && selected)
    return (
      <OrganiserPack
        accessToken={accessToken}
        onBack={returnToList}
        pack={selected}
      />
    );
  if (mode === "member" && selected)
    return <MemberPack onBack={returnToList} pack={selected} />;
  async function openInvite(value = inviteCode) {
    if (openingInvite) return;
    setOpeningInvite(true);
    setError(null);
    try {
      const code = parsePackInvitation(value, publicConfig.inviteUrl);
      const pack = await lookupPackInvitation(accessToken, code);
      setInviteCode(code);
      setSelected(pack);
      setMode("join");
    } catch (caught) {
      const invitationError = caught instanceof Error && caught.name === "InvalidPackInvitationError"
        ? "That QR code or link is not a valid Walkies Pack invitation."
        : messageFor(caught);
      setError(invitationError);
      throw new Error(invitationError);
    } finally {
      setOpeningInvite(false);
    }
  }
  if (mode === "scan")
    return (
      <PackInvitationScanner
        loading={openingInvite}
        onBack={returnToList}
        onScanned={openInvite}
      />
    );
  const header = (
    <>
      <Pressable
        accessibilityRole="button"
        onPress={onBackToDogs}
        style={({ pressed }) => [
          styles.textButton,
          pressed && styles.buttonPressed,
        ]}
      >
        <ArrowLeft
          accessibilityElementsHidden
          color={colors.forest}
          importantForAccessibility="no-hide-descendants"
          size={18}
        />
        <Text style={styles.textButtonLabel}>Your dogs</Text>
      </Pressable>
      <View style={styles.packHeader}>
        <View style={styles.flex}>
          <Text style={styles.eyebrow}>LOCAL PACKS</Text>
          <ScreenHeading>Communities with clear expectations.</ScreenHeading>
        </View>
        <Pressable
          accessibilityLabel="Create Pack"
          accessibilityRole="button"
          onPress={() => setMode("create")}
          style={({ pressed }) => [
            styles.iconButton,
            pressed && styles.buttonPressed,
          ]}
        >
          <Plus
            accessibilityElementsHidden
            color={colors.paper}
            importantForAccessibility="no-hide-descendants"
            size={22}
          />
        </Pressable>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => setMode("scan")}
        style={({ pressed }) => [styles.scanButton, pressed && styles.buttonPressed]}
      >
        <ScanLine accessibilityElementsHidden color={colors.paper} importantForAccessibility="no-hide-descendants" size={20} />
        <Text style={styles.primaryButtonText}>Scan Pack invitation</Text>
      </Pressable>
      {error ? <Notice kind="error" text={error} /> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: showInviteFallback }}
        onPress={() => setShowInviteFallback((shown) => !shown)}
        style={({ pressed }) => [styles.moreWaysButton, pressed && styles.buttonPressed]}
      >
        <Text style={styles.textButtonLabel}>More ways to join</Text>
        <ChevronDown accessibilityElementsHidden color={colors.leaf} importantForAccessibility="no-hide-descendants" rotation={showInviteFallback ? 180 : 0} size={18} />
      </Pressable>
      {showInviteFallback ? (
        <View style={styles.inviteFallback}>
          <Field
            autoCapitalize="none"
            autoCorrect={false}
            label="Paste invitation link or code"
            maxLength={500}
            onChangeText={(value) => { setInviteCode(value); setError(null); }}
            placeholder="Paste the invitation here"
            value={inviteCode}
          />
          <PrimaryButton
            label="Open invitation"
            loading={openingInvite}
            loadingLabel="Opening invitation"
            onPress={() => void openInvite().catch(() => undefined)}
          />
        </View>
      ) : null}
    </>
  );
  const empty = (
    <View style={styles.emptyState}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={styles.emptyIcon}
      >
        <Users color={colors.forest} size={26} />
      </View>
      <Text style={styles.emptyTitle}>No local Packs are open to you yet.</Text>
      <Text style={styles.emptyText}>
        A Pack is a local group with shared walking expectations, clear rules
        and planned introductions. You can create one or join with an
        organiser’s invitation.
      </Text>
      <PrimaryButton
        label="Create a local Pack"
        onPress={() => setMode("create")}
      />
    </View>
  );
  return (
    <CollectionScreen
      data={packs}
      empty={empty}
      header={header}
      keyExtractor={(pack) => pack.id}
      renderItem={({ item: pack }) => (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setSelected(pack);
            setMode(
              pack.currentOwnerRole === "organiser" ||
                pack.currentOwnerRole === "co-organiser"
                ? "organise"
                : pack.currentMembershipState === "active" ||
                    pack.currentMembershipState === "pending"
                  ? "member"
                  : "join",
            );
          }}
          style={({ pressed }) => [
            styles.packRow,
            pressed && styles.rowPressed,
          ]}
        >
          <View style={styles.flex}>
            <Text style={styles.dogName}>{pack.name}</Text>
            <Text style={styles.dogMeta}>
              {pack.focus} · {pack.suburbCode}
            </Text>
            <Text numberOfLines={2} style={styles.packDescription}>
              {pack.description}
            </Text>
          </View>
          <View style={styles.packCount}>
            <Users
              accessibilityElementsHidden
              color={colors.leaf}
              importantForAccessibility="no-hide-descendants"
              size={17}
            />
            <Text style={styles.statusText}>{pack.memberCount}</Text>
          </View>
        </Pressable>
      )}
    />
  );
}
