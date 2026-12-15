import { useState, useEffect } from 'react';
import { Stack } from 'expo-router';
import { useTheme } from '../../context/ThemeContext';
import { loadGuestProfile, setGuestCapture } from '../../data/user/storage';
import { GuestProfileContext } from '../../components/GuestMode';

// /go — the studio QR-code section (Dec 2026, see components/GuestMode.js).
// No gate: a QR code opens straight into a quiz. Name + email are asked at
// the end, on the result (GuestSaveCard). While any /go page is mounted,
// results finished before that are queued locally (setGuestCapture) so
// they can be sent once the visitor fills the form in.

export default function GuestLayout() {
  const { theme: { colors: c } } = useTheme();
  const [profile, setProfile] = useState(undefined);

  useEffect(() => {
    setGuestCapture(true);
    loadGuestProfile().then(setProfile);
    return () => setGuestCapture(false);
  }, []);

  return (
    <GuestProfileContext.Provider value={{ profile, setProfile }}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }} />
    </GuestProfileContext.Provider>
  );
}
