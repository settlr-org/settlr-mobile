# Redesign brief for screen work (settlr-mobile, branch redesign/ui)

You are rebuilding the view layer of assigned screens on the new UI library.
Other agents edit other files in this same working tree at the same time:
touch only your assigned files and run NO git commands at all.

Read first, in this order:
1. `src/ui/README.md`, then skim `src/ui/*.tsx` for exact props
2. `../settlr-design/docs/LAYOUT_SPEC.md` (principles, page templates, states; the
   mobile section near the end)
3. `app/(tabs)/more.tsx` and `app/(tabs)/_layout.tsx` (small examples on the library)
4. `src/screenData.ts` (`useScreenData(fetcher, deps, fallback)` → `{data, loading, error, reload}`)
5. `../GLOSSARY.md`

Rules:
- Import only from `../src/ui` (relative depth as needed). Never from
  `src/ui-legacy.tsx`, `src/wallet-ui-legacy.tsx` or `src/theme.ts`; no hex
  colours, no `StyleSheet.create` with colour literals (use `createStyles`
  from the library when a screen needs its own styles; prefer composing
  library components so it rarely does).
- Every screen: `Screen` then `Header` (`back` on stack screens; tab screens
  have no back). `Screen` gets `onRefresh={reload}` where the old screen
  refreshed. The primary action goes in the `Header` `action` (an
  `IconButton` or small `Button`) or the `Screen` `footer`, not both.
- Keep every behaviour: the same API calls, bodies, validation and messages,
  navigation targets, idempotency keys, undo, privacy toggles, pagination.
  Keep every `testID` (the Maestro flows in `maestro/flows` rely on them;
  grep there before you drop or rename one; prefer keeping the exact string).
  Keep the screen's `src/` helpers (`src/splits`, `src/wallet`, `src/types`…).
- Loading: `SkeletonRows` in the list's shape (never a spinner over empty
  content, never zeros); failure: `ErrorState` with `retry`; nothing:
  `EmptyState` with the one action. Data stays while reloading.
- Short forms and choosers are a `Sheet`; long forms are their own screen
  with `FormActions` in the `Screen` footer. Field errors go in the field's
  `error`; the form error in `FormActions error=`. Success is `useToast()`;
  destructive actions use `useConfirm()` (or `ConfirmAction` where the old
  code used it, keeping its testIDs).
- Rows are `ListRow` in a flush `Card`; money is `Amount` with the
  currency; people are `Avatar`; states are `Badge`.
- Dark mode must look right: only tokens, tinted backgrounds use `*Soft`
  tokens with their matching text tokens.

Verify before reporting: `npx prettier --write <your files>`;
`npx tsc --noEmit` clean for your files (if another agent's in-progress file
errors, say so and go on); `npx vitest run 2>&1 | tail -20`. Do not start the
emulator or Maestro; do not run `expo` commands.

Report in under 300 words: files changed, behaviours kept and any you
changed deliberately (with why), any testID you could not keep, anything left.
