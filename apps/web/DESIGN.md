# DESIGN — AI Project OS (Web)

**Mode:** Operate. Precision, scanability, and trust over expression. Brand lives in small, exact details.

## Visual world
A **field office dossier** crossed with a calm control room. Warm paper canvas, an ink side rail, hairline rules, mono metadata, and a single safety-orange signal. No AI-purple gradients, no glass, no floating 3xl cards.

## Tokens
CSS variables in `app/globals.css`; exposed through Tailwind.

| Token | Value | Use |
|---|---|---|
| `--paper` | `#F4F1EA` | app canvas |
| `--paper-2` | `#EBE6DA` | sunken / hover |
| `--surface` | `#FBF9F4` | panels, cards |
| `--ink` | `#15171A` | sidebar, primary text |
| `--ink-soft` | `#2B2F34` | secondary ink |
| `--muted` | `#63666B` | secondary text |
| `--line` | `#D9D2C3` | hairlines |
| `--signal` | `#E2582E` | accent / active indicator |
| `--signal-strong` | `#C94B25` | primary action surface (AA with white text) |
| `--signal-ink` | `#7A2A12` | text on signal tints |
| `--teal` | `#0B6A5C` | indexed / success |
| `--amber` | `#8A5206` | pending / processing |
| `--danger` | `#B42318` | failure / destructive |

Radii: 6px controls, 10px panels, 999px pills. Shadows: one soft shadow max, mostly use borders.

## Type
- Display/numbers: **Space Grotesk** (`--font-display`), tight tracking, tabular numerals.
- Body/UI: **Inter** (`--font-sans`).
- Metadata/labels: system mono, 10–11px, uppercase, `letter-spacing: 0.12em`.

## Components
- **Sidebar:** ink panel, thin right border, org + project selectors, nav items with a 3px signal bar when active, user footer.
- **Topbar:** organization/project crumb, view title, role chip, Upload and Ask actions.
- **Panels:** `--surface`, 1px `--line`, 10px radius. Title leads; mono meta sits beside or beneath it.
- **Buttons:** primary = --signal-strong bg + white text (AA); secondary = surface + hairline; ghost = transparent. Focus ring: 2px signal at 2px offset.
- **Inputs/textarea/select:** paper-2 fill, hairline, signal focus ring, no heavy shadows.
- **Status pills:** dot + uppercase mono label; PENDING amber, UPLOADED slate, PROCESSING signal, INDEXED teal, FAILED danger.
- **Tables:** hairline row rules, hover paper-2, mono numeric columns.
- **Citations:** numbered chips; expanding shows filename + snippet + similarity.
- **Empty states:** title first, optional description, one clear action. No eyebrow or meta kicker.
- **Toasts:** neutral surface, tone dot, message, dismiss; bottom-right (centered on mobile). Never a colored side bar.

## Composition rules
- A heading owns its section. Never place an eyebrow, kicker, or step label above a heading.
- Use 1px neutral rules for separation. Do not use colored left borders as decoration.
- Panels do not nest inside panels. Split content with rules, spacing, or muted surfaces.
- Signal orange is for the primary action and current state only.

## Motion
150–200ms ease-out; 4px translate + fade on panel/view enter; toast slide/fade; no bounce, no parallax. Respect `prefers-reduced-motion`.

## Voice
Direct, professional, unhyped. "Upload a document", "Indexed", "No outputs yet". Never "magic", "supercharge", or emoji. Errors say what happened and what to do next.

## Responsive
- ≥1024px: persistent 264px rail + fluid content.
- <1024px: ink top bar with drawer nav; panels stack; rows stack their status and actions.
- Touch targets ≥40px; no hover-only actions.

## Accessibility
- Visible focus everywhere; semantic buttons; every field labelled; icon-only actions named.
- Body text contrast ≥ 4.5:1; status conveyed by text + dot, not color alone.
- `aria-live` for toasts and processing updates; keyboard-closable drawer.
- Dialogs and the mobile drawer trap focus, focus the first control, lock background scroll, restore the trigger on close, and close on Escape.
