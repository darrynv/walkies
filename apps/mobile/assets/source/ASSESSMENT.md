# Generated asset assessment

Assessment date: 2026-07-14

## Sequence verification

The copied files were in prompt order. Finder's unnumbered file is item 1, followed by `(1)` through `(12)`:

| Original sequence | Prompt | New location | Disposition |
| --- | --- | --- | --- |
| Unnumbered | Logo Prompt A: The shared path | `logo-candidates/rejected/prompt-a-literal-dog-baked-checkerboard.jpg` | Reject |
| `(1)` | Logo Prompt B: The field marker | `logo-candidates/rejected/prompt-b-generic-w-baked-checkerboard.jpg` | Reject |
| `(2)` | Logo Prompt C: The considered introduction | `logo-candidates/logo-considered-introduction-route-mark-01.jpg` | Candidate |
| `(3)` | iOS and general icon | `logo-candidates/app-icon-route-mark-01.jpg` | Strong candidate |
| `(4)` | Android adaptive foreground | `logo-candidates/rejected/adaptive-foreground-baked-checkerboard.jpg` | Reject export |
| `(5)` | Splash mark | `logo-candidates/rejected/splash-mark-baked-checkerboard.jpg` | Reject export |
| `(6)` | Scene 1: Parallel introduction walk | `scene-candidates/scene-parallel-walk-01.jpg` | Candidate |
| `(7)` | Scene 2: A Pack with clear structure | `scene-candidates/scene-structured-pack-01.jpg` | Candidate with safety concerns |
| `(8)` | Scene 3: Honest profile observation | `scene-candidates/scene-honest-profile-observation-01.jpg` | Strong scene candidate |
| `(9)` | Scene 4: Neighbourhood belonging | `scene-candidates/scene-neighbourhood-belonging-01.jpg` | Candidate with cleanup |
| `(10)` | Illustration 1: Walking-space diagram | `illustration-candidates/rejected/illustration-walking-space-baked-checkerboard.jpg` | Reject export |
| `(11)` | Illustration 2: Compatibility is multidimensional | `illustration-candidates/rejected/illustration-compatibility-text-and-checkerboard.jpg` | Reject |
| `(12)` | Illustration 3: Empty Pack landscape | `illustration-candidates/illustration-empty-pack-landscape-01.jpg` | Strong illustration candidate |

The final Field Paper Grain prompt was not represented in the copied files.

## Technical finding

All 13 source files are JPEGs. JPEG cannot store transparency, so every visible checkerboard is baked into the pixels rather than indicating a transparent background. Those files must not be copied directly into Expo production slots. A clean symbol should be redrawn as vector geometry or exported from the generator as a real transparent PNG.

The generated files are also lower resolution than requested: identity and square illustration files are 1024x1024; landscape files are 1264x848. They are adequate for review and moderate in-app rendering, but not approved masters.

## Logo assessment

### Route mark

`logo-considered-introduction-route-mark-01.jpg` is the best identity direction from this batch. It is compact, memorable, and survives reduction better than the literal dog and boxed W. The circle-and-arrows construction communicates movement and convergence, although it currently reads closer to circular routing or synchronization than to a considered dog introduction. It should be treated as a geometry reference, not a final logo.

Before approval:

1. Redraw it as clean vector paths.
2. Reduce the circular-arrow reading by softening or shortening one arrowhead.
3. Check that the interior opening remains clear at 24px.
4. Produce one Bushland Forest mark and one Field Paper reversed mark from identical geometry.
5. Review it beside transport, recycling, sync, and accessibility symbols to avoid accidental similarity.

### App icon

`app-icon-route-mark-01.jpg` is the strongest immediately usable composition. It has an opaque Bushland Forest field, clear Field Paper contrast, and generous safe area. It should only become the production icon after the underlying route mark is explicitly approved and redrawn. Do not derive the adaptive or splash assets by removing this JPEG background; export those from the clean vector source.

### Rejected logo outputs

- Prompt A ignored the abstraction requirement and produced a literal dog outline. It also contains a baked checkerboard.
- Prompt B is a generic boxed W and does not communicate compatibility, walking, or considered introductions. It also contains a baked checkerboard.
- The adaptive and splash outputs visually use the selected route mark, but both contain baked checkerboards and are invalid exports.

## Photography assessment

### Parallel walk

`scene-parallel-walk-01.jpg` has excellent Australian locality, restrained color, useful left-side negative space, and credible documentary styling. The dogs and owners are much closer than the requested four-metre separation, so it communicates an established shared walk more readily than a first parallel introduction. Keep it as a general compatible-walk candidate, not as instructional evidence of safe introduction distance.

### Structured Pack

`scene-structured-pack-01.jpg` establishes an organiser and four distinct dogs clearly. The composition is more posed than documentary, several dogs are oriented toward each other at close range, and the centre dogs create a potentially ambiguous introduction. Do not use it to demonstrate safe Pack setup. It may be usable as a general Pack preview after a closer anatomy and lead-path inspection, but regeneration with greater spacing is preferable.

### Honest profile observation

`scene-honest-profile-observation-01.jpg` is the strongest photograph. It clearly shows an owner observing a dog's response to a distant cyclist, leaves useful negative space, and avoids dramatizing the dog. Before use, inspect the collar hardware and lead attachment at full resolution, then crop so the cyclist remains legible but secondary. This is the best candidate for temperament education.

### Neighbourhood belonging

`scene-neighbourhood-belonging-01.jpg` has believable local atmosphere, comfortable dog separation, and a strong end-of-walk mood. The backpack contains an accidental circular brand-like patch, and the dark exposure may lose detail behind UI overlays. Remove the patch, lift midtones slightly, and verify lead geometry before use.

## Illustration assessment

### Walking-space diagram

The concept is clear and readable, but the checkerboard is baked into the JPEG. It also depicts two isolated path strips rather than two walkers sharing a spatial relationship, weakening its instructional value. Regenerate or redraw on real transparency with both paths visible in one coherent overhead field.

### Compatibility dimensions

This output directly violated the no-text requirement and baked both labels and checkerboard pixels into the image. Text must remain native UI for localization, scaling, and accessibility. The symbol concepts may be used as loose references, but the image itself should not be cleaned or shipped.

### Empty Pack landscape

`illustration-empty-pack-landscape-01.jpg` is the strongest illustration. Its visual language fits the field-guide system, the path creates a useful invitation, and the open upper centre supports flexible composition. The checkerboard is still baked into the JPEG, so it needs a clean background treatment before use. Because the artwork already uses Field Paper paths, the simplest production treatment may be to replace all checkerboard pixels with Canvas `#f4f0e6` and export an opaque WebP or PNG rather than attempting transparency.

## Approval status

Nothing has been moved into `approved/` and no production Expo asset has been replaced.

Recommended next decisions:

1. Approve, reject, or revise the route-mark identity direction.
2. Clean the Empty Pack landscape onto an opaque Canvas background for an in-app empty state.
3. Retain Honest Profile Observation as the leading photography candidate and regenerate the other scenes with stricter spatial instructions.
4. Generate the missing Field Paper Grain only if a real screen test shows the flat Canvas needs it; it should not be added by default.