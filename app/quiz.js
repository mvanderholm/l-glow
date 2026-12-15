import { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { quizQuestions as staticQuizQuestions } from '../data/content/quiz';
import { loadDoshaQuestions, refreshDoshaQuestions } from '../data/content/remote';
import { saveDoshaResult } from '../data/user/storage';
import { useTheme } from '../context/ThemeContext';
import BackButton, { smartBack } from '../components/BackButton';
import { useGuestRoute } from '../components/GuestMode';

const NONE = '__none__';
const NONE_LABEL = 'None of these feels right';

const SECTION_LABELS = {
  physical: 'The obvious stuff',
  physiological: 'How your body runs',
  psychological: 'How your mind runs',
};

export default function Quiz() {
  const { theme: { colors, spacing, radius, type } } = useTheme();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState([]); // array of {section, prompt, doshas, selectedLabels} per question
  const [picked, setPicked] = useState([]);   // in-progress option indices for the current multi-select question
  const [quizQuestions, setQuizQuestions] = useState(staticQuizQuestions);
  const styles = makeStyles(colors, spacing, radius);
  const { isGuest, to } = useGuestRoute();

  useEffect(() => {
    loadDoshaQuestions().then(setQuizQuestions);
    refreshDoshaQuestions().then(loadDoshaQuestions).then(setQuizQuestions);
  }, []);

  const q = quizQuestions[index];
  const progress = (index / quizQuestions.length) * 100;
  const sectionLabel = q?.section && SECTION_LABELS[q.section];

  async function finish(allAnswers) {
    const tally = allAnswers.flatMap(a => a.doshas).reduce((acc, d) => ({ ...acc, [d]: (acc[d] || 0) + 1 }), {});
    // Floor of 3 per dosha — caps the max single-dosha result at ~65%, ensures all three are always present
    const scores = { vata: (tally.vata || 0) + 3, pitta: (tally.pitta || 0) + 3, kapha: (tally.kapha || 0) + 3 };
    const primary = Object.entries(scores).sort((a, b) => b[1] - a[1])[0][0];
    const answerLog = allAnswers.map(({ section, prompt, selectedLabels }) => ({ section, prompt, selectedLabels }));
    await saveDoshaResult(primary, scores, answerLog);
    router.replace({
      pathname: to('/result'),
      params: { vata: scores.vata, pitta: scores.pitta, kapha: scores.kapha },
    });
  }

  function advance(doshasForQuestion, selectedLabels) {
    const next = [...answers, { section: q.section ?? null, prompt: q.prompt, doshas: doshasForQuestion, selectedLabels }];
    setPicked([]);
    if (index + 1 >= quizQuestions.length) {
      finish(next);
    } else {
      setAnswers(next);
      setIndex(index + 1);
    }
  }

  // Single-select still only ever holds one index — picking a new option
  // replaces it rather than toggling, since there's only one slot to fill.
  function toggleOption(i) {
    if (i === NONE) {
      setPicked(sel => (sel.includes(NONE) ? [] : [NONE]));
      return;
    }
    if (!q.multiSelect) {
      setPicked([i]);
      return;
    }
    setPicked(sel => {
      const withoutNone = sel.filter(x => x !== NONE);
      return withoutNone.includes(i)
        ? withoutNone.filter(x => x !== i)
        : [...withoutNone, i];
    });
  }

  function confirm() {
    if (picked.includes(NONE)) {
      advance([], [NONE_LABEL]);
    } else {
      const chosen = picked.map(i => q.options[i]);
      advance(chosen.map(o => o.dosha), chosen.map(o => o.label));
    }
  }

  function goBack() {
    if (index === 0) {
      smartBack(to('/'));
    } else {
      setAnswers(answers.slice(0, -1));
      setPicked([]);
      setIndex(index - 1);
    }
  }

  if (!q) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={colors.accent} /></SafeAreaView>;

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.progressBar}>
        <View style={[styles.progressFill, { width: `${progress}%` }]} />
      </View>
      <View style={[styles.topRow, { marginTop: spacing.md }]}>
        <BackButton onPress={goBack} color={colors.textMuted} style={{ marginLeft: -10 }} />
        <Text style={type.label}>
          Question {index + 1} of {quizQuestions.length}{sectionLabel ? ` · ${sectionLabel}` : ''}
        </Text>
      </View>
      <Text style={[type.h1, { marginTop: spacing.sm, marginBottom: spacing.sm }]}>{q.prompt}</Text>
      {index === 0 && !isGuest && (
        <Pressable
          style={{ marginBottom: spacing.lg }}
          onPress={() => router.push({ pathname: '/learn', params: { conceptId: 'doshas' } })}
        >
          <Text style={{ color: colors.accent, fontFamily: 'Inter_600SemiBold', fontSize: 13 }}>
            What's a dosha, anyway? →
          </Text>
        </Pressable>
      )}
      {q.multiSelect && (
        <Text style={[type.muted, { marginBottom: spacing.md }]}>Check everything that fits.</Text>
      )}

      {q.options.map((opt, i) => {
        const isSelected = picked.includes(i);
        return (
          <Pressable
            key={i}
            style={[styles.option, isSelected && styles.optionSelected]}
            onPress={() => toggleOption(i)}
          >
            <Text style={styles.optionText}>{opt.label}</Text>
          </Pressable>
        );
      })}

      <Pressable
        style={[
          styles.option,
          styles.noneOption,
          picked.includes(NONE) && styles.optionSelected,
        ]}
        onPress={() => toggleOption(NONE)}
      >
        <Text style={[styles.optionText, styles.noneOptionText]}>None of these feels right</Text>
      </Pressable>

      <Pressable
        style={[styles.continueBtn, picked.length === 0 && styles.continueBtnDisabled]}
        disabled={picked.length === 0}
        onPress={confirm}
      >
        <Text style={styles.continueBtnText}>Continue</Text>
      </Pressable>
    </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(colors, spacing, radius) {
return StyleSheet.create({
  container: { padding: spacing.lg },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  progressBar: { height: 4, backgroundColor: colors.surfaceAlt, borderRadius: radius.pill, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: colors.saffron },
  option: {
    backgroundColor: colors.surface,
    padding: spacing.lg,
    borderRadius: radius.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  optionSelected: {
    borderColor: colors.saffron,
    backgroundColor: colors.surfaceAlt,
  },
  optionText: { color: colors.text, fontSize: 16, lineHeight: 22 },
  noneOption: {
    borderStyle: 'dashed',
  },
  noneOptionText: { color: colors.textMuted, fontStyle: 'italic' },
  continueBtn: {
    marginTop: spacing.sm,
    backgroundColor: colors.accent,
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
    alignItems: 'center',
  },
  continueBtnDisabled: { opacity: 0.4 },
  continueBtnText: { color: '#FFFFFF', fontFamily: 'Inter_700Bold', fontSize: 16, letterSpacing: 1 },
});
}
