import { View, Text, StyleSheet, Pressable, ScrollView, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useState, useEffect } from 'react';
import { useLocalSearchParams, router } from 'expo-router';
import { useTheme } from '../context/ThemeContext';
import { card, accentShadowSm } from '../theme/index';
import { agniResults } from '../data/content/agniQuiz';
import BackButton, { smartBack } from '../components/BackButton';
import { BOOKING_URL } from '../data/booking';
import AssessmentsChecklistModal from '../components/AssessmentsChecklistModal';
import { useGuestRoute, GuestResultFooter } from '../components/GuestMode';

// Source: transcript 21 (062126_02). Result copy reviewed and approved by
// Thea, Aug 17 2026 — the one gap is each type's lGlowNote closing line
// (data/content/agniQuiz.js), which is unwritten, not just unreviewed; the
// section below only renders when that field is populated.

function Bullet({ text, color }) {
  const { theme: { colors: c } } = useTheme();
  return (
    <View style={s.bulletRow}>
      <View style={[s.dot, { backgroundColor: color }]} />
      <Text style={[s.bulletText, { color: c.text }]}>{text}</Text>
    </View>
  );
}

function PracticeSection({ label, items, color }) {
  const { theme: { colors: c } } = useTheme();
  return (
    <View style={s.practiceBlock}>
      <Text style={[s.practiceLabel, { color }]}>{label}</Text>
      {items.map((item, i) => (
        <Text key={i} style={[s.practiceItem, { color: c.textMuted }]}>· {item}</Text>
      ))}
    </View>
  );
}

export default function AgniResult() {
  const { theme: { colors: c, spacing, type } } = useTheme();
  const params   = useLocalSearchParams();
  const { isGuest, to } = useGuestRoute();
  // agni-quiz.js always sends a dominant type plus all four counts on a real
  // completion — no params at all means a stale link or direct navigation,
  // not a real result. Redirect to the quiz instead of showing a
  // fabricated "Sama, balanced" reading nobody actually got.
  const hasParams = params.dominant !== undefined;
  const [redirecting, setRedirecting] = useState(false);
  const [showAssessments, setShowAssessments] = useState(false);

  useEffect(() => {
    if (!hasParams) {
      setRedirecting(true);
      setTimeout(() => router.replace(to('/agni-quiz')), 1800);
    }
  }, []);

  const dominant = params.dominant ?? 'sama';
  const res      = agniResults[dominant] ?? agniResults.sama;

  const counts = {
    sama:    Number(params.sama)    || 0,
    vishama: Number(params.vishama) || 0,
    tikshna: Number(params.tikshna) || 0,
    manda:   Number(params.manda)   || 0,
  };
  const total = counts.sama + counts.vishama + counts.tikshna + counts.manda || agniResults.length;

  const BARS = [
    { key: 'sama',    label: 'Sama',    color: agniResults.sama.color    },
    { key: 'vishama', label: 'Vishama', color: agniResults.vishama.color  },
    { key: 'tikshna', label: 'Tikshna', color: agniResults.tikshna.color },
    { key: 'manda',   label: 'Manda',   color: agniResults.manda.color   },
  ];

  if (redirecting) {
    return (
      <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center', padding: spacing.lg }}>
        <Text style={type.label}>First things first</Text>
        <Text style={[type.h2, { marginTop: spacing.sm, textAlign: 'center' }]}>Let's read your digestive fire.</Text>
        <Text style={[type.muted, { marginTop: spacing.sm }]}>Taking you to the assessment…</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

        <BackButton onPress={() => smartBack(to('/'))} color={c.textMuted} style={{ marginLeft: -10, marginBottom: 8 }} />

        {/* Header */}
        <Text style={[s.overline, { color: c.textMuted }]}>Your Agni</Text>
        <Text style={[s.typeName, { color: res.color }]}>{res.name}</Text>
        <Text style={[s.subtitle, { color: c.textMuted }]}>{res.subtitle}</Text>

        {/* Score bars */}
        <View style={[s.card, { backgroundColor: c.surface, ...card }]}>
          {BARS.map(({ key, label, color }) => {
            const pct = total > 0 ? Math.round((counts[key] / total) * 100) : 0;
            return (
              <View key={key} style={s.barRow}>
                <Text style={[s.barLabel, { color: c.textMuted }]}>{label}</Text>
                <View style={[s.barTrack, { backgroundColor: c.surfaceAlt }]}>
                  <View style={[s.barFill, { width: `${pct}%`, backgroundColor: color }]} />
                </View>
                <Text style={[s.barPct, { color }]}>{pct}%</Text>
              </View>
            );
          })}
        </View>

        {/* Summary */}
        <View style={[s.card, { backgroundColor: c.surface, ...card }]}>
          <Text style={[s.body, { color: c.text }]}>{res.summary}</Text>
        </View>

        {/* Gifts */}
        <View style={[s.card, { backgroundColor: c.surface, ...card }]}>
          <Text style={[s.sectionLabel, { color: c.textMuted }]}>Signs of {res.name}</Text>
          {res.gifts.map((g, i) => <Bullet key={i} text={g} color={res.color} />)}
        </View>

        {/* Watch for */}
        <View style={[s.card, { backgroundColor: c.surface, ...card }]}>
          <Text style={[s.sectionLabel, { color: c.textMuted }]}>Things to watch for</Text>
          {res.watchFor.map((w, i) => <Bullet key={i} text={w} color={c.textMuted} />)}
        </View>

        {/* Reflection */}
        <View style={[s.reflectionCard, { borderLeftColor: res.color, backgroundColor: c.surface }]}>
          <Text style={[s.reflectionLabel, { color: c.textMuted }]}>A question worth sitting with</Text>
          <Text style={[s.reflectionText, { color: c.text }]}>"{res.reflection}"</Text>
        </View>

        {/* Path forward */}
        <View style={[s.card, { backgroundColor: c.surface, ...card }]}>
          <Text style={[s.sectionLabel, { color: c.textMuted }]}>Path forward</Text>
          <Text style={[s.body, { color: c.text }]}>{res.pathForward}</Text>
        </View>

        {/* Practices */}
        <View style={[s.card, { backgroundColor: c.surface, ...card }]}>
          <Text style={[s.sectionLabel, { color: c.textMuted }]}>What supports {res.name}</Text>
          <PracticeSection label="Diet"                  items={res.practices.diet}      color={res.color} />
          <PracticeSection label="Lifestyle"             items={res.practices.lifestyle}  color={res.color} />
          <PracticeSection label="Spiritual & emotional" items={res.practices.spiritual}  color={res.color} />
        </View>

        {/* L. Glow closing note — shows only when Thea has authored it */}
        {res.lGlowNote ? (
          <View style={[s.lGlowCard, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Text style={[s.lGlowText, { color: c.text }]}>{res.lGlowNote}</Text>
          </View>
        ) : null}

        {isGuest ? (
          <GuestResultFooter retakeHref="/go/agni-quiz" retakeLabel="Retake assessment" />
        ) : (<>
        {/* CTA */}
        <Pressable
          style={[s.btn, { backgroundColor: c.accent, shadowColor: c.accent }]}
          onPress={() => setShowAssessments(true)}
        >
          <Text style={s.btnText}>SEE WHAT'S NEXT  ›</Text>
        </Pressable>

        {/* Retake */}
        <Pressable style={s.retakeBtn} onPress={() => router.replace('/agni-quiz')}>
          <Text style={[s.retakeText, { color: c.textMuted }]}>Retake assessment</Text>
        </Pressable>
        </>)}

        <Pressable style={s.retakeBtn} onPress={() => Linking.openURL(BOOKING_URL)}>
          <Text style={[s.retakeText, { color: c.accent }]}>Want to talk to Thea? Book a session</Text>
        </Pressable>

        {!isGuest && <Pressable style={s.retakeBtn} onPress={() => router.replace('/')}>
          <Text style={[s.retakeText, { color: c.textMuted }]}>Return home</Text>
        </Pressable>}

      </ScrollView>

      <AssessmentsChecklistModal
        visible={showAssessments}
        onDismiss={() => setShowAssessments(false)}
        title="Nice work. What's next?"
        subtitle="You just read your Agni. Five more reads whenever you're ready — take them in any order."
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  scroll: { padding: 24, paddingBottom: 48 },

  overline:  { fontFamily: 'Inter_600SemiBold', fontSize: 11, letterSpacing: 2, textTransform: 'uppercase', marginBottom: 8 },
  typeName:  { fontFamily: 'PlayfairDisplay_700Bold', fontSize: 48, lineHeight: 54, marginBottom: 4 },
  subtitle:  { fontFamily: 'Inter_400Regular', fontSize: 15, marginBottom: 24 },

  card: { borderRadius: 26, padding: 20, marginBottom: 12 },

  barRow:   { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  barLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 12, letterSpacing: 0.4, width: 60 },
  barTrack: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
  barFill:  { height: 6, borderRadius: 3 },
  barPct:   { fontFamily: 'Inter_600SemiBold', fontSize: 12, width: 36, textAlign: 'right' },

  sectionLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', marginBottom: 14 },
  body:         { fontFamily: 'Inter_400Regular', fontSize: 15.5, lineHeight: 25 },

  bulletRow:  { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 10 },
  dot:        { width: 6, height: 6, borderRadius: 3, marginTop: 9, flexShrink: 0 },
  bulletText: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 15, lineHeight: 23 },

  reflectionCard:  { borderRadius: 26, padding: 20, marginBottom: 12, borderLeftWidth: 3 },
  reflectionLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', marginBottom: 10 },
  reflectionText:  { fontFamily: 'PlayfairDisplay_400Regular', fontStyle: 'italic', fontSize: 18, lineHeight: 28 },

  practiceBlock: { marginBottom: 16 },
  practiceLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 13, marginBottom: 6 },
  practiceItem:  { fontFamily: 'Inter_400Regular', fontSize: 14.5, lineHeight: 22, marginBottom: 3 },

  lGlowCard: { borderRadius: 26, padding: 20, marginBottom: 20, borderWidth: 1 },
  lGlowText: { fontFamily: 'PlayfairDisplay_400Regular', fontStyle: 'italic', fontSize: 16, lineHeight: 27 },

  btn: {
    borderRadius: 999,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 12,
    ...accentShadowSm,
  },
  btnText:    { color: '#FBF9F4', fontFamily: 'Inter_600SemiBold', fontSize: 13.5, letterSpacing: 1.4 },
  retakeBtn:  { alignSelf: 'center', paddingVertical: 10 },
  retakeText: { fontFamily: 'Inter_400Regular', fontSize: 13.5 },
});
