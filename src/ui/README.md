# Mobile UI library

The one component library for every screen. Import from `../src/ui`; never
from `src/ui.tsx`, `src/wallet-ui.tsx` or `src/theme.ts` (removed once every
screen is rebuilt).

## Theme

`useTheme()` returns `{ colors, scheme }` for the device's light or dark
scheme. `colors` are the shared tokens from `settlr-web/theme/theme.json`
(`npm run theme` regenerates `theme.generated.ts`). Never write a hex colour
in a screen. `createStyles((colors) => ({ … }))` returns a `useStyles()` hook
for scheme-dependent styles; `space`, `radius`, `type` and `control` carry the
scales from `settlr-design/docs/LAYOUT_SPEC.md`.

## Components

- Layout: `Screen` (safe area, scroll, pull-to-refresh, sticky `footer`),
  `Header` (`back`, `eyebrow`, `title`, `description`, `action`), `Card`
  (`tone` surface/muted/band, `hero`, `flush`, `onPress`), `Section`,
  `Stack`, `Divider`, `Fab`.
- Data: `Amount` (minor units and currency; `tone="auto"`, `sign`,
  `size`, `hidden`, `onBand`), `Stat`, `Avatar`, `Badge`, `ListRow` (the one
  row shape: leading, title, meta, trailing, chevron when `onPress`), `Progress`,
  `Skeleton`, `SkeletonRows`, `EmptyState`, `ErrorState`, `ErrorNotice`.
- Controls: `Button` (`variant` primary/secondary/ghost/danger, `size`,
  `icon`, `loading`, `full`), `IconButton` (needs `label`), `LinkText`, `Chip`,
  `ChipRow`, `Segmented`, `Tabs` (testID `tab-<id>`), `Switch`.
- Form: `Input` (label, error, hint, optional, prefix; passwords get a
  toggle with `<testID>-visibility-toggle`), `AmountInput`, `PickerField`
  (a tappable value that opens a `Sheet` chooser), `Field`, `FieldRow`,
  `FormActions` (`primary`, `onCancel`, `error`).
- Overlay: `Sheet` (bottom sheet for forms and choosers), `Dialog`,
  `useConfirm()` (`await confirm({ title, danger })`), `ConfirmAction`
  (inline variant), `useToast()` (`toast({ message, action })`).

## Screen rules

1. `Screen` then `Header`; stack screens pass `back`.
2. Loading shows `SkeletonRows` in the list's shape; failure shows
   `ErrorState` with `retry`; nothing shows `EmptyState` with one action.
   Data stays on screen while it reloads (`useScreenData`).
3. Short forms open in a `Sheet`; long ones are their own screen with
   `FormActions` in the `Screen` footer.
4. Money is `Amount`; people are `Avatar`; states are `Badge`.
5. Keep every `testID` the Maestro flows use (`maestro/flows`).

## Additions

- `ChooserSheet({ visible, title, options, value, onChange, onClose, allowNone?, testID? })`:
  a single-choice list in a Sheet, the partner of `PickerField`. Options carry
  `value`, `label`, `meta?`, `color?` or `leading?`. Rows close the sheet.
- `useKeyboardShown()`: true while the soft keyboard is up, so a screen can
  hide decoration (the auth brand) and keep its form in view.
- `Button accessibilityLabel`: the spoken name when the same label repeats in a
  list ("Accept Asha", "Decline Bikash"); the visible label stays short.
- `useSubmit(fallback)` (Form): `{ busy, error, run(fn, message?), setError }`
  for any form that sends one request; `run` catches, maps the error with
  `errorMessage` and clears `busy`.
- `src/expenseForm.tsx` (outside the library, beside `src/splits.ts`): one
  expense form for quick add, the group sheet and the expense editor:
  `useExpenseForm` owns the draft, validation and `save`; `ExpenseFields`
  renders it. Screens pass members, currency and testID prefixes only.
- `useReducedMotion()` (from `src/ui/theme`): true while the device asks for
  reduced motion, following the setting live. `Sheet` runs its slide with
  duration 0 when it is on; any new animation does the same.
- `Header small`: the title at the title size, for stack screens whose hero
  carries the weight.
- Auth screens (login, forgot, reset, verify) are the one exception to rule 1:
  they centre a brand mark and a card on the canvas and have no `Header`.
