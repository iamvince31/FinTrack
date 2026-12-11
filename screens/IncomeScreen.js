import React, { useState, useEffect, useCallback } from "react";
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  Alert, FlatList, KeyboardAvoidingView, Platform, Switch
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useIsFocused } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Picker } from "@react-native-picker/picker";
import { loadIncome, addIncome, deleteIncomeById, loadCategories } from "../utils/storage";
import { COLORS, GRADIENTS, CURRENCY_SYMBOL, formatCurrency } from "../utils/theme";

const INCOME_CATEGORIES = [
  { key: 'salary', label: 'Salary', emoji: '💼' },
  { key: 'freelance', label: 'Freelance', emoji: '💻' },
  { key: 'business', label: 'Business', emoji: '🏢' },
  { key: 'investment', label: 'Investment', emoji: '📈' },
  { key: 'gift', label: 'Gift', emoji: '🎁' },
  { key: 'other_income', label: 'Other', emoji: '💰' },
];

const IncomeItem = React.memo(({ item, onDelete }) => {
  const cat = INCOME_CATEGORIES.find(c => c.key === item.category) || { label: item.category, emoji: '💰' };
  return (
    <View style={styles.historyItem}>
      <View style={styles.historyLeft}>
        <View style={styles.iconCircle}>
          <Text style={{ fontSize: 18 }}>{cat.emoji}</Text>
        </View>
        <View>
          <Text style={styles.historyCategory}>{cat.label.toUpperCase()}</Text>
          <Text style={styles.historyNote}>{item.note}</Text>
          <Text style={styles.historyDate}>
            {new Date(item.date).toLocaleDateString()}
            {item.recurring ? '  🔁 Recurring' : ''}
          </Text>
        </View>
      </View>
      <View style={styles.historyRight}>
        <Text style={styles.historyAmount}>+{formatCurrency(item.amount)}</Text>
        <TouchableOpacity onPress={() => onDelete(item.id)} style={styles.deleteBtn}>
          <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
        </TouchableOpacity>
      </View>
    </View>
  );
});

export default function IncomeScreen() {
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const [category, setCategory] = useState("salary");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [recurring, setRecurring] = useState(false);
  const [allIncome, setAllIncome] = useState([]);

  useEffect(() => {
    if (isFocused) fetchData();
  }, [isFocused]);

  const fetchData = useCallback(() => {
    setAllIncome(loadIncome());
  }, []);

  const totalThisMonth = React.useMemo(() => {
    const now = new Date();
    return allIncome
      .filter(i => {
        const d = new Date(i.date);
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      })
      .reduce((sum, i) => sum + i.amount, 0);
  }, [allIncome]);

  const handleAdd = useCallback(() => {
    const parsed = parseFloat(amount.replace(/,/g, '').trim());
    if (!category || !Number.isFinite(parsed) || parsed <= 0) {
      Alert.alert("Error", "Please select a category and enter a valid amount.");
      return;
    }
    const entry = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      category,
      amount: parsed,
      note: note.trim() || "No description",
      date: new Date().toISOString(),
      recurring,
    };
    addIncome(entry);
    setAllIncome(prev => [entry, ...prev]);
    setAmount(""); setNote(""); setRecurring(false);
  }, [category, amount, note, recurring]);

  const handleDelete = useCallback((id) => {
    Alert.alert("Delete", "Remove this income record?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete", style: "destructive",
        onPress: () => {
          deleteIncomeById(id);
          setAllIncome(prev => prev.filter(i => i.id !== id));
        }
      }
    ]);
  }, []);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: COLORS.background }}>
      <FlatList
        data={allIncome}
        keyExtractor={item => item.id}
        renderItem={({ item }) => <IncomeItem item={item} onDelete={handleDelete} />}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.container,
          { paddingTop: Math.max(insets.top, 12) + 8, paddingBottom: 90 + insets.bottom }
        ]}
        ListHeaderComponent={
          <>
            <LinearGradient colors={GRADIENTS.income} style={styles.hero}>
              <Text style={styles.heroTitle}>Income Tracker</Text>
              <Text style={styles.heroSubtitle}>This month's income</Text>
              <Text style={styles.heroAmount}>{formatCurrency(totalThisMonth)}</Text>
            </LinearGradient>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Add Income</Text>
              <View style={styles.pickerWrapper}>
                <Picker
                  selectedValue={category}
                  onValueChange={setCategory}
                  itemStyle={Platform.OS === "ios" ? { height: 110, fontSize: 16 } : undefined}
                >
                  {INCOME_CATEGORIES.map(cat => (
                    <Picker.Item key={cat.key} label={`${cat.emoji} ${cat.label}`} value={cat.key} />
                  ))}
                </Picker>
              </View>
              <TextInput
                placeholder={`Amount (${CURRENCY_SYMBOL})`}
                keyboardType="numeric"
                value={amount}
                onChangeText={setAmount}
                style={styles.input}
                placeholderTextColor={COLORS.textMuted}
              />
              <TextInput
                placeholder="Note (e.g. Monthly salary)"
                value={note}
                onChangeText={setNote}
                style={styles.input}
                placeholderTextColor={COLORS.textMuted}
              />
              <View style={styles.recurringRow}>
                <View>
                  <Text style={styles.recurringLabel}>Recurring Income</Text>
                  <Text style={styles.recurringHint}>Mark if this repeats monthly</Text>
                </View>
                <Switch
                  value={recurring}
                  onValueChange={setRecurring}
                  trackColor={{ false: COLORS.progressBg, true: COLORS.primaryLight }}
                  thumbColor={recurring ? COLORS.primary : COLORS.textMuted}
                />
              </View>
              <TouchableOpacity style={styles.button} onPress={handleAdd} activeOpacity={0.8}>
                <Ionicons name="add-circle-outline" size={20} color={COLORS.white} style={{ marginRight: 8 }} />
                <Text style={styles.buttonText}>Add Income</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.recentTitle}>Income History</Text>
          </>
        }
        ListEmptyComponent={
          <Text style={styles.emptyText}>No income recorded yet.</Text>
        }
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, backgroundColor: COLORS.background },
  hero: { borderRadius: 20, padding: 24, marginBottom: 20, marginTop: 10, alignItems: 'center' },
  heroTitle: { color: COLORS.white, fontSize: 26, fontWeight: "bold" },
  heroSubtitle: { color: COLORS.primaryFaint, fontSize: 14, marginTop: 4 },
  heroAmount: { color: COLORS.white, fontSize: 36, fontWeight: '800', marginTop: 10 },
  card: { backgroundColor: COLORS.card, borderRadius: 20, padding: 20, elevation: 4, marginBottom: 25, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8 },
  cardTitle: { fontSize: 20, fontWeight: "700", marginBottom: 12, color: COLORS.secondary },
  pickerWrapper: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, marginBottom: 10 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, padding: 12, marginBottom: 10, fontSize: 15, color: COLORS.textPrimary },
  recurringRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: COLORS.inputBg, borderRadius: 12, padding: 14, marginBottom: 12 },
  recurringLabel: { fontSize: 15, fontWeight: '600', color: COLORS.secondary },
  recurringHint: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  button: { backgroundColor: COLORS.primary, padding: 16, borderRadius: 30, alignItems: "center", flexDirection: 'row', justifyContent: 'center' },
  buttonText: { color: COLORS.white, fontWeight: "700", fontSize: 16 },
  recentTitle: { fontSize: 20, fontWeight: "700", marginBottom: 15, color: COLORS.secondary },
  historyItem: { backgroundColor: COLORS.card, padding: 15, borderRadius: 18, flexDirection: "row", justifyContent: "space-between", marginBottom: 10, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4 },
  historyLeft: { flexDirection: "row", alignItems: "center", flex: 1 },
  iconCircle: { width: 42, height: 42, borderRadius: 21, backgroundColor: COLORS.inputBg, justifyContent: "center", alignItems: "center", marginRight: 12 },
  historyCategory: { fontWeight: "bold", fontSize: 13, color: COLORS.secondary },
  historyNote: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  historyDate: { color: COLORS.textMuted, fontSize: 10, marginTop: 2 },
  historyRight: { alignItems: 'flex-end', justifyContent: 'center' },
  historyAmount: { color: COLORS.primary, fontWeight: "bold", fontSize: 15 },
  deleteBtn: { marginTop: 5, padding: 5 },
  emptyText: { textAlign: 'center', color: COLORS.textMuted, marginTop: 20, fontSize: 14 },
});
