# UI Component Library (Issue #423)

Reference for the shared components in [`components/ui/`](../components/ui). Check here before building a new button, toggle, empty state or modal: there is probably one already.

Every component below is a client component (`"use client"`) unless noted, and uses the theme CSS variables (`--text`, `--muted`, `--content`, `--ov-*`, …) so it works in light and dark mode. Accessibility of the whole set is checked by [`components/ui/ui.a11y.test.tsx`](../components/ui/ui.a11y.test.tsx); see also [ACCESSIBILITY.md](./ACCESSIBILITY.md).

---

## Table of Contents

1. [Import conventions](#import-conventions)
2. [Primitives](#primitives): Button, Toggle, SearchInput, FilterDropdown, DateRangePicker, CopyButton, Skeleton, EmptyState, ErrorFallback
3. [Data display](#data-display): RelativeTime, CountdownTimer, RoundProgressBar, SensitiveValue, GlossaryTerm
4. [Actions](#actions): ExportButton, ShareMilestoneButton, InstallPWAButton
5. [Feedback and notifications](#feedback-and-notifications): Toast / ToastProvider / useToast, Toaster, AnnouncementBanner, StaleDataBanner, ConnectionStatusIndicator, MilestoneCelebration, LiveActivityTicker
6. [Global overlays](#global-overlays): CommandPalette, ShortcutsModal, FeedbackWidget, FeatureSpotlight
7. [Preferences](#preferences): ThemeToggle, PrivacyToggle, LanguageSelector
8. [Adding a new component vs extending one](#adding-a-new-component-vs-extending-one)

---

## Import conventions

Always import through the `@/` alias. Most components are default exports; a few primitives are named exports.

| Export style | Components |
| --- | --- |
| Named (and default) | `Button`, `EmptyState` |
| Named only | `Toggle`, `SearchInput`, `FilterDropdown`, `DateRangePicker`, `Skeleton`, `ToastProvider`, `useToast` |
| Default | everything else |

```tsx
import { Button } from "@/components/ui/Button";
import { Toggle } from "@/components/ui/Toggle";
import CopyButton from "@/components/ui/CopyButton";
```

Components that read a React context must be rendered inside its provider:

| Component | Needs |
| --- | --- |
| `Toaster`, anything calling `useToast` | `ToastProvider` (set up in `app/providers.tsx`) |
| `ThemeToggle` | `ThemeProvider` (`contexts/ThemeContext`) |
| `PrivacyToggle`, `SensitiveValue` | `PrivacyProvider` (`contexts/PrivacyContext`) |
| `ConnectionStatusIndicator`, `StaleDataBanner` | `ConnectionStatusProvider` (wraps the dashboard layout) |

---

## Primitives

### Button

General-purpose button with variants, sizes and a loading state. Passes every other `<button>` attribute through.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `variant` | `"primary" \| "secondary" \| "outline" \| "ghost" \| "danger"` | `"primary"` | |
| `size` | `"sm" \| "md" \| "lg"` | `"md"` | |
| `loading` | `boolean` | `false` | Shows a spinner and disables the button. |
| `children` | `ReactNode` | — | Required. |
| `...props` | `ButtonHTMLAttributes` | — | `onClick`, `type`, `disabled`, `className`, `aria-*`, … |

```tsx
<Button variant="danger" loading={deleting} onClick={handleDelete}>
  Delete circle
</Button>
```

**Accessibility:** renders a native `<button>`, so keyboard and screen-reader support come for free. Set `type="submit"` explicitly inside forms. While `loading`, the button is disabled; keep the visible label meaningful (e.g. "Saving…"). Icon-only buttons need an `aria-label`.

### Toggle

On/off switch with optional label and description, used throughout settings.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `checked` | `boolean` | — | Required. |
| `onChange` | `(checked: boolean) => void` | — | Required. |
| `label` | `string` | — | Visible label. |
| `description` | `string` | — | Helper text under the label. |
| `disabled` | `boolean` | `false` | |
| `id` | `string` | — | Links the `<label>` to the switch; pass one whenever `label` is set. |

```tsx
<Toggle
  id="spending-limit-enabled"
  checked={settings.enabled}
  onChange={(enabled) => persist({ ...settings, enabled })}
  label="Enable spending limit"
  description="Transactions above the limit need an extra confirmation."
/>
```

**Accessibility:** renders `role="switch"` with `aria-checked`, wrapped in a `<label>` so clicking the text toggles it. Without `label`, give the switch an accessible name another way.

### SearchInput

Search field with a leading icon and a clear button.

| Prop | Type | Default |
| --- | --- | --- |
| `value` | `string` | — |
| `onChange` | `(value: string) => void` | — |
| `placeholder` | `string` | `"Search circles..."` |

```tsx
const [query, setQuery] = useState("");
<SearchInput value={query} onChange={setQuery} placeholder="Search members…" />
```

**Accessibility:** the input is labelled "Search circles" and the clear button "Clear search". The input label is fixed; if you search something other than circles, extend the component with an `aria-label` prop rather than copying it.

### FilterDropdown

Dropdown for the circle list filters (`all`, `your_turn`, `waiting`, `completed`).

| Prop | Type |
| --- | --- |
| `value` | `FilterOption` |
| `onChange` | `(value: FilterOption) => void` |

```tsx
<FilterDropdown value={filter} onChange={setFilter} />
```

**Accessibility:** trigger has `aria-haspopup="listbox"` and `aria-expanded`; options are `role="option"` with `aria-selected`. The options are specific to circles; for other filters, generalise the option list instead of forking.

### DateRangePicker

Calendar popover for picking a start and end date.

| Prop | Type | Default |
| --- | --- | --- |
| `value` | `DateRange` (`{ startDate: Date \| null; endDate: Date \| null }`) | — |
| `onChange` | `(range: DateRange) => void` | — |
| `minDate` / `maxDate` | `Date` | — |
| `placeholder` | `string` | — |
| `disabled` | `boolean` | `false` |

```tsx
const [range, setRange] = useState<DateRange>({ startDate: null, endDate: null });
<DateRangePicker value={range} onChange={setRange} maxDate={new Date()} />
```

**Accessibility:** trigger uses `aria-haspopup="dialog"` and `aria-expanded`; the calendar is `role="grid"` with labelled `gridcell`s (full date as `aria-label`), `aria-selected` and `aria-disabled`. The month heading is `aria-live="polite"` so month changes are announced.

### CopyButton

Small icon button that copies a value to the clipboard and briefly shows a check mark.

| Prop | Type | Default |
| --- | --- | --- |
| `value` | `string` | — |
| `className` | `string` | `""` |

```tsx
<CopyButton value={walletAddress} />
```

**Accessibility:** `aria-label` switches from "Copy to clipboard" to "Copied!" after a copy. Place it next to visible text that says what is being copied.

### Skeleton

Pulsing placeholder block for loading states. Size it with `className`.

| Prop | Type | Default |
| --- | --- | --- |
| `className` | `string` | `""` |

```tsx
<Skeleton className="h-6 w-40" />
```

**Accessibility:** `aria-hidden="true"`, so screen readers skip it. Announce loading elsewhere (e.g. `aria-busy` on the container or a visually hidden "Loading…").

### EmptyState

Centered icon, title, description and optional action for empty lists.

| Prop | Type | Notes |
| --- | --- | --- |
| `title` | `string` | Required. |
| `icon` | `ReactNode` | Pass `aria-hidden="true"` on decorative icons. |
| `description` | `string` | |
| `action` | `{ label: string; onClick: () => void }` | Renders a button. |
| `className` | `string` | |

```tsx
<EmptyState
  icon={<History size={32} aria-hidden="true" />}
  title="This is the first cycle"
  description="Earlier cycles will appear here once the circle renews."
/>
```

**Accessibility:** the title is an `<h3>`; make sure that fits the page's heading order. The action is a native button.

### ErrorFallback

Error message with an optional retry button, used by `error.tsx` boundaries.

| Prop | Type | Notes |
| --- | --- | --- |
| `error` | `Error` | Shown as the message when `message` is not set. |
| `reset` | `() => void` | Shows a "Try again" button. |
| `message` | `string` | Overrides the error text. |

```tsx
export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return <ErrorFallback error={error} reset={reset} />;
}
```

**Accessibility:** rendered with `role="alert"` so it is announced immediately.

---

## Data display

### RelativeTime

"5 minutes ago"-style timestamp that updates on a shared clock (one timer for the whole page). Also exports `formatRelativeTime(date)` for plain strings.

| Prop | Type |
| --- | --- |
| `date` | `Date \| string` (ISO-8601) |
| `className` | `string` |

```tsx
<RelativeTime date={comment.createdAt} />
```

**Accessibility:** renders a `<time>` element whose `dateTime` is the raw ISO date and whose `title` shows the full date on hover.

### CountdownTimer

Live countdown to a round deadline, in the user's timezone.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `deadline` | `Date \| null` | — | `null` shows "No fixed deadline". |
| `paused` | `boolean` | `false` | Shows a suspended state for paused circles. |

```tsx
<CountdownTimer deadline={circle.nextPayoutDeadline} paused={pauseState.isPaused} />
```

**Accessibility:** `role="timer"` with `aria-live="off"`, so it doesn't announce every second, and a full `aria-label` ("2 days 3 hours … remaining"). Seconds are dropped when the user prefers reduced motion.

### RoundProgressBar

Progress through a circle's rounds.

| Prop | Type |
| --- | --- |
| `current` | `number` |
| `total` | `number` |

```tsx
<RoundProgressBar current={circle.currentRound} total={circle.totalRounds} />
```

**Accessibility:** `role="progressbar"` with `aria-valuenow`, `aria-valuemin`, `aria-valuemax` and `aria-label="Round X of Y"`. The visual labels above the bar are `aria-hidden` to avoid double announcement.

### SensitiveValue

Wraps a balance or amount so it is masked while Privacy Mode is on.

| Prop | Type | Default |
| --- | --- | --- |
| `children` | `ReactNode` | — |
| `mask` | `string` | `"••••••"` |
| `as` | `"span" \| "p" \| "div" \| "h3"` | `"span"` |
| `className` | `string` | — |

```tsx
<SensitiveValue as="p" className="text-2xl font-bold">{formatCurrency(balance, "USDT")}</SensitiveValue>
```

**Accessibility:** when masked, the element gets `aria-label="Hidden by Privacy Mode"` so screen readers don't read out the mask characters.

### GlossaryTerm

Inline term with an info icon that opens a definition tooltip. Terms live in `config/glossary`.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `term` | `GlossaryTermId` | — | Required. |
| `children` | `ReactNode` | entry label | Inline text. |
| `iconOnly` | `boolean` | `false` | Only the icon, for labels that already show the term. |
| `placement` | `"top" \| "bottom"` | `"top"` | Use `"bottom"` near the top of scroll containers. |
| `className` | `string` | — | |

```tsx
<GlossaryTerm term="gas-fee">gas fee</GlossaryTerm>
```

**Accessibility:** the icon button has `aria-label="What is …?"`, `aria-expanded`, and `aria-describedby` pointing at the `role="tooltip"` while open. Escape closes it.

---

## Actions

### ExportButton

Menu button that exports rows to CSV or PDF. Generic over the row type.

| Prop | Type | Notes |
| --- | --- | --- |
| `getRows` | `() => Row[]` | Called lazily on click. |
| `columns` | `ExportColumn[]` | Column keys and labels. |
| `scope` | `string` | Used in the filename and PDF heading (e.g. circle name). |
| `prefix` | `string` | Filename prefix, e.g. `"contributions"`. |
| `title` | `string` | PDF title. |
| `disabled` | `boolean` | |
| `className` | `string` | |

```tsx
<ExportButton
  getRows={() => settlementExportRows}
  columns={SETTLEMENT_COLUMNS}
  scope={circle.name}
  prefix="settlement"
  title="End-of-cycle settlement"
/>
```

**Accessibility:** trigger has `aria-haspopup="menu"` and `aria-expanded`; options are `role="menuitem"` inside a labelled `role="menu"`.

### ShareMilestoneButton

Opens a dialog with a share-card image for a milestone, with download, native share and copy-link actions.

| Prop | Type | Default |
| --- | --- | --- |
| `milestone` | `MilestoneData` (`types/milestone`) | — |
| `shareUrl` | `string` | current page URL |
| `variant` | `"default" \| "icon" \| "subtle"` | `"default"` |
| `className` | `string` | — |

```tsx
<ShareMilestoneButton
  milestone={{ type: "circle_completed", circleName: circle.name, amount: "900 USDT" }}
  variant="subtle"
/>
```

**Accessibility:** trigger has a descriptive `aria-label`; the dialog is `role="dialog"` + `aria-modal` + `aria-labelledby`, with a labelled close button and a labelled image preview.

### InstallPWAButton

Shows "Install app" only when the browser fires `beforeinstallprompt`; renders nothing otherwise.

| Prop | Type | Default |
| --- | --- | --- |
| `className` | `string` | `""` |

```tsx
<InstallPWAButton />
```

**Accessibility:** native button with `aria-label="Install Ahjoor app"`.

---

## Feedback and notifications

### Toast, ToastProvider, useToast

`Toast.tsx` holds the toast state: `ToastProvider` (mounted once in `app/providers.tsx`) and the `useToast()` hook. `Toaster` renders the queue.

`showToast(input: ToastInput): string` returns the toast id; `dismissToast(id)` removes it.

| `ToastInput` field | Type | Notes |
| --- | --- | --- |
| `title` | `string` | Required. |
| `message` | `string` | |
| `variant` | `"success" \| "error" \| "warning" \| "info"` | |
| `action` | `{ label: string; onClick: () => void }` | e.g. Undo. |
| `durationMs` | `number` | Use `UNDO_TOAST_DURATION_MS` for undo toasts. |

```tsx
const { showToast } = useToast();
showToast({ title: "Receipt sent", message: "Check your inbox.", variant: "success" });
```

### Toaster

Renders active toasts. Mounted once in `app/layout.tsx`; no props.

**Accessibility (toasts):** each toast is `role="alert"` with `aria-live="polite"` and a labelled "Dismiss toast" button. Keep titles short; put the detail in `message`. Don't use a toast as the only place an error appears in a form; show it inline too.

### AnnouncementBanner

Site-wide announcement from `useSiteAnnouncement()` with info/warning/critical severities, an optional link and a dismiss button. No props.

```tsx
<AnnouncementBanner />
```

**Accessibility:** `role="region"` with `aria-label="<Severity> announcement"` and `aria-live="polite"`. Escape dismisses it. External links say "opens in a new tab" in their label.

### StaleDataBanner

Warns that data may be out of date when the connection is offline or reconnecting. No props; reads `ConnectionStatusContext`.

**Accessibility:** `role="status"` with `aria-live="polite"`.

### ConnectionStatusIndicator

Header pill showing Live / Reconnecting / Offline, with a retry button when not connected. No props; reads `ConnectionStatusContext`.

**Accessibility:** `role="status"` + `aria-live="polite"` with a descriptive `aria-label`; the color dot is `aria-hidden`, so the state is never conveyed by color alone. Retry button is labelled "Retry connection now".

### MilestoneCelebration

Global confetti overlay. Mount once; trigger it from anywhere with `celebrateMilestone()` from `lib/milestoneCelebrations` (it dispatches `CELEBRATE_EVENT` and plays each `key` at most once per browser).

```tsx
import { celebrateMilestone } from "@/lib/milestoneCelebrations";
celebrateMilestone({
  key: `circle-${circle.id}-final-payout`,
  kind: "final_payout_completed",
  circleId: circle.id,
  circleName: circle.name,
  title: "Circle complete!",
  message: "Every member has received their payout.",
});
```

**Accessibility:** the message is `role="status"` inside an `aria-live="polite"` region; the canvas is `aria-hidden` and not drawn at all under `prefers-reduced-motion`. Escape or the labelled button dismisses it.

### LiveActivityTicker

Rotating feed of recent platform activity (joins, payouts, completions) for marketing pages.

| Prop | Type | Default |
| --- | --- | --- |
| `events` | `LiveActivityEvent[]` | mock activity |
| `intervalMs` | `number` | `4500` |

```tsx
<LiveActivityTicker events={recentEvents} intervalMs={6000} />
```

**Accessibility:** labelled region; collapse and dismiss buttons are labelled. Rotation pauses on hover and while focus is inside the ticker, so keyboard and screen-reader users can read an item. Each item is `aria-live="polite"`.

---

## Global overlays

These are mounted once at the layout level and opened through events or keyboard shortcuts. Don't render a second copy.

### CommandPalette

⌘K / Ctrl+K search over circles, actions and pages. Mounted in `app/layout.tsx`. Open it programmatically with:

```ts
window.dispatchEvent(new Event(OPEN_COMMAND_PALETTE_EVENT));
```

**Accessibility:** `role="dialog"` + `aria-modal`; the input is a `role="combobox"` controlling a `role="listbox"`, with `aria-activedescendant` tracking the highlighted option. Arrow keys move, Enter selects, Escape closes.

### ShortcutsModal

Keyboard shortcuts reference (opened with `?`). Mounted in the dashboard layout. Open it with `window.dispatchEvent(new Event(OPEN_SHORTCUTS_EVENT))`.

**Accessibility:** `role="dialog"` + `aria-modal` + `aria-labelledby`; each key combination has an `aria-label` like "Ctrl plus K".

### FeedbackWidget

Floating button that opens a bug/feedback/idea form with optional screenshot. Mounted in the dashboard layout; no props.

**Accessibility:** labelled floating button; the form is a `role="dialog"` + `aria-modal` with a labelled close button.

### FeatureSpotlight

Wraps a UI element and shows a one-time "New" tooltip for a feature until dismissed (state from `useFeatureSpotlight`).

| Prop | Type | Default |
| --- | --- | --- |
| `featureId` | `string` | — |
| `children` | `ReactNode` | — |
| `align` | `"left" \| "right" \| "center"` | `"center"` |

```tsx
<FeatureSpotlight featureId="circle-polls" align="right">
  <button>Polls</button>
</FeatureSpotlight>
```

**Accessibility:** the close button is labelled "Close tooltip"; clicking outside closes without dismissing permanently. The wrapped element keeps its own semantics.

---

## Preferences

### ThemeToggle

Menu for light / dark / system theme. No props.

**Accessibility:** trigger has `aria-label="Change theme (currently …)"`, `aria-haspopup="menu"` and `aria-expanded`; options are `role="menuitemradio"` with `aria-checked`.

### PrivacyToggle

Header button that turns Privacy Mode (masking of `SensitiveValue`s) on and off. No props.

**Accessibility:** `aria-pressed` reflects the state; the label switches between "Hide balances" and "Show balances".

### LanguageSelector

Language picker as a `<select>` or a row of buttons.

| Prop | Type | Default |
| --- | --- | --- |
| `variant` | `"select" \| "buttons"` | `"buttons"` |
| `className` | `string` | — |

```tsx
<LanguageSelector variant="select" />
```

**Accessibility:** the select has `aria-label="Select language"`; in button mode each button uses `aria-pressed`.

---

## Adding a new component vs extending one

**Extend an existing component when:**

- The new need is a visual variation of the same control (a new `variant` or `size` on `Button`, a new severity on a banner). Add a prop with a default that keeps current callers unchanged.
- The behaviour is the same but a string is hard-coded (e.g. `SearchInput`'s "Search circles" label, `FilterDropdown`'s options). Make it a prop instead of copying the file.
- You need one extra slot (an icon, a description). Add an optional prop.

**Add a new component when:**

- The interaction model is different (a combobox is not a dropdown, a dialog is not a tooltip).
- Extending would need several boolean flags that change most of the rendering. That's two components.
- It is used, or clearly will be used, in **two or more places**. A one-off belongs next to the page or in a feature folder (`components/circles/`, `components/settings/`, …), not in `components/ui/`.

**Checklist for a new `components/ui/` component:**

1. Use theme CSS variables, not hard-coded colors, so dark mode works.
2. Use native elements first (`<button>`, `<input>`, `<dialog>` semantics); add ARIA only where native semantics don't exist.
3. Keyboard: everything reachable with Tab, Escape closes overlays, visible `focus-visible` ring (`focus-visible:ring-2 focus-visible:ring-[#4B6B76]`).
4. Icons from `lucide-react` with `aria-hidden="true"`; icon-only buttons get an `aria-label`.
5. Respect `prefers-reduced-motion` for animation (`usePrefersReducedMotion`).
6. Add it to [`ui.a11y.test.tsx`](../components/ui/ui.a11y.test.tsx) and document it in this file.
