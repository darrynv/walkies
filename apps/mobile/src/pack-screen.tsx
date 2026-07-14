import { useEffect, useState } from "react";
import {
  packInputSchema,
  packJoinInputSchema,
  type DogSummary,
  type PackSummary,
  type PackVisibility,
} from "@walkies/contracts";
import { randomUUID } from "expo-crypto";
import { ArrowLeft, Plus, Users } from "lucide-react-native";
import { Pressable, Text, View } from "react-native";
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
  const [inviteKey] = useState(() => randomUUID());
  const [members, setMembers] = useState<
    import("@walkies/contracts").PackMembershipSummary[]
  >([]);
  const [message, setMessage] = useState<string | null>(null);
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
    setMessage(null);
    try {
      const invitation = await createPackInvitation(
        accessToken,
        pack.id,
        {
          expiresAt: new Date(
            Date.now() + 7 * 24 * 60 * 60 * 1000,
          ).toISOString(),
          maxUses: 25,
        },
        inviteKey,
      );
      setMessage(
        `Invite code: ${invitation.code}. Expires ${new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(invitation.expiresAt))}.`,
      );
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setBusyAction(null);
    }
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
  const footer = (
    <>
      {message ? <Notice kind="success" text={message} /> : null}
      {error ? <Notice kind="error" text={error} /> : null}
      <PrimaryButton
        label="Create 7-day invite"
        loading={busyAction === "invite"}
        loadingLabel="Creating invitation"
        onPress={() => void invite()}
      />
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

export function PackWorkspace({
  accessToken,
  dogs,
  onBackToDogs,
}: {
  accessToken: string;
  dogs: DogSummary[];
  onBackToDogs: () => void;
}) {
  const [packs, setPacks] = useState<PackSummary[]>([]);
  const [mode, setMode] = useState<
    "list" | "create" | "join" | "organise" | "member"
  >("list");
  const [selected, setSelected] = useState<PackSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [inviteCode, setInviteCode] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [openingInvite, setOpeningInvite] = useState(false);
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
        onJoined={() => void refreshList()}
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
  async function openInvite() {
    const code = inviteCode.trim();
    if (!code) {
      setError("Enter an invitation code first.");
      return;
    }
    if (openingInvite) return;
    setOpeningInvite(true);
    setError(null);
    try {
      const pack = await lookupPackInvitation(accessToken, code);
      setSelected(pack);
      setMode("join");
    } catch (caught) {
      setError(messageFor(caught));
    } finally {
      setOpeningInvite(false);
    }
  }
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
      <Field
        autoCapitalize="none"
        label="Join with an invitation code"
        maxLength={36}
        onChangeText={(value) => {
          setInviteCode(value);
          setError(null);
        }}
        placeholder="Enter the code an organiser shared"
        value={inviteCode}
      />
      {error ? <Notice kind="error" text={error} /> : null}
      <PrimaryButton
        label="Open invitation"
        loading={openingInvite}
        loadingLabel="Opening invitation"
        onPress={() => void openInvite()}
      />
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
