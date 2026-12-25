import { Redirect } from "expo-router";
import { Text, View } from "react-native";
import { useSession } from "../src/session";
import { Screen, Skeleton, createStyles, space, type } from "../src/ui";

const useStyles = createStyles((c) => ({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: space[3],
  },
  brand: { ...type.display, color: c.ink, textAlign: "center" },
  tagline: { ...type.meta, color: c.muted, textAlign: "center" },
}));

/** The gate: restores the session, then sends people home or to sign in. */
export default function Index() {
  const { user, loading } = useSession();
  const s = useStyles();
  if (loading)
    return (
      <Screen scroll={false}>
        <View
          style={s.center}
          accessibilityRole="progressbar"
          accessibilityLabel="Loading"
        >
          <Text style={s.brand}>Settlr</Text>
          <Text style={s.tagline}>Shared money, made clear.</Text>
          <Skeleton width={120} height={6} />
        </View>
      </Screen>
    );
  return <Redirect href={user ? "/(tabs)" : "/login"} />;
}
