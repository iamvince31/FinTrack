import React, { useState, useEffect } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  Switch, Platform, Alert, TextInput
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CURRENCIES, useCurrency } from "../utils/CurrencyContext";
import { COLORS, GRADIENTS } from "../utils/theme";
import {
  requestNotificationPermission,
  scheduleDailyReminder,
  cancelDailyReminder,
  getDailyReminderStatus,
} from "../utils/notifications";

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const { currency, setCurrency, format } = useCurrency();

  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderHour, setReminderHour] = useState('20');
  const [reminderMinute, setReminderMinute] = useState('00');
  const [permissionGranted, setPermissionGranted] = useState(false);

  useEffect(() => {
    (async () => {
      const granted = await requestNotificationPermission();
      setPermissionGranted(granted);
      if (granted) {
        const existing = await getDailyReminderStatus();
        setReminderEnabled(!!existing);
      }
    })();
  }, []);

  const handleReminderToggle = async (val) => {
    if (val) {
      const granted = await requestNotificationPermission();
      if (!granted) {
        Alert.alert('Permission Required', 'Please enable notifications in your device settings.');
        return;
      }
      const h = parseInt(reminderHour) || 20;
      const m = parseInt(reminderMinute) || 0;
      const ok = await scheduleDailyReminder(h, m);
      if (ok) setReminderEnabled(true);
    } else {
      await cancelDailyReminder();
      setReminderEnabled(false);
    }
  };

  const handleSaveReminder = async () => {
    if (!reminderEnabled) return;
    const h = Math.min(Math.max(parseInt(reminderHour) || 20, 0), 23);
    const m = Math.min(Math.max(parseInt(reminderMinute) || 0, 0), 59);
    await scheduleDailyReminder(h, m);
    Alert.alert('Saved', `Daily reminder set for ${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: Math.max(insets.top, 12) + 8, paddingBottom: 90 + insets.bottom }
      ]}
    >
      <LinearGradient colors={GRADIENTS.settings} style={styles.hero}>
        <Text style={styles.heroTitle}>Settings</Text>
        <Text style={styles.heroSubtitle}>Customize your experience</Text>
      </LinearGradient>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Currency</Text>
        <Text style={styles.sectionSub}>Amounts display in the selected currency symbol.</Text>
        <View style={styles.previewBox}>
          <Text style={styles.previewLabel}>Preview</Text>
          <Text style={styles.previewAmount}>{format(12345.67)}</Text>
        </View>
        {CURRENCIES.map(c => (
          <TouchableOpacity
            key={c.code}
            style={[styles.currencyRow, currency.code === c.code && styles.currencyRowActive]}
            onPress={() => setCurrency(c.code)}
            activeOpacity={0.7}
          >
            <View style={styles.currencyLeft}>
              <Text style={styles.currencySymbol}>{c.symbol}</Text>
              <View>
                <Text style={styles.currencyCode}>{c.code}</Text>
                <Text style={styles.currencyLabel}>{c.label}</Text>
              </View>
            </View>
            {currency.code === c.code && (
              <Ionicons name="checkmark-circle" size={22} color={COLORS.primary} />
            )}
          </TouchableOpacity>
        ))}
      </View>

      <View style={[styles.card, { marginTop: 16 }]}>
        <Text style={styles.sectionTitle}>Notifications</Text>
        <Text style={styles.sectionSub}>Get reminded to log your expenses daily.</Text>

        <View style={notifStyles.row}>
          <View style={{ flex: 1 }}>
            <Text style={notifStyles.label}>Daily Reminder</Text>
            <Text style={notifStyles.hint}>Reminds you to log expenses each day</Text>
          </View>
          <Switch
            value={reminderEnabled}
            onValueChange={handleReminderToggle}
            trackColor={{ false: COLORS.progressBg, true: COLORS.primaryLight }}
            thumbColor={reminderEnabled ? COLORS.primary : COLORS.textMuted}
          />
        </View>

        {reminderEnabled && (
          <View style={notifStyles.timeRow}>
            <Text style={notifStyles.timeLabel}>Reminder Time</Text>
            <View style={notifStyles.timeInputs}>
              <TextInput
                style={notifStyles.timeInput}
                value={reminderHour}
                onChangeText={setReminderHour}
                keyboardType="numeric"
                maxLength={2}
                placeholder="20"
                placeholderTextColor={COLORS.textMuted}
              />
              <Text style={notifStyles.timeSep}>:</Text>
              <TextInput
                style={notifStyles.timeInput}
                value={reminderMinute}
                onChangeText={setReminderMinute}
                keyboardType="numeric"
                maxLength={2}
                placeholder="00"
                placeholderTextColor={COLORS.textMuted}
              />
            </View>
            <TouchableOpacity style={notifStyles.saveBtn} onPress={handleSaveReminder}>
              <Text style={notifStyles.saveBtnText}>Save Time</Text>
            </TouchableOpacity>
          </View>
        )}

      </View>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { paddingHorizontal: 16 },
  hero: { borderRadius: 20, padding: 28, alignItems: 'center', marginBottom: 20, marginTop: 10 },
  heroTitle: { color: COLORS.white, fontSize: 26, fontWeight: 'bold' },
  heroSubtitle: { color: COLORS.textMuted, fontSize: 14, marginTop: 4 },
  card: { backgroundColor: COLORS.card, borderRadius: 20, padding: 20, elevation: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 6 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: COLORS.secondary, marginBottom: 4 },
  sectionSub: { fontSize: 13, color: COLORS.textMuted, marginBottom: 16 },
  previewBox: { backgroundColor: COLORS.inputBg, borderRadius: 14, padding: 16, alignItems: 'center', marginBottom: 16 },
  previewLabel: { fontSize: 12, color: COLORS.textMuted, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  previewAmount: { fontSize: 32, fontWeight: '800', color: COLORS.secondary, marginTop: 4 },
  currencyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, paddingHorizontal: 12, borderRadius: 14, marginBottom: 6, backgroundColor: COLORS.inputBg },
  currencyRowActive: { backgroundColor: COLORS.primaryFaint, borderWidth: 1.5, borderColor: COLORS.primary },
  currencyLeft: { flexDirection: 'row', alignItems: 'center' },
  currencySymbol: { fontSize: 22, fontWeight: '800', color: COLORS.secondary, width: 40, textAlign: 'center', marginRight: 12 },
  currencyCode: { fontSize: 15, fontWeight: '700', color: COLORS.secondary },
  currencyLabel: { fontSize: 12, color: COLORS.textMuted, marginTop: 1 },
});

const notifStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.border, marginBottom: 4 },
  label: { fontSize: 15, fontWeight: '600', color: COLORS.secondary },
  hint: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  timeRow: { backgroundColor: COLORS.inputBg, borderRadius: 14, padding: 14, marginTop: 10 },
  timeLabel: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.5 },
  timeInputs: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  timeInput: { backgroundColor: COLORS.card, borderRadius: 10, padding: 12, fontSize: 20, fontWeight: '700', color: COLORS.secondary, width: 60, textAlign: 'center' },
  timeSep: { fontSize: 24, fontWeight: '800', color: COLORS.secondary, marginHorizontal: 8 },
  saveBtn: { backgroundColor: COLORS.primary, borderRadius: 12, padding: 12, alignItems: 'center' },
  saveBtnText: { color: COLORS.white, fontWeight: '700', fontSize: 14 },
});
