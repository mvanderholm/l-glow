import { View, Text, StyleSheet, Pressable, ScrollView, ActivityIndicator } from 'react-native';
import { useState, useEffect } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { card } from '../../theme/index';
import { supabase } from '../../config/supabase';

// Studio Visitors — quizzes taken on the /go/... QR-code pages by people
// without an account (Dec 2026; see components/GuestMode.js and migration
// 20261214000000_guest_submissions.sql). Grouped by email, newest visitor
// first. Rows stay here after the visitor signs up and their results are
// claimed into their account — "Has an account" marks those, and from then
// on the account's own consent setting governs the Clients view.
//
// RLS: only practitioners can select from guest_submissions (via
// public.is_practitioner()), and this screen is already behind the
// practitioner gate in ./_layout.js.

const KIND_LABELS = {
  dosha_results: 'Dosha Quiz',
  guna_results: 'Guna Quiz',
  agni_results: 'Agni Quiz',
  tongue_checks: 'Tongue Check',
  prakriti_responses: 'Prakriti',
  vikriti_responses: 'Vikriti',
};
const TIER_LABELS = {
  foundation: 'Foundation', level1: 'Level 1', level2: 'Level 2', level3: 'Level 3',
};

function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

function pctLine(parts) {
  const total = parts.reduce((sum, [, v]) => sum + (Number(v) || 0), 0) || 1;
  return parts.map(([label, v]) => `${label} ${Math.round(((Number(v) || 0) / total) * 100)}%`).join(' · ');
}

function summarize(kind, p) {
  switch (kind) {
    case 'dosha_results':
      return `${cap(p.dosha)} dominant — ${pctLine([['Vata', p.vata_score], ['Pitta', p.pitta_score], ['Kapha', p.kapha_score]])}`;
    case 'guna_results':
      return `${cap(p.dominant)} dominant — ${pctLine([['Sattva', p.sattva_score], ['Rajas', p.rajas_score], ['Tamas', p.tamas_score]])}`;
    case 'agni_results':
      return `${cap(p.agni_type)} — sama ${p.sama_count ?? 0}, vishama ${p.vishama_count ?? 0}, tikshna ${p.tikshna_count ?? 0}, manda ${p.manda_count ?? 0}`;
    case 'tongue_checks':
      return [cap(p.reading), p.shape, p.size, p.color, p.coating && `${p.coating} coating`].filter(Boolean).join(' · ');
    case 'prakriti_responses':
    case 'vikriti_responses':
      return `${TIER_LABELS[p.tier] ?? p.tier} — ${(p.answers ?? []).filter(a => !a.skipped).length} answered`;
    default:
      return '';
  }
}

function answerValue(a) {
  if (a.skipped) return 'Skipped';
  if (a.freeText !== undefined) return a.freeText || '—';
  return (a.selectedLabels ?? []).join(', ') || '—';
}

function formatDate(iso) {
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

function Submission({ sub, colors: c }) {
  const [open, setOpen] = useState(false);
  const answers = Array.isArray(sub.payload?.answers) ? sub.payload.answers : null;
  return (
    <View style={[s.sub, { borderTopColor: c.border }]}>
      <View style={s.subTop}>
        <Text style={[s.kind, { color: c.text }]}>{KIND_LABELS[sub.kind] ?? sub.kind}</Text>
        <Text style={[s.timestamp, { color: c.textMuted }]}>{formatDate(sub.created_at)}</Text>
      </View>
      <Text style={[s.summary, { color: c.textMuted }]}>{summarize(sub.kind, sub.payload ?? {})}</Text>
      {answers?.length ? (
        <Pressable onPress={() => setOpen(o => !o)} hitSlop={6}>
          <Text style={[s.toggle, { color: c.accent }]}>{open ? 'Hide answers' : 'Show answers'}</Text>
        </Pressable>
      ) : null}
      {open && answers?.map((a, i) => (
        <View key={i} style={{ marginTop: 8 }}>
          <Text style={[s.prompt, { color: c.textMuted }]}>{a.prompt}</Text>
          <Text style={[s.answer, { color: c.text }]}>{answerValue(a)}</Text>
          {a.comment ? <Text style={[s.prompt, { color: c.textMuted, fontStyle: 'italic' }]}>"{a.comment}"</Text> : null}
        </View>
      ))}
    </View>
  );
}

export default function StudioVisitors() {
  const { theme: { colors: c } } = useTheme();
  const [visitors, setVisitors] = useState(null); // null = loading
  const [error, setError] = useState(null);
  const [expanded, setExpanded] = useState({});

  useEffect(() => { load(); }, []);

  async function load() {
    const { data, error: loadError } = await supabase
      .from('guest_submissions')
      .select('id, kind, email, first_name, payload, created_at, claimed_by')
      .order('created_at', { ascending: false });
    if (loadError) { setError(loadError.message); return; }

    // Newest-first, so the first row seen per email is that visitor's most
    // recent activity — Map insertion order keeps visitors sorted by it.
    const byEmail = new Map();
    for (const row of data ?? []) {
      if (!byEmail.has(row.email)) {
        byEmail.set(row.email, { email: row.email, firstName: row.first_name, latest: row.created_at, hasAccount: false, subs: [] });
      }
      const v = byEmail.get(row.email);
      v.subs.push(row);
      if (!v.firstName && row.first_name) v.firstName = row.first_name;
      if (row.claimed_by) v.hasAccount = true;
    }
    setVisitors([...byEmail.values()]);
  }

  if (error) {
    return <View style={s.centerPad}><Text style={[s.emptyText, { color: c.textMuted }]}>Couldn't load studio visitors — {error}</Text></View>;
  }
  if (!visitors) {
    return <View style={s.centerPad}><ActivityIndicator color={c.accent} /></View>;
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }} showsVerticalScrollIndicator={false}>
      <Text style={[s.title, { color: c.text, marginBottom: 4 }]}>Studio Visitors</Text>
      <Text style={[s.subtitle, { color: c.textMuted, marginBottom: 20 }]}>
        Quizzes taken from the QR-code pages, without an account. If someone later signs up with the same email, their results move into their account automatically.
      </Text>

      {visitors.length === 0 ? (
        <Text style={[s.subtitle, { color: c.textMuted }]}>No studio visitors yet.</Text>
      ) : (
        visitors.map(v => {
          const isOpen = !!expanded[v.email];
          return (
            <View key={v.email} style={[s.row, { backgroundColor: c.surface, ...card }]}>
              <Pressable onPress={() => setExpanded(e => ({ ...e, [v.email]: !e[v.email] }))}>
                <View style={s.rowTop}>
                  <Text style={[s.name, { color: c.text }]} numberOfLines={1}>{v.firstName || v.email}</Text>
                  <Text style={[s.timestamp, { color: c.textMuted }]}>{formatDate(v.latest)}</Text>
                </View>
                <Text style={[s.preview, { color: c.textMuted }]} numberOfLines={1}>
                  {v.email} · {v.subs.length} {v.subs.length === 1 ? 'quiz' : 'quizzes'}
                  {v.hasAccount ? ' · Has an account' : ''}
                </Text>
              </Pressable>
              {isOpen && v.subs.map(sub => <Submission key={sub.id} sub={sub} colors={c} />)}
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  centerPad: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  emptyText: { fontFamily: 'Inter_400Regular', fontSize: 15, lineHeight: 22, textAlign: 'center' },
  title: { fontFamily: 'PlayfairDisplay_600SemiBold', fontSize: 22 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 13.5, lineHeight: 19 },

  row: { borderRadius: 14, padding: 14, marginBottom: 8 },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, marginBottom: 3 },
  name: { fontFamily: 'Inter_600SemiBold', fontSize: 14.5, flexShrink: 1 },
  timestamp: { fontFamily: 'Inter_400Regular', fontSize: 11.5, flexShrink: 0 },
  preview: { fontFamily: 'Inter_400Regular', fontSize: 13 },

  sub: { borderTopWidth: StyleSheet.hairlineWidth, marginTop: 12, paddingTop: 12 },
  subTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 },
  kind: { fontFamily: 'Inter_600SemiBold', fontSize: 13.5 },
  summary: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 19, marginTop: 3 },
  toggle: { fontFamily: 'Inter_600SemiBold', fontSize: 12.5, marginTop: 6 },
  prompt: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 17 },
  answer: { fontFamily: 'Inter_500Medium', fontSize: 13, lineHeight: 19 },
});
