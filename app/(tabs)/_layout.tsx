import AntDesign from "@expo/vector-icons/AntDesign";
import { router, Tabs, usePathname } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { AppState, View, type ColorValue } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "../../src/api";
import { useSession } from "../../src/session";
import { Fab, radius, space, type, useTheme } from "../../src/ui";

// RN 0.88 widens ColorValue to include null and processed (numeric) colours,
// which the icon set does not accept. The tab bar always passes a string here.
const iconColor = (color: ColorValue | null | undefined) =>
  color == null || typeof color === "number" ? undefined : color;

const tabs = [
  { name: "index", title: "Home", icon: "home" },
  { name: "groups", title: "Groups", icon: "team" },
  { name: "wallet", title: "Wallet", icon: "wallet" },
  { name: "activity", title: "Activity", icon: "bars" },
  { name: "more", title: "More", icon: "appstore" },
] as const;

/** Five tabs and the Add button; Friends, Personal, Invites, Search and Settings live under More. */
export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { user } = useSession();
  const pathname = usePathname();
  // The Add button belongs on Home, Groups and Wallet, not on hubs like More,
  // Activity or the screens that live under More.
  const showFab = !/\/(more|friends|activity|personal)$/.test(pathname);
  const [unread, setUnread] = useState(0);
  const fetchUnread = useCallback(async () => {
    if (!user) return;
    try {
      const data = await apiFetch<{ unread_count: number }>(
        "/api/v1/notifications?limit=1",
      );
      setUnread(data.unread_count ?? 0);
    } catch {}
  }, [user]);
  useEffect(() => {
    void fetchUnread();
    const id = setInterval(fetchUnread, 30000);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void fetchUnread();
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [fetchUnread, pathname]);
  const barHeight = 60 + insets.bottom;
  return (
    <View style={{ flex: 1 }}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primaryStrong,
          tabBarInactiveTintColor: colors.muted,
          tabBarStyle: {
            height: barHeight,
            paddingTop: 6,
            paddingBottom: 6 + insets.bottom,
            backgroundColor: colors.surface,
            borderTopWidth: 1,
            borderTopColor: colors.divider,
          },
          tabBarItemStyle: { paddingVertical: 2 },
          tabBarLabelStyle: {
            fontSize: type.caption.fontSize,
            fontWeight: type.caption.fontWeight,
            marginTop: 2,
          },
          sceneStyle: { backgroundColor: colors.canvas },
        }}
      >
        {tabs.map((tab) => (
          <Tabs.Screen
            key={tab.name}
            name={tab.name}
            options={{
              title: tab.title,
              tabBarIcon: ({ color }) => (
                <View>
                  <AntDesign
                    name={tab.icon}
                    color={iconColor(color)}
                    size={22}
                  />
                  {tab.name === "more" && unread > 0 ? (
                    <View
                      accessibilityLabel={`${unread} unread notifications`}
                      style={{
                        position: "absolute",
                        top: -2,
                        right: -6,
                        width: 9,
                        height: 9,
                        borderRadius: radius.pill,
                        backgroundColor: colors.negative,
                        borderWidth: 2,
                        borderColor: colors.surface,
                      }}
                    />
                  ) : null}
                </View>
              ),
              tabBarButtonTestID: `tab-${tab.name === "index" ? "home" : tab.name}`,
            }}
          />
        ))}
        {/* Reachable from More and by deep link; not in the bar. */}
        <Tabs.Screen name="friends" options={{ href: null }} />
        <Tabs.Screen name="personal" options={{ href: null }} />
      </Tabs>
      {showFab ? (
        <Fab
          label="Add expense"
          onPress={() => router.push("/add")}
          testID="fab-add"
          bottom={barHeight + space[3]}
        />
      ) : null}
    </View>
  );
}
