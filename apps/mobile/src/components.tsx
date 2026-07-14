import { createContext, useContext, useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { AccessibilityInfo, ActivityIndicator, Animated, BackHandler, Easing, findNodeHandle, FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View, type ListRenderItem } from "react-native";
import { ArrowRight, Mail } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, styles } from "./theme";

const ReducedMotionContext = createContext(true);

export function MotionProvider({ children }: { children: ReactNode }) {
  const [reducedMotion, setReducedMotion] = useState(true);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (active) setReducedMotion(enabled);
    });
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReducedMotion);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return <ReducedMotionContext.Provider value={reducedMotion}>{children}</ReducedMotionContext.Provider>;
}

export function FadeThrough({ children, motionKey, onMount = false }: { children: ReactNode; motionKey: string | number; onMount?: boolean }) {
  const reducedMotion = useContext(ReducedMotionContext);
  const opacity = useRef(new Animated.Value(1)).current;
  const previousKey = useRef(motionKey);
  const firstEffect = useRef(true);
  const translateY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const keyChanged = previousKey.current !== motionKey;
    previousKey.current = motionKey;
    const shouldAnimate = keyChanged || (firstEffect.current && onMount);
    firstEffect.current = false;
    opacity.stopAnimation();
    translateY.stopAnimation();
    if (reducedMotion || !shouldAnimate) {
      opacity.setValue(1);
      translateY.setValue(0);
      return;
    }
    opacity.setValue(0.68);
    translateY.setValue(4);
    Animated.parallel([
      Animated.timing(opacity, { duration: 180, easing: Easing.out(Easing.quad), toValue: 1, useNativeDriver: true }),
      Animated.timing(translateY, { duration: 180, easing: Easing.out(Easing.quad), toValue: 0, useNativeDriver: true }),
    ]).start();
  }, [motionKey, onMount, opacity, reducedMotion, translateY]);

  return <Animated.View style={{ opacity, transform: [{ translateY }] }}>{children}</Animated.View>;
}

export function useSystemBack(enabled: boolean, onBack: () => void) {
  useEffect(() => {
    if (!enabled) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      onBack();
      return true;
    });
    return () => subscription.remove();
  }, [enabled, onBack]);
}

export function Screen({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  const { width } = useWindowDimensions();
  const contentWidth = width >= 1200 ? 840 : width >= 720 ? 680 : undefined;

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.flex}>
        <ScrollView
          contentContainerStyle={styles.screen}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator
          style={styles.flex}
        >
          <View style={[styles.screenContent, contentWidth ? { width: contentWidth } : null, footer ? styles.screenWithFooter : null]}>{children}</View>
        </ScrollView>
        {footer ? <View style={styles.stickyFooter}><View style={[styles.footerContent, contentWidth ? { width: contentWidth } : null]}>{footer}</View></View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function CollectionScreen<T>({
  data,
  empty,
  footer,
  header,
  keyExtractor,
  renderItem,
}: {
  data: readonly T[];
  empty: ReactNode;
  footer?: ReactNode;
  header: ReactNode;
  keyExtractor: (item: T) => string;
  renderItem: ListRenderItem<T>;
}) {
  const { width } = useWindowDimensions();
  const contentWidth = width >= 1200 ? 840 : width >= 720 ? 680 : undefined;
  const contentStyle = [styles.collectionContent, contentWidth ? { width: contentWidth } : null];

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.flex}>
        <FlatList
          contentContainerStyle={styles.collectionList}
          data={data}
          initialNumToRender={8}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          keyExtractor={keyExtractor}
          ListEmptyComponent={<View style={contentStyle}>{empty}</View>}
          ListFooterComponent={footer ? <View style={[contentStyle, styles.collectionFooter]}>{footer}</View> : undefined}
          ListHeaderComponent={<View style={[contentStyle, styles.collectionHeader]}>{header}</View>}
          maxToRenderPerBatch={8}
          removeClippedSubviews={Platform.OS === "android"}
          renderItem={(info) => <View style={contentStyle}>{renderItem(info)}</View>}
          showsVerticalScrollIndicator
          updateCellsBatchingPeriod={50}
          windowSize={7}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Field(props: ComponentProps<typeof TextInput> & { label: string }) {
  const { label, multiline, onBlur, onFocus, style, ...inputProps } = props;
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        {...inputProps}
        accessibilityLabel={label}
        multiline={multiline}
        onBlur={(event) => { setFocused(false); onBlur?.(event); }}
        onFocus={(event) => { setFocused(true); onFocus?.(event); }}
        placeholderTextColor={colors.summaryInk}
        style={[styles.input, multiline && styles.inputMultiline, focused && styles.inputFocused, style]}
      />
    </View>
  );
}

export function ScreenHeading({ children, focusKey }: { children: ReactNode; focusKey?: string | number }) {
  const headingRef = useRef<Text>(null);

  useEffect(() => {
    const timeout = setTimeout(() => {
      const node = findNodeHandle(headingRef.current);
      if (node) AccessibilityInfo.setAccessibilityFocus(node);
    }, 100);
    return () => clearTimeout(timeout);
  }, [focusKey]);

  return <Text accessibilityRole="header" ref={headingRef} style={styles.title}>{children}</Text>;
}

export function SetupProgress({ step, total = 5 }: { step: number; total?: number }) {
  const progress = `${Math.round((step / total) * 100)}%` as `${number}%`;
  return (
    <View accessibilityLabel={`Setup step ${step} of ${total}`} accessibilityRole="progressbar" accessibilityValue={{ max: total, min: 1, now: step }} style={styles.progressBlock}>
      <Text style={styles.progressLabel}>SETUP {step} OF {total}</Text>
      <View importantForAccessibility="no-hide-descendants" style={styles.progressTrack}><View style={[styles.progressFill, { width: progress }]} /></View>
    </View>
  );
}

export function PrimaryButton({ label, loading, loadingLabel = "Saving changes", onPress }: { label: string; loading?: boolean; loadingLabel?: string; onPress: () => void }) {
  return (
    <Pressable accessibilityLabel={label} accessibilityRole="button" accessibilityState={{ busy: loading, disabled: loading }} disabled={loading} onPress={onPress} style={({ pressed }) => [styles.primaryButton, pressed && styles.buttonPressed, loading && styles.buttonDisabled]}>
      {loading ? <><ActivityIndicator color={colors.paper} /><Text style={styles.primaryButtonText}>{loadingLabel}</Text></> : <><Text style={styles.primaryButtonText}>{label}</Text><ArrowRight accessibilityElementsHidden color={colors.paper} importantForAccessibility="no-hide-descendants" size={19} strokeWidth={2.4} /></>}
    </Pressable>
  );
}

export function Notice({ kind, text }: { kind: "error" | "success"; text: string }) {
  useEffect(() => {
    if (Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(text);
  }, [text]);

  return <FadeThrough motionKey={`${kind}:${text}`} onMount><View accessibilityLiveRegion={kind === "error" ? "assertive" : "polite"} accessibilityRole={kind === "error" ? "alert" : undefined} style={[styles.notice, kind === "error" ? styles.errorNotice : styles.successNotice]}>{kind === "success" ? <Mail accessibilityElementsHidden color={colors.leaf} importantForAccessibility="no-hide-descendants" size={18} /> : null}<Text style={styles.noticeText}>{text}</Text></View></FadeThrough>;
}

export function LoadingScreen({ label = "Loading your Walkies account" }: { label?: string }) {
  return <SafeAreaView accessibilityLabel={label} accessibilityRole="progressbar" accessibilityState={{ busy: true }} style={styles.loadingScreen}><ActivityIndicator color={colors.leaf} size="large" /><Text style={styles.helper}>{label}</Text></SafeAreaView>;
}

export interface ChoiceOption<T extends string> {
  value: T;
  label: string;
}

export function ChoiceGroup<T extends string>({
  label,
  options,
  selected,
  onChange,
  multiple = false,
}: {
  label: string;
  options: readonly ChoiceOption<T>[];
  selected: readonly T[];
  onChange: (value: T[]) => void;
  multiple?: boolean;
}) {
  function toggle(value: T) {
    if (!multiple) {
      onChange([value]);
      return;
    }
    onChange(selected.includes(value) ? selected.filter((item) => item !== value) : [...selected, value]);
  }

  return (
    <View style={styles.choiceSection}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.choiceWrap}>
        {options.map((option) => {
          const active = selected.includes(option.value);
          return (
            <Pressable
              accessibilityRole={multiple ? "checkbox" : "radio"}
              accessibilityState={multiple ? { checked: active } : { selected: active }}
              key={option.value}
              onPress={() => toggle(option.value)}
              style={({ pressed }) => [styles.choice, active && styles.choiceActive, pressed && styles.buttonPressed]}
            >
              <Text style={[styles.choiceText, active && styles.choiceTextActive]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function ScaleControl({
  label,
  value,
  lowLabel,
  highLabel,
  onChange,
}: {
  label: string;
  value: number;
  lowLabel: string;
  highLabel: string;
  onChange: (value: number) => void;
}) {
  const { fontScale } = useWindowDimensions();
  const useLargeTextLayout = fontScale >= 1.5;

  return (
    <View style={styles.scaleSection}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.scaleRow, useLargeTextLayout && styles.scaleRowLargeText]}>
        {[1, 2, 3, 4, 5].map((option) => (
          <Pressable
            accessibilityLabel={`${label}: ${option} of 5`}
            accessibilityRole="radio"
            accessibilityState={{ selected: value === option }}
            key={option}
            onPress={() => onChange(option)}
            style={({ pressed }) => [styles.scaleButton, useLargeTextLayout && styles.scaleButtonLargeText, value === option && styles.scaleButtonActive, pressed && styles.buttonPressed]}
          >
            <Text style={[styles.scaleText, value === option && styles.scaleTextActive]}>{option}</Text>
          </Pressable>
        ))}
      </View>
      <View style={[styles.scaleLabels, useLargeTextLayout && styles.scaleLabelsLargeText]}><Text style={styles.scaleCaption}>{lowLabel}</Text><Text style={styles.scaleCaption}>{highLabel}</Text></View>
    </View>
  );
}