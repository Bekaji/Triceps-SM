# Triceps brand

## The company and the product
- **Triceps** is the company. **Triceps Social** is its AI social media manager, the first product.
- Triceps Social uses the Triceps company mark.

## The logo: "Three Arcs"
<img src="assets/triceps-logo.svg" width="260" alt="Triceps logo">

**Meaning:** three distinct concepts, raised by one driver: **technology**. The three arcs are separate, but they all rise from the same base, the line technology sets for them. The meaning belongs to Triceps the company, so it holds for every future product.

**In Triceps Social**, the three arc colours also mark the app's three heads, Analyse, Create and Publish. That is a use of the colours inside the product, not the meaning of the logo.

### Files (`packages/brand/assets`)
| File | Use |
|---|---|
| `triceps-logo.svg` / `triceps-logo-on-dark.svg` | Full logo (mark + name) on light / dark backgrounds |
| `triceps-mark.svg` / `triceps-mark-on-dark.svg` | Mark alone, in colour |
| `triceps-mark-mono-ink.svg` / `triceps-mark-mono-white.svg` | One-colour mark for print, stamps, watermarks and photos |
| `app-icon.svg`, `png/icon-1024.png` | App store icon (iOS and Android stores) |
| `android-foreground.svg`, `png/adaptive-icon-foreground.png` | Android adaptive icon (background `#0B0D1A`) |
| `favicon.svg`, `png/favicon-32.png`, `png/favicon-16.png` | Browser tab; a bolder small-size version, so all three arcs stay visible at 16 px |
| `png/apple-touch-icon-180.png`, `png/splash-icon.png` | iPhone home screen bookmark, app splash screen |

The name "Triceps" in the logo files is converted to outlines, so the files look the same without the font installed.

### Usage rules
- **Clear space:** keep space around the logo at least the height of the inner (ember) arc.
- **Minimum size:** the full logo 96 px wide on screen (25 mm in print). Below 24 px use `favicon.svg`.
- **Backgrounds:** use the `on-dark` files on dark backgrounds; on photos, use a mono version.
- **Don't:** change the arc order or colours, rotate or stretch it, add shadows or outlines, or put the colour mark on a busy background.

## Colours
| Name | Hex | Use |
|---|---|---|
| Indigo | `#5B4CFF` (on dark `#8A7CFF`) | Outer arc · Analyse in the app |
| Teal | `#00C2A8` (text on light `#00806F`) | Middle arc · Create in the app |
| Ember | `#FF6B3D` (text on light `#B8431C`) | Inner arc · Publish in the app |
| Midnight | `#0B0D1A` | Dark background, text |
| Paper | `#F6F5F2` | Light background |
| Muted | `#585D73` | Secondary text |

The bright teal and ember are for shapes and fills; use the darker text versions for words on light backgrounds so they stay readable.

## Type
Space Grotesk (bold) for the name and headings, Inter for body text, JetBrains Mono for code.

## Tagline (Triceps Social)
*Three heads. One voice.*

Source of truth for colours in code: `packages/brand/src/index.ts`.
