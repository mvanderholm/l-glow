import { useState, createContext, useContext } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { submitGuestProfile } from '../data/user/storage';

// Studio QR-code pages (Dec 2026). Thea hands out QR codes in yoga studios
// that open the quizzes at /go/..., no account required. The /go routes are
// thin re-exports of the real quiz/result screens (app/go/*.js), so content
// edits land in both places at once; each screen asks useGuestRoute() and,
// when it's on a /go page, keeps navigation inside /go and swaps its
// in-app "what's next" buttons for <GuestResultFooter />. The root layout
// also drops the bottom nav / web sidebar for these routes, so a stranger
// at a studio can't wander into the rest of the (pre-launch) app.
//
// Name + email are asked at the END, on the result (<GuestSaveCard />),
// not before the quiz — see submitGuestProfile() in data/user/storage.js
// for how results finished before that are held and then sent.

export function isGuestPath(pathname) {
  return pathname === '/go' || pathname.startsWith('/go/');
}

// `to('/result')` → '/go/result' on a guest page, '/result' otherwise.
// `to('/')` → '/go' (the guest landing page) on a guest page.
export function useGuestRoute() {
  const isGuest = isGuestPath(usePathname());
  const to = path => {
    if (!isGuest) return path;
    return path === '/' ? '/go' : `/go${path}`;
  };
  return { isGuest, to };
}

// The visitor's { firstName, email } for the /go section — loaded once by
// app/go/_layout.js and shared so the save card and the landing page's
// greeting / "Start fresh" stay in step.
// profile: undefined = still loading, null = none yet, object = set.
export const GuestProfileContext = createContext({ profile: undefined, setProfile: () => {} });
export function useGuestProfile() {
  return useContext(GuestProfileContext);
}

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// End-of-result name + email form. Before it's filled in: the form. After:
// a "saved under {email}" note. Hidden for signed-in visitors (their
// results already went to their account). Copy is DRAFT UI copy for Thea —
// especially "Thea will see your answers", a promise about their data.
export function GuestSaveCard() {
  const { theme: { colors: c } } = useTheme();
  const { user } = useAuth();
  const { profile, setProfile } = useGuestProfile();
  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  if (user || profile === undefined) return null;

  if (profile) {
    return (
      <View style={[s.card, { backgroundColor: c.surface, borderColor: c.border }]}>
        <Text style={[s.label, { color: c.textMuted }]}>Saved</Text>
        <Text style={[s.body, { color: c.text }]}>
          Your results are saved under {profile.email}. If you create a free L. Glow account with that same email, they'll be waiting for you there.
        </Text>
      </View>
    );
  }

  async function submit() {
    if (!firstName.trim()) { setError('What should we call you?'); return; }
    if (!EMAIL_RE.test(email.trim())) { setError("That email doesn't look quite right."); return; }
    setSaving(true);
    try {
      setProfile(await submitGuestProfile({ firstName, email }));
    } catch (err) {
      console.warn('Saving guest results failed:', err.message);
      setError("Couldn't save just now — give it another try.");
      setSaving(false);
    }
  }

  return (
    <View style={[s.card, { backgroundColor: c.surface, borderColor: c.border }]}>
      <Text style={[s.label, { color: c.textMuted }]}>Keep your results</Text>
      <Text style={[s.title, { color: c.text }]}>Want to keep these?</Text>
      <Text style={[s.body, { color: c.textMuted, marginBottom: 16 }]}>
        Leave your name and email and Thea will see your results. Make a free L. Glow account later with the same email and they'll be waiting for you.
      </Text>

      <TextInput
        style={[s.input, { backgroundColor: c.bg, borderColor: c.border, color: c.text }]}
        value={firstName}
        onChangeText={t => { setFirstName(t); setError(''); }}
        placeholder="First name"
        placeholderTextColor={c.textMuted}
        autoComplete="given-name"
        textContentType="givenName"
        returnKeyType="next"
        maxLength={100}
      />
      <TextInput
        style={[s.input, { backgroundColor: c.bg, borderColor: c.border, color: c.text }]}
        value={email}
        onChangeText={t => { setEmail(t); setError(''); }}
        placeholder="your@email.com"
        placeholderTextColor={c.textMuted}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="go"
        onSubmitEditing={submit}
        maxLength={254}
      />

      {error ? <Text style={[s.error, { color: c.terracotta }]}>{error}</Text> : null}

      <Pressable style={[s.saveBtn, { backgroundColor: c.accent }, saving && { opacity: 0.6 }]} onPress={submit} disabled={saving}>
        <Text style={s.saveBtnText}>{saving ? 'SAVING…' : 'SAVE MY RESULTS'}</Text>
      </Pressable>
    </View>
  );
}

// Replaces "See what's next" / "Return home" / the assessments checklist
// modal / the signup nudge on result screens when reached from /go.
export function GuestResultFooter({ retakeHref, retakeLabel = 'Retake' }) {
  const { theme: { colors: c, spacing } } = useTheme();
  const router = useRouter();

  return (
    <View style={{ marginTop: spacing.xl }}>
      <GuestSaveCard />

      {/* dismissTo, not replace: goes back to the /go list already in
          history instead of stacking a second copy of it on top. */}
      <Pressable style={[s.primaryBtn, { backgroundColor: c.accent }]} onPress={() => router.dismissTo('/go')}>
        <Text style={s.primaryBtnText}>Take another quiz</Text>
      </Pressable>

      {retakeHref ? (
        <Pressable style={s.linkBtn} onPress={() => router.replace(retakeHref)}>
          <Text style={[s.linkText, { color: c.textMuted }]}>{retakeLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 18, padding: 18, marginBottom: 16 },
  label: { fontFamily: 'Inter_600SemiBold', fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', marginBottom: 8 },
  title: { fontFamily: 'PlayfairDisplay_600SemiBold', fontSize: 22, lineHeight: 28, marginBottom: 6 },
  body: { fontFamily: 'Inter_400Regular', fontSize: 14.5, lineHeight: 22 },
  input: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 13, fontSize: 16, fontFamily: 'Inter_400Regular', marginBottom: 10 },
  error: { fontFamily: 'Inter_400Regular', fontSize: 14, lineHeight: 20, marginBottom: 8 },
  saveBtn: { borderRadius: 999, paddingVertical: 14, alignItems: 'center', marginTop: 4 },
  saveBtnText: { color: '#FBF9F4', fontFamily: 'Inter_600SemiBold', fontSize: 13.5, letterSpacing: 1.4 },
  primaryBtn: { paddingVertical: 14, borderRadius: 999, alignItems: 'center' },
  primaryBtnText: { color: '#FFFFFF', fontFamily: 'Inter_700Bold', fontSize: 15, letterSpacing: 0.5 },
  linkBtn: { alignSelf: 'center', paddingVertical: 10, marginTop: 4 },
  linkText: { fontFamily: 'Inter_400Regular', fontSize: 13.5 },
});
