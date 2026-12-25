import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SessionProvider } from "../src/session";
import { ConfirmProvider, ToastProvider, useTheme } from "../src/ui";

function Root() {
  const { colors, scheme } = useTheme();
  return (
    <>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.canvas },
          animation: "slide_from_right",
          animationDuration: 240,
        }}
      />
    </>
  );
}

export default function Layout() {
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <ConfirmProvider>
          <ToastProvider>
            <Root />
          </ToastProvider>
        </ConfirmProvider>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
