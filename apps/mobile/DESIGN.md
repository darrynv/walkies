---
name: Walkies
description: A grounded native system for compatible local walks and practical dog communities.
colors:
  canvas: "#f4f0e6"
  field-paper: "#fffdf7"
  bushland-forest: "#153f35"
  eucalyptus: "#296450"
  terracotta: "#a5472d"
  deep-ink: "#17312b"
  body-ink: "#4c554f"
  muted-ink: "#6c6d67"
  field-label: "#283d36"
  input-ink: "#172720"
  quiet-ink: "#59615c"
  summary-ink: "#77736a"
  boundary: "#b9b3a6"
  summary-boundary: "#c6bfb1"
  soft-ground: "#e5dfd1"
  error-ground: "#fae8e3"
  error-boundary: "#d99b8a"
  success-ground: "#e3eee7"
  success-boundary: "#91b4a3"
  secondary-boundary: "#80958c"
typography:
  display:
    fontFamily: "Fraunces"
    fontSize: "36px"
    fontWeight: 700
    lineHeight: 1.11
    letterSpacing: "0"
  title:
    fontFamily: "Fraunces"
    fontSize: "22px"
    fontWeight: 700
  body:
    fontFamily: "Manrope"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.47
  label:
    fontFamily: "Manrope"
    fontSize: "13px"
    fontWeight: 700
    letterSpacing: "0"
  action:
    fontFamily: "Manrope"
    fontSize: "16px"
    fontWeight: 800
rounded:
  control-sm: "6px"
  control: "7px"
  brand: "8px"
spacing:
  compact: "8px"
  control-gap: "12px"
  field: "17px"
  section: "24px"
  screen: "24px"
  screen-bottom: "40px"
components:
  button-primary:
    backgroundColor: "{colors.bushland-forest}"
    textColor: "{colors.field-paper}"
    typography: "{typography.action}"
    rounded: "{rounded.control}"
    padding: "15px 16px"
    height: "54px"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.bushland-forest}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "14px 16px"
    height: "50px"
  input:
    backgroundColor: "{colors.field-paper}"
    textColor: "{colors.input-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "14px 15px"
    height: "52px"
  choice:
    backgroundColor: "{colors.field-paper}"
    textColor: "{colors.body-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "10px 14px"
    height: "44px"
  choice-selected:
    backgroundColor: "{colors.success-ground}"
    textColor: "{colors.bushland-forest}"
    typography: "{typography.label}"
    rounded: "{rounded.control}"
    padding: "10px 14px"
    height: "44px"
---

# Design System: Walkies

## 1. Overview

**Creative North Star: "The Neighbourhood Field Guide"**

Walkies should feel like a well-used local guide: observant, calm, and direct enough to support responsible decisions outdoors. Warm field-paper surfaces and bushland greens make the product neighbourly, while firm borders, compact controls, and plainspoken states keep it trustworthy. The interface is expressive in headings and restrained everywhere work is being done.

This is an adaptive native product, not a website squeezed onto a phone. Preserve the shared visual identity while using platform-appropriate navigation, gestures, text scaling, and feedback on iOS and Android. The system explicitly rejects the cute pet social network: no popularity mechanics, novelty-first dog imagery, infantilising copy, or decoration that competes with compatibility context.

**Key Characteristics:**
- Warm, high-legibility surfaces grounded by deep green ink.
- Tactile, matter-of-fact controls with compact curves and explicit selected states.
- Editorial Fraunces moments supported by workhorse Manrope UI text.
- Flat hierarchy built from borders, tonal bands, spacing, and native structure.
- Safety and privacy guidance placed beside the decision it affects.

## 2. Colors

The palette pairs bushland greens and restrained terracotta with warm neutral field surfaces; color always communicates identity, action, or state.

### Primary
- **Bushland Forest:** The deepest green anchors primary actions, the brand mark, and high-confidence text.
- **Eucalyptus:** The active green identifies selections, links, progress, and successful states without competing with the primary action.

### Secondary
- **Terracotta:** A sparse warm accent for meaningful step labels and compact orientation cues. It never becomes decorative fill.

### Neutral
- **Canvas:** The continuous screen ground that keeps long forms calm.
- **Field Paper:** The lifted-by-tone surface for inputs, active segments, and text on dark controls.
- **Deep Ink and Body Ink:** Deep Ink carries titles; Body Ink carries sustained reading and metadata.
- **Muted Ink:** Reserved for genuinely secondary captions, helpers, and disclaimers.
- **Boundary and Soft Ground:** Boundary defines controls and bands; Soft Ground groups related modes without creating a card.
- **Error Ground and Success Ground:** Semantic fills always pair with text or an icon, never color alone.

**The Sparse Terracotta Rule.** Terracotta is an orientation accent, not a second action color. If it appears across an entire screen, it has been overused.

**The Compatibility State Rule.** Green does not mean a guarantee of safety. Pair every compatibility or success color with explicit language about status and responsibility.

## 3. Typography

**Display Font:** Fraunces
**Body Font:** Manrope

**Character:** Fraunces gives dog names, screen titles, and the Walkies wordmark a grounded editorial warmth. Manrope carries every operational element with compact, highly legible geometry; it is the only face used for fields, controls, notices, and metadata.

### Hierarchy
- **Display** (700, 36px, 40px line-height): One primary screen title. Keep it concise and allow text scaling without clipping.
- **Title** (700, 22px): Dog names, Pack names, and compact content headings.
- **Body** (400, 17px, 25px line-height): Explanations and decision support; keep prose concise enough for a phone viewport.
- **Action** (800, 16px): Primary button labels and high-priority commands.
- **Label** (700, 13px, zero letter spacing): Field labels and compact control copy. Uppercase orientation labels use the existing 12px extra-bold treatment sparingly.
- **Caption** (400, 11-13px): Scale endpoints, helper copy, and legal or safety disclaimers; never go below 11px.

**The One Editorial Moment Rule.** Use Fraunces for one clear heading level at a time. Manrope owns all task UI, and display type never enters buttons or form labels.

**The Native Scaling Rule.** The coded sizes are the current baseline, not permission to block Dynamic Type or Android font scaling. New components must grow without hiding controls or truncating safety content.

## 4. Elevation

The system is flat and structured. It uses no shadows. Depth comes from field-paper controls against the canvas, one-pixel boundaries, full-width summary bands, sticky task footers, and native navigation layers. A surface must have a structural reason to separate before it receives a different tone.

**The No Decorative Shadow Rule.** Never add a shadow to make a control feel premium. Use spacing, a boundary, or the platform's structural elevation only when navigation or modality requires it.

## 5. Components

Controls are tactile and matter-of-fact: generous targets, modest curves, direct labels, and states that remain understandable without color.

### Buttons
- **Shape:** Compact, gently curved corners (7px) with a minimum 54px primary height.
- **Primary:** Bushland Forest fill, Field Paper text, an optional trailing Lucide arrow, and extra-bold Manrope. One primary action per decision point.
- **Pressed / Focus:** The current pressed state reduces opacity to 82%. Add a visible native focus treatment for keyboard and assistive navigation; loading replaces the label with an activity indicator without resizing the control.
- **Secondary / Text:** Secondary actions use a one-pixel Secondary Boundary stroke. Tertiary actions are text-and-icon rows with at least a 44px iOS target and 48dp Android target.

### Chips
- **Style:** Choice controls use Field Paper, a one-pixel Boundary stroke, 7px corners, and concise Manrope labels.
- **State:** Selected choices shift to Success Ground with an Eucalyptus boundary and heavier Bushland Forest text. Radio and checkbox semantics must match single and multiple selection behavior.

### Cards / Containers
- **Corner Style:** Repeated content is not carded by default.
- **Background:** Dog and Pack collections use open rows, horizontal rules, and full-width tonal bands.
- **Shadow Strategy:** None; see Elevation.
- **Border:** One-pixel neutral boundaries only.
- **Internal Padding:** Sections use 18-24px vertical rhythm and 24px screen gutters.

### Profile Media
- **Owner portrait:** One optional square portrait shown in a stable 176px editing frame. Explain Pack-scoped visibility beside the picker.
- **Dog gallery:** Up to five naturally framed photos in an ordered list. Position one is explicitly labelled Cover photo and can be changed with accessible move actions.
- **Placeholders:** Use quiet initials or a camera symbol on a bounded tonal surface. Never use novelty dog illustrations as missing-profile pressure.
- **Delivery:** Remote images use short-lived authorized URLs and cached native rendering. Names, profile status, and compatibility context remain visible when an image fails.

### Inputs / Fields
- **Style:** Field Paper fill, one-pixel Boundary stroke, 7px corners, 15px horizontal inset, and a 52px minimum height.
- **Focus:** Focus must strengthen the boundary or use the native focus indicator without shifting layout.
- **Error / Disabled:** Error text appears in an Error Ground notice with a full border. Disabled and loading states must expose their status semantically and preserve legible contrast.

### Navigation
- **Style:** Current flows use explicit back text with a leading arrow and sticky task footers. As top-level destinations expand, use adaptive native navigation: iOS navigation stacks and tab bars where appropriate; Android top app bars plus navigation bar or rail by width. Preserve the system Back gesture on both platforms.

### Notices
- **Style:** Notices use a full one-pixel semantic boundary, softly tinted ground, optional leading icon, and live-region semantics. They sit near the action or field group that caused them and use direct recovery language.

### Scale Controls
- **Style:** Five stable square targets form a single radio group. The selected value uses Eucalyptus fill plus Field Paper text; endpoint captions state the meaning of the scale in words.

## 6. Do's and Don'ts

### Do:
- **Do** keep primary action color exclusive to the clearest next responsible step.
- **Do** use 24px screen gutters, 17-24px section rhythm, and open bands before introducing containers.
- **Do** preserve iOS 44pt and Android 48dp minimum targets, system Back behavior, text scaling, reduced motion, and screen-reader semantics.
- **Do** pair every state color with text, shape, iconography, or accessibility state.
- **Do** place privacy, compatibility, and safety context beside the decision it changes.

### Don't:
- **Don't** make Walkies feel like a cute pet social network: no novelty-first dog content, gamified popularity, infantilising language, or attention-seeking interactions.
- **Don't** turn repeated dogs, Packs, or settings into identical card grids; use rows, bands, and native lists.
- **Don't** use terracotta as a competing call-to-action color or as broad decoration.
- **Don't** add decorative shadows, glass surfaces, gradient text, colored side-stripe borders, or oversized rounded pills.
- **Don't** rely on color alone for temperament, membership, invitation, error, or compatibility states.
- **Don't** freeze text sizes, hide native Back behavior, or ship one platform's navigation conventions unchanged on the other.