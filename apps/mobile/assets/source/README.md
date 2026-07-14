# Walkies image generation brief

Use this directory for raw generated candidates. Do not overwrite the production files in the parent `assets` directory until a candidate has been reviewed at small size and on both light and dark device chrome.

## Directory map

- `logo-candidates/`: unedited logo and symbol generations.
- `scene-candidates/`: documentary photographs for onboarding, empty states, and Pack examples.
- `illustration-candidates/`: field-guide illustrations and subtle supporting artwork.
- `approved/`: selected, cleaned source files before final Expo exports.

Use lowercase kebab-case filenames and preserve the generation number, for example `logo-path-loop-03.png` or `scene-parallel-walk-02.jpg`. Keep the original high-resolution output. Do not place API keys, generator metadata containing personal details, or licensed reference images here.

## Shared art direction

Every asset must express **The Neighbourhood Field Guide**: grounded, trustworthy, neighbourly, observant, and practical. Walkies is about compatibility before proximity. Dogs are shown as individual animals with different needs, not as mascots or social-media props.

### Palette

- Bushland Forest: `#153f35`
- Eucalyptus: `#296450`
- Terracotta: `#a5472d`, used sparingly
- Canvas: `#f4f0e6`
- Field Paper: `#fffdf7`
- Deep Ink: `#17312b`

Generated images do not need to use every color. They should harmonize with these colors and leave calm Canvas or Field Paper regions where UI copy may sit.

### Universal negative prompt

Append this to every generation unless the tool has a separate negative-prompt field:

> no text, no letters, no words, no watermark, no signature, no mockup frame, no phone mockup, no app interface, no QR code, no gradient, no neon, no purple, no glossy 3D, no glassmorphism, no drop shadow, no sticker aesthetic, no cartoon paw print, no dog bone icon, no heart icon, no speech bubble, no social media symbols, no pet-store branding, no luxury lifestyle styling, no childish mascot, no exaggerated smiling dog, no anthropomorphic dog, no costumes, no party accessories, no unsafe off-leash interaction, no taut leads, no snarling, no staged handshake, no medical or veterinary imagery, no American suburban cues, no impossible anatomy, no extra limbs, no duplicated dogs

## Logo system

Image generators are useful for exploring a mark but unreliable for final geometry. Generate the symbol without the word “Walkies.” Once a direction is selected, redraw or vector-trace it and pair it with the existing Fraunces wordmark in code. The final mark must remain recognizable at 24px and in one color.

### Prompt A: The shared path

This is the recommended direction.

> Design a timeless, minimal brand symbol for Walkies, a trustworthy Australian and New Zealand mobile service that helps dog owners find compatible local group walks. Create one compact geometric mark based on two separate walking paths gently converging into one shared path. Let one continuous line subtly suggest both a loose dog lead and a topographic trail, but do not draw a literal dog, paw, bone, collar, map pin, heart, or human figure. The meaning should be discovered rather than announced: careful introduction, compatibility, onward movement, and community with clear expectations. Use sturdy monoline geometry with optically balanced rounded joins, a calm asymmetry, generous negative space, and a silhouette that survives at 24 pixels. The mark should feel like a small symbol printed in a respected neighbourhood field guide, not a technology startup logo and not a pet shop. Flat vector appearance, no texture, no shading, no depth, no gradients. Render the mark centered on a plain transparent background, occupying 58 percent of the square canvas with generous clear space. Use Bushland Forest #153f35 only. Produce a single isolated symbol, front-facing, exact 1:1 square, 2048 by 2048 pixels.

Selection test: reduce to 24px, view in monochrome, then rotate neither the canvas nor the mark. Reject any result that reads first as a location pin, letter S, infinity symbol, or generic chain link.

### Prompt B: The field marker

> Design a compact one-color symbol for Walkies using the visual language of an old trail marker translated into precise contemporary geometry. Build the symbol from a softly squared outer boundary and one continuous interior route with two distinct starting points and one calm shared destination. The route may carry an extremely subtle suggestion of a capital W through negative space, but the mark must not depend on a readable letter. Communicate preparation, local knowledge, and compatible movement rather than speed or discovery. Use confident medium-weight strokes, compact proportions, modest 7-to-8-pixel-equivalent corner character, and no ornamental detail. It should look credible stamped on a printed walking guide, engraved on a trail tag, and displayed as a native app icon. Flat vector appearance, Bushland Forest #153f35 symbol on transparent background, no border around the canvas, no text, no gradients, no shadows, one centered mark occupying 58 percent of a 2048 by 2048 square.

Selection test: reject mountain, compass, shield, badge, map-pin, and outdoor-clothing-brand clichés.

### Prompt C: The considered introduction

> Create a minimal abstract symbol for Walkies based on two open arcs approaching a small shared clearing without touching abruptly. The arcs represent two dogs being introduced with space, patience, and compatible expectations; the clearing represents a structured walk. Use only three geometric strokes, with one intentional opening that gives the symbol forward direction. The result must feel grounded and neighbourly, not clinical, defensive, exclusive, or cute. Use visual weight comparable to a high-quality transit pictogram, rounded line terminals, strong figure-ground balance, and a distinctive silhouette at favicon scale. One-color flat vector, Bushland Forest #153f35, transparent background, centered, no typography, no enclosed shield, no paw imagery, 2048 by 2048 square.

Selection test: reject results that resemble Wi-Fi, broadcast, RSS, an eye, a target, or corporate wellness branding.

## Production app icon

Run this only after selecting a logo symbol. Where the prompt says `[SELECTED SYMBOL]`, describe the chosen geometry in one sentence or provide the cleaned symbol as an image reference.

### iOS and general icon prompt

> Create a production-ready square app icon for Walkies using this exact symbol: [SELECTED SYMBOL]. Place the one-color Field Paper #fffdf7 symbol in the optical center of a solid Bushland Forest #153f35 field. The icon must feel quiet, established, and legible beside native iOS and Android apps. Use no text, no internal rounded-square container, no border, no gradient, no texture, no lighting, and no shadow. Keep all essential symbol geometry within the central 66 percent safe area so operating-system masks cannot crop it. Make the symbol approximately 46 percent of the canvas width, adjusted optically rather than mathematically. Preserve generous negative space and crisp antialiased edges. Full-bleed opaque background, exact 1:1 square, 2048 by 2048 pixels.

Export selected result as `approved/app-icon-master.png`. A final 1024x1024 opaque copy will replace `../icon.png`.

### Android adaptive foreground prompt

> Render only the exact approved Walkies symbol, unchanged: [SELECTED SYMBOL]. Use Field Paper #fffdf7 on a transparent background. No background shape, no square, no circle, no text, no shadow, no texture. Center it within the Android adaptive icon safe zone, with the visible symbol no wider than 44 percent and no taller than 44 percent of the 2048 by 2048 transparent square. Keep generous transparent space because Android launchers apply circular, squircle, rounded-square, and teardrop masks.

Export as `approved/adaptive-foreground-master.png`. The production background color in `app.json` should become Bushland Forest `#153f35`; a final transparent 1024x1024 copy will replace `../adaptive-icon.png`.

### Splash mark prompt

> Render the exact approved Walkies symbol, unchanged, as a quiet standalone splash mark. Bushland Forest #153f35 symbol on a fully transparent background. No wordmark, no enclosing shape, no texture, no gradient, no shadow. Center the symbol and keep it to 30 percent of a 2048 by 2048 square so the launch screen feels calm and loads without apparent cropping on tall and wide devices.

Export as `approved/splash-mark-master.png`. A final transparent 1024x1024 copy will replace `../splash-icon.png`; set the splash background to Canvas `#f4f0e6`.

## Documentary scene family

These images should look like commissioned editorial documentary photography, not stock photography. Generate at 3:2 landscape, at least 3000x2000. Keep the decisive content away from the outer 12 percent so images can be cropped for different devices. Favor overcast morning or late-afternoon natural light, restrained greens, weathered paths, and authentic Australia or New Zealand details that are not postcard landmarks.

### Scene 1: Parallel introduction walk

Recommended for onboarding or the first compatibility explanation.

> Editorial documentary photograph of a careful first parallel dog walk in an ordinary inner-city Australian park after light rain. Two adult dog owners walk in the same direction on a broad eucalyptus-lined path, separated by roughly four metres, each holding a relaxed J-shaped lead. One dog is a medium black mixed-breed and the other is a tan greyhound; both dogs have neutral body language, four paws on the ground, looking generally ahead rather than staring at each other. The owners are ordinary local adults in practical layered clothing, shown from three-quarter rear angle so identity is not the focus. The image should communicate space, patience, informed handling, and the possibility of companionship without implying guaranteed friendship. Include understated local cues such as gum leaves, damp asphalt, native grasses, and modest residential fencing in the far background. Natural overcast light, honest skin and coat texture, subtle film grain, muted field-guide color grade, deep greens harmonizing with #153f35, restrained warm earth notes harmonizing with #a5472d. Compose subjects in the right two-thirds and leave the left third calm and low-detail for interface copy. Eye-level 50mm documentary lens, realistic depth of field, no dramatic bokeh, no direct posing, no looking at camera, no visible logos, no landmarks, no sunny golden-hour sentimentality, 3:2 landscape, photorealistic.

### Scene 2: A Pack with clear structure

Recommended for a Pack empty state, Pack introduction, or feature preview.

> Candid editorial photograph of a small structured community dog walk beginning at a quiet suburban reserve in Australia or New Zealand. Four adult owners and four visibly different dogs gather in a loose line with generous spacing before setting off: a greyhound, a small terrier mix, a medium curly-coated dog, and a larger calm mixed-breed. Every dog is on a correctly fitted practical lead; no dogs are nose-to-nose and no leads cross. One organiser calmly gestures down the trail while the others listen, making the scene about shared expectations rather than social performance. Show a range of adult ages and natural body types without making diversity look staged. Weather is mild and overcast, clothing is practical and unbranded, landscape is an ordinary neighbourhood green corridor with eucalyptus or pōhutukawa character rather than a famous destination. Restrained documentary color, field-paper highlights, bushland shadows, one subtle terracotta jacket or lead as a sparse accent. Compose the group through the middle distance and retain uncluttered foreground space for cropping. 35mm eye-level lens, realistic detail, modest depth of field, no heroic low angle, no posed smiles at camera, no off-leash dogs, no dog-park chaos, no matching outfits, no premium activewear campaign, 3:2 landscape, photorealistic.

### Scene 3: Honest profile observation

Recommended beside temperament-profile education, not behind form fields.

> Intimate but unsentimental editorial photograph of an adult owner quietly observing their dog during a neighbourhood walk pause. A brindle medium-sized rescue dog stands comfortably on a loose lead near the edge of a broad path, noticing a bicycle passing far in the background while maintaining manageable distance. The owner is visible from shoulder to knee, calmly holding the lead with two hands and giving the dog space; no treat lure, forced eye contact, or theatrical training pose. The frame communicates that useful observation is caring and that a trigger is context, not a moral judgement. Natural soft daylight, authentic coat and fabric texture, ordinary Australian or New Zealand streetscape with native planting, restrained colors aligned to Bushland Forest, Canvas, and Terracotta. Place the dog in the lower-left-middle area and leave calm negative space above and to the right for a short heading. 50mm documentary photography, moderate depth of field with the distant bicycle readable but not dominant, no fear dramatization, no aggression, no muzzle unless naturally necessary, no veterinary setting, no staged happiness, 3:2 landscape, photorealistic.

### Scene 4: Neighbourhood belonging

Recommended as a later success moment after joining a Pack.

> Quiet editorial photograph of two dog owners finishing a compatible local walk at the edge of a neighbourhood greenway near dusk, viewed from behind at a natural distance. Their dogs walk on loose leads with comfortable separation, one slightly ahead and one beside its owner. The owners are in relaxed conversation but the image avoids celebratory posing; belonging is conveyed through shared pace and familiar surroundings. Include subtle signs of repeated local use: worn path edge, community noticeboard out of focus, native tree canopy, modest homes beyond the reserve. Use cool soft ambient light with a restrained warm terracotta note in one scarf or lead, deep natural greens, no orange cinematic grading. Leave the upper-left quarter quiet for optional copy. 50mm naturalistic documentary photograph, subtle grain, realistic shadows, no lens flare, no sunset spectacle, no hugging, no dogs looking at camera, no off-leash behavior, 3:2 landscape, photorealistic.

## Field-guide illustration family

Use these only where photography would compete with a task. Generate at 2048x2048 with transparent background. The system should resemble contemporary editorial natural-history diagrams, not children's book art.

### Illustration 1: Walking-space diagram

> Create a spare editorial field-guide illustration explaining a parallel dog introduction without any words or labels. Overhead oblique view of two owners and two dogs walking in the same direction on separate, gently curving paths with a clear comfortable gap between them. Use simplified but anatomically credible figures, loose leads, neutral dog postures, and small path marks that imply steady movement. Draw with slightly imperfect dark Bushland Forest #153f35 ink lines and limited flat fills: Eucalyptus #296450, Canvas #f4f0e6, Field Paper #fffdf7, and one very small Terracotta #a5472d orientation accent. No shadows, no gradients, no cute faces, no decorative plants, no border, no text. Contemporary natural-history field-guide plate, calm negative space, strong readability at 160px, transparent background, square 2048 by 2048.

### Illustration 2: Compatibility is multidimensional

> Create an abstract editorial field-guide diagram showing that dog compatibility has several independent dimensions. Arrange five simple nonverbal symbols around an open shared path: body size, social comfort, energy, preferred walking or play style, and management needs. Use only geometric and natural-history-inspired marks, not UI icons and not a radar chart. Connect them with a restrained route line that remains open rather than forming a score or badge, communicating guidance rather than ranking. Bushland Forest ink, Eucalyptus selected details, Canvas and Field Paper fills, one sparse Terracotta marker. Flat printmaking character with precise shapes and very light organic line variation, no text, no numbers, no paw prints, no stars, no trophies, no hearts, no gradients, no shadows, no diagnostic or medical feeling, transparent background, 2048 square.

### Illustration 3: Empty Pack landscape

> Create a wide, quiet field-guide landscape illustration for an empty local Pack state. Show an ordinary neighbourhood trail entering from the foreground and dividing gently around native grasses before continuing toward a small open meeting place beneath eucalyptus or pōhutukawa trees. Include two simple distant trail markers but no people, dogs, signs, words, buildings, or dramatic scenery. The empty space should feel ready for useful community rather than lonely. Use flat screen-print layers in Canvas #f4f0e6, Field Paper #fffdf7, Bushland Forest #153f35, Eucalyptus #296450, and less than five percent Terracotta #a5472d. Slightly imperfect natural-history print texture confined inside shapes, crisp transparent outer background, no gradient sky, no sun disk, no mountain, no map pin, no whimsical style, 3:2 landscape at 3000 by 2000.

## Subtle texture

Use texture at extremely low opacity and never behind form controls unless contrast has been rechecked.

### Prompt: Field paper grain

> Generate a seamless, nearly imperceptible monochrome paper-fibre texture for a modern neighbourhood field guide. Fine irregular fibres and microscopic ink speckle only, evenly distributed, no stains, no creases, no torn edges, no vignette, no visible repeating motif, no botanical drawings, no noise clumps. Neutral transparent-to-deep-ink alpha texture intended to overlay Canvas #f4f0e6 at only 2 to 3 percent opacity. Flat even lighting, tileable on all edges, 2048 by 2048 square, grayscale with transparent background.

Reject any texture that is visible before deliberately looking for it at normal phone brightness.

## Review checklist

Before moving anything into `approved/`:

1. The image communicates compatibility, preparation, or local community before it communicates “dogs.”
2. Dogs display neutral, believable body language and safe lead handling.
3. The result does not resemble a pet shop, pet social network, veterinary service, luxury lifestyle club, or generic outdoor brand.
4. Logo candidates remain distinct at 24px and work in one color.
5. Photography has usable negative space but still works when the text is removed.
6. People and locations feel plausibly Australian or New Zealand without relying on stereotypes or landmarks.
7. No generated text, anatomy errors, crossed leads, unsafe interactions, or accidental brand marks remain.
8. The palette sits naturally beside Canvas `#f4f0e6` and Bushland Forest `#153f35` without heavy recoloring.
9. Any image used in-app has meaningful accessibility copy supplied separately in code; text is never baked into the image.
10. Final exports are tested under iOS and Android masks and at the actual rendered size.