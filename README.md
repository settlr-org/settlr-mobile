# Settlr mobile plan

This repository contains the implementation-ready Expo mobile plan for iOS and Android. It shares the API contract and semantic design tokens with the web product while retaining native navigation and controls.

## Delivery

Pull requests run Prettier, TypeScript, unit tests, and an Expo web export. A push to `main` publishes an EAS Update to the protected `production` environment.

Configure the `EXPO_TOKEN` repository secret and, when needed, the `EXPO_PUBLIC_API_URL` repository variable. Native store binaries remain an explicit EAS Build/review operation.

### iOS builds

`package.json` overrides `plist` to 5.x because Expo's `xcode` dependency pulls a vulnerable 3.x. plist 5 is ESM-only, so the iOS prebuild needs Node 22.12 or later (`require(esm)`); `eas.json` pins `"node": "22.12.0"` on every build profile for that reason. Before a store build, check the override still resolves:

```bash
npx expo prebuild --platform ios --no-install --clean   # must finish without a plist error
plutil -lint ios/Settlr/Info.plist                      # macOS; on Linux: python3 -c "import plistlib,sys; plistlib.load(open('ios/Settlr/Info.plist','rb'))"
eas build --platform ios --profile preview              # the real check; runs on EAS, not locally
```

`ios/` is generated and ignored by git. The prebuild has been verified on Linux with Node 26; the EAS iOS build itself must be run from an account with Apple credentials.

## Screen conventions

- Build screens on `Screen` from `src/ui.tsx`. Pass `footer` for the primary action of a form (Cancel left, Save right) so it stays in the thumb zone above the home indicator, and `onRefresh` on data screens to get pull-to-refresh.
- Tappable controls are at least 44pt tall (buttons, chips, period arrows, the back chevron) with 8pt or more between neighbours.
- Long lists (the ledger) use a `FlatList` with a memoised `renderItem` and `onEndReached`; short lists can stay inside the scrolling `Screen`.
- Render an `ErrorNotice` above the button that triggers it, never below, so validation stays visible when the button sits at the bottom of the screen.
