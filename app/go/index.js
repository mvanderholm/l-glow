import { useState, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { card } from '../../theme/index';
import {
  loadDoshaResult, loadGunaResult, loadAgniResult, loadTongueResult,
  loadPrakritiProgress, loadVikritiProgress, clearGuestSession,
} from '../../data/user/storage';
import { agniResults } from '../../data/content/agniQuiz';
import { gunaResults } from '../../data/content/gunaQuiz';
import { tongueReadings } from '../../data/content/tongueCheck';
import { useGuestProfile } from '../../components/GuestMode';
import LogoMark from '../../components/LogoMark';

// /go landing — the studio QR-code quiz list (see components/GuestMode.js).
// Kickers/titles match app/assessments.js so the quizzes read the same here
// as in the app. A finished quiz opens its result again (same params
// pattern as assessments.js); an unfinished one opens the quiz.

const PRAKRITI_TIERS = ['foundation', 'level2', 'level3'];
const PRAKRITI_TIER_LABELS = { foundation: 'Foundation', level2: 'Level 2', level3: 'Level 3' };
const VIKRITI_TIERS = ['level1', 'level2', 'level3'];
const VIKRITI_TIER_LABELS = { level1: 'Check Your Signals', level2: 'Pattern Finder', level3: 'Your Story' };

function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

function QuizCard({ kicker, title, subtitle, done, colors: c, onPress }) {
  return (
    <Pressable style={[s.card, { backgroundColor: c.surface, ...card }]} onPress={onPress}>
      <View style={s.cardHeaderRow}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
          <View style={[s.statusDot, { borderColor: done ? c.accent : c.border, backgroundColor: done ? c.accent : 'transparent' }]}>
            {done && <Text style={{ color: '#FBF9F4', fontSize: 9, fontFamily: 'Inter_700Bold' }}>✓</Text>}
          </View>
          <Text style={[s.kicker, { color: c.textMuted }]} numberOfLines={1}>{kicker}</Text>
        </View>
        {done ? (
          <Text style={[s.doneText, { color: c.accent }]}>See result</Text>
        ) : (
          <View style={[s.takePill, { backgroundColor: c.accent }]}>
            <Text style={s.takePillText}>Take</Text>
          </View>
        )}
      </View>
      <Text style={[s.cardTitle, { color: c.text }]}>{title}</Text>
      {subtitle ? <Text style={[s.cardSubtitle, { color: c.textMuted }]}>{subtitle}</Text> : null}
    </Pressable>
  );
}

export default function GuestHome() {
  const { theme: { colors: c, spacing } } = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const { profile, setProfile } = useGuestProfile();
  const [state, setState] = useState(null);

  // Re-read on focus: coming back here from a result should show that quiz
  // as done.
  useFocusEffect(useCallback(() => {
    Promise.all([
      loadDoshaResult(), loadGunaResult(), loadAgniResult(), loadTongueResult(),
      loadPrakritiProgress(), loadVikritiProgress(),
    ]).then(([dosha, guna, agni, tongue, prakriti, vikriti]) => setState({ dosha, guna, agni, tongue, prakriti, vikriti }));
  }, []));

  async function startFresh() {
    await clearGuestSession();
    setProfile(null);
    setState({ dosha: null, guna: null, agni: null, tongue: null, prakriti: {}, vikriti: {} });
  }

  if (!state) return <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} />;

  const { dosha, guna, agni, tongue, prakriti, vikriti } = state;

  let doshaSubtitle = 'Your constitution — the mix you were born with';
  if (dosha?.scores) {
    const sc = dosha.scores;
    const total = (sc.vata + sc.pitta + sc.kapha) || 1;
    const pct = k => Math.round((sc[k] / total) * 100);
    doshaSubtitle = `${cap(dosha.dosha)} dominant · ${pct('vata')} / ${pct('pitta')} / ${pct('kapha')}`;
  }
  const agniRes = agni ? (agniResults[agni.agniType] ?? agniResults.sama) : null;
  const gunaRes = guna ? gunaResults[guna.dominant] : null;
  const tongueRes = tongue ? (tongueReadings[tongue.reading] ?? tongueReadings.balanced) : null;

  const nextPrakriti = PRAKRITI_TIERS.find(t => !prakriti[t]);
  const prakritiDoneCount = PRAKRITI_TIERS.filter(t => prakriti[t]).length;
  const nextVikriti = VIKRITI_TIERS.find(t => !vikriti[t]);
  const vikritiDoneCount = VIKRITI_TIERS.filter(t => vikriti[t]).length;

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ padding: spacing.screenPad, paddingBottom: spacing.screenPadBottom }} showsVerticalScrollIndicator={false}>
        <View style={{ alignItems: 'center', marginBottom: spacing.lg }}>
          <LogoMark size={36} compact />
        </View>

        {/* DRAFT UI copy for Thea to approve or rewrite. */}
        <Text style={[s.pageKicker, { color: c.textMuted }]}>L. Glow · with Thea</Text>
        <Text style={[s.headline, { color: c.text }]}>
          {profile?.firstName ? `Hi, ${profile.firstName}.` : 'What does your body need today?'}
        </Text>
        <Text style={[s.intro, { color: c.textMuted }]}>
          A few short quizzes from Thea's ayurvedic practice. Pick one — most take a few minutes, and your results show up right when you finish.
        </Text>

        <QuizCard
          kicker="The Blueprint"
          title="Dosha"
          done={!!dosha}
          subtitle={doshaSubtitle}
          colors={c}
          onPress={() => router.push(dosha ? '/go/result' : '/go/quiz')}
        />

        <QuizCard
          kicker="Qualities of Mind"
          title="Guna"
          done={!!gunaRes}
          subtitle={gunaRes ? `${cap(guna.dominant)} dominant` : 'Sattva, rajas, tamas — how your mind is running'}
          colors={c}
          onPress={() => guna
            ? router.push({ pathname: '/go/guna-result', params: { dominant: guna.dominant, sattva: guna.scores?.sattva ?? 0, rajas: guna.scores?.rajas ?? 0, tamas: guna.scores?.tamas ?? 0 } })
            : router.push('/go/guna-quiz')}
        />

        <QuizCard
          kicker="Digestive Fire"
          title="Agni"
          done={!!agniRes}
          subtitle={agniRes ? `${agniRes.name} · ${agniRes.subtitle}` : 'How your digestion is running'}
          colors={c}
          onPress={() => agni
            ? router.push({ pathname: '/go/agni-result', params: { dominant: agni.agniType, sama: agni.counts?.sama ?? 0, vishama: agni.counts?.vishama ?? 0, tikshna: agni.counts?.tikshna ?? 0, manda: agni.counts?.manda ?? 0 } })
            : router.push('/go/agni-quiz')}
        />

        <QuizCard
          kicker="Morning Body Read"
          title="Tongue Check"
          done={!!tongueRes}
          subtitle={tongueRes ? tongueRes.name : 'Best before coffee · takes a minute'}
          colors={c}
          onPress={() => tongue
            ? router.push({ pathname: '/go/tongue-result', params: { shape: tongue.details?.shape, size: tongue.details?.size, color: tongue.details?.color, coating: tongue.details?.coating, ama: tongue.details?.amaLevel ?? 0, signs: (tongue.details?.signs ?? []).join(',') } })
            : router.push('/go/tongue-check')}
        />

        <QuizCard
          kicker="Prakriti · go deeper"
          title="Prakriti"
          done={!nextPrakriti}
          subtitle={nextPrakriti
            ? `${prakritiDoneCount} of 3 levels done · next: ${PRAKRITI_TIER_LABELS[nextPrakriti]}`
            : 'All three levels done'}
          colors={c}
          onPress={() => router.push({ pathname: '/go/prakriti-quiz', params: { tier: nextPrakriti ?? 'foundation' } })}
        />

        <QuizCard
          kicker="How You're Expressing Now"
          title="Vikriti"
          done={!nextVikriti}
          subtitle={nextVikriti
            ? `${vikritiDoneCount} of 3 levels done · next: ${VIKRITI_TIER_LABELS[nextVikriti]}`
            : 'All three levels done'}
          colors={c}
          onPress={() => router.push({ pathname: '/go/vikriti-quiz', params: { tier: nextVikriti ?? 'level1' } })}
        />

        {/* Always shown to signed-out visitors (Matt, Dec 14 2026), so a
            shared phone/tablet at a studio can be reset before handing it
            on. Hidden when signed in: it clears local results, and a
            signed-in account's history lives in Supabase, not here. */}
        {!user ? (
          <Pressable style={s.freshBtn} onPress={startFresh}>
            <Text style={[s.freshText, { color: c.textMuted }]}>
              {profile ? `Not ${profile.firstName}? ` : "Someone else's turn? "}
              <Text style={{ color: c.accent }}>Start fresh</Text>
            </Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  pageKicker: { fontFamily: 'Inter_600SemiBold', fontSize: 11, letterSpacing: 2, textTransform: 'uppercase', marginBottom: 10 },
  headline: { fontFamily: 'PlayfairDisplay_600SemiBold', fontSize: 30, lineHeight: 38, marginBottom: 8 },
  intro: { fontFamily: 'Inter_400Regular', fontSize: 14.5, lineHeight: 22, marginBottom: 24 },

  card: { borderRadius: 20, padding: 18, marginBottom: 12 },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  statusDot: { width: 16, height: 16, borderRadius: 8, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  kicker: { fontFamily: 'Inter_600SemiBold', fontSize: 10.5, letterSpacing: 1.4, textTransform: 'uppercase', flexShrink: 1 },
  doneText: { fontFamily: 'Inter_600SemiBold', fontSize: 12.5 },
  takePill: { paddingHorizontal: 14, paddingVertical: 5, borderRadius: 999 },
  takePillText: { color: '#FBF9F4', fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  cardTitle: { fontFamily: 'PlayfairDisplay_600SemiBold', fontSize: 22, lineHeight: 28 },
  cardSubtitle: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 19, marginTop: 4 },

  freshBtn: { alignSelf: 'center', paddingVertical: 14, marginTop: 8 },
  freshText: { fontFamily: 'Inter_400Regular', fontSize: 13.5 },
});
