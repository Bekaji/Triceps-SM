import { SafeAreaView, ScrollView, StyleSheet, Text, View } from "react-native";

const heads = [
  { label: "Analyse", color: "#5B4CFF", blurb: "Read your audience like a strategist." },
  { label: "Create", color: "#00C2A8", blurb: "Text, images, voice and sub-60s video in your style." },
  { label: "Publish", color: "#FF6B3D", blurb: "Schedule once. Land everywhere on time." },
];

export default function App() {
  return (
    <SafeAreaView style={s.root}>
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.title}>Triceps Social</Text>
        <Text style={s.tagline}>Three heads. One voice.</Text>
        {heads.map((h) => (
          <View key={h.label} style={[s.card, { borderTopColor: h.color }]}>
            <Text style={[s.head, { color: h.color }]}>{h.label}</Text>
            <Text style={s.blurb}>{h.blurb}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0B0D1A" },
  content: { padding: 16, gap: 12 },
  title: { color: "#F6F5F2", fontSize: 34, fontWeight: "700", marginTop: 24 },
  tagline: { color: "#6B7088", fontSize: 17, marginBottom: 12 },
  card: { backgroundColor: "#151829", borderRadius: 12, padding: 20, borderTopWidth: 4 },
  head: { fontSize: 20, fontWeight: "700", marginBottom: 4 },
  blurb: { color: "#F6F5F2", fontSize: 15 },
});
