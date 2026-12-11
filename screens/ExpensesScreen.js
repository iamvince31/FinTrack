import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  Alert, FlatList, KeyboardAvoidingView, Platform, Switch, Modal, ScrollView
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Picker } from "@react-native-picker/picker";
import { Ionicons } from "@expo/vector-icons";
import { useIsFocused } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  loadExpenses, addExpense, deleteExpenseById, updateExpenseById,
  loadCategories, getCategoryMeta,
  addRecurringExpense, loadRecurringExpenses, deleteRecurringExpense
} from "../utils/storage";
import { COLORS, GRADIENTS, CURRENCY_SYMBOL, formatCurrency } from "../utils/theme";

const DATE_FILTERS = ["All Time", "This Month", "Last Month"];

const ExpenseItem = React.memo(({ item, onDelete, onEdit, getMeta }) => {
  const { label, emoji } = getMeta(item.category);
  return (
    <TouchableOpacity style={styles.historyItem} onPress={() => onEdit(item)} activeOpacity={0.7}>
      <View style={styles.historyLeft}>
        <View style={styles.iconCircle}><Text style={{ fontSize: 18 }}>{emoji}</Text></View>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={styles.historyCategory}>{label.toUpperCase()}</Text>
            {item.recurring ? <Text style={styles.recurringBadge}>🔁</Text> : null}
          </View>
          <Text style={styles.historyNote} numberOfLines={1}>{item.note}</Text>
          <Text style={styles.historyDate}>{new Date(item.date).toLocaleDateString()}</Text>
        </View>
      </View>
      <View style={styles.historyRight}>
        <Text style={styles.historyAmount}>-{formatCurrency(item.amount)}</Text>
        <TouchableOpacity onPress={() => onDelete(item.id)} style={styles.deleteBtn}>
          <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
});

export default function ExpensesScreen() {
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();

  // Add form
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurringDay, setRecurringDay] = useState("1");

  // Data
  const [allExpenses, setAllExpenses] = useState([]);
  const [categories, setCategories] = useState([]);

  // Search & filter
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("This Month");
  const [showFilters, setShowFilters] = useState(false);

  // Edit modal
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [editCategory, setEditCategory] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editNote, setEditNote] = useState("");

  useEffect(() => {
    if (isFocused) fetchData();
  }, [isFocused]);

  const fetchData = useCallback(() => {
    setAllExpenses(loadExpenses());
    setCategories(loadCategories());
  }, []);

  const getMeta = useCallback((catKey) => getCategoryMeta(catKey, categories), [categories]);

  const activeCategories = useMemo(() => categories.filter(c => c.active), [categories]);

  // Filtered expenses
  const filteredExpenses = useMemo(() => {
    let result = [...allExpenses];
    const now = new Date();

    // Date filter
    if (dateFilter === "This Month") {
      result = result.filter(e => {
        const d = new Date(e.date);
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      });
    } else if (dateFilter === "Last Month") {
      const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      result = result.filter(e => {
        const d = new Date(e.date);
        return d.getMonth() === lastMonth.getMonth() && d.getFullYear() === lastMonth.getFullYear();
      });
    }

    // Category filter
    if (categoryFilter !== "all") {
      result = result.filter(e => e.category === categoryFilter);
    }

    // Search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(e => {
        const { label } = getMeta(e.category);
        return (
          (e.note || "").toLowerCase().includes(q) ||
          label.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q)
        );
      });
    }

    return result;
  }, [allExpenses, dateFilter, categoryFilter, searchQuery, getMeta]);

  const filteredTotal = useMemo(
    () => filteredExpenses.reduce((sum, e) => sum + e.amount, 0),
    [filteredExpenses]
  );

  const handleAddExpense = useCallback(() => {
    const cleanedAmount = amount.replace(/,/g, '').trim();
    const parsedAmount = Number(cleanedAmount);
    if (!category || !cleanedAmount || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      Alert.alert("Error", "Please select a category and enter a valid positive amount.");
      return;
    }
    const newExpense = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      category: category.toLowerCase(),
      amount: parsedAmount,
      note: note.trim() || "No description",
      date: new Date().toISOString(),
      recurring: isRecurring ? 1 : 0,
    };
    addExpense(newExpense);

    if (isRecurring) {
      const day = parseInt(recurringDay) || 1;
      addRecurringExpense({
        id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        category: category.toLowerCase(),
        amount: parsedAmount,
        note: note.trim() || "No description",
        day_of_month: Math.min(Math.max(day, 1), 28),
        last_logged: null,
      });
    }

    setAllExpenses(prev => [newExpense, ...prev]);
    setCategory(""); setAmount(""); setNote(""); setIsRecurring(false); setRecurringDay("1");
  }, [category, amount, note, isRecurring, recurringDay]);

  const handleDeleteExpense = useCallback((id) => {
    Alert.alert("Delete", "Remove this expense?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete", style: "destructive",
        onPress: () => {
          deleteExpenseById(id);
          setAllExpenses(prev => prev.filter(item => item.id !== id));
        }
      }
    ]);
  }, []);

  const openEditModal = useCallback((expense) => {
    setEditingExpense(expense);
    setEditCategory(expense.category);
    setEditAmount(String(expense.amount));
    setEditNote(expense.note);
    setEditModalVisible(true);
  }, []);

  const handleSaveEdit = useCallback(() => {
    const parsed = parseFloat(editAmount.replace(/,/g, '').trim());
    if (!editCategory || !Number.isFinite(parsed) || parsed <= 0) {
      Alert.alert("Error", "Please enter a valid category and amount.");
      return;
    }
    const updated = {
      category: editCategory.toLowerCase(),
      amount: parsed,
      note: editNote.trim() || "No description",
      recurring: editingExpense.recurring,
    };
    updateExpenseById(editingExpense.id, updated);
    setAllExpenses(prev =>
      prev.map(e => e.id === editingExpense.id ? { ...e, ...updated } : e)
    );
    setEditModalVisible(false);
    setEditingExpense(null);
  }, [editCategory, editAmount, editNote, editingExpense]);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: COLORS.background }}>
      <FlatList
        data={filteredExpenses}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <ExpenseItem item={item} onDelete={handleDeleteExpense} onEdit={openEditModal} getMeta={getMeta} />
        )}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={5}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.container,
          { paddingTop: Math.max(insets.top, 12) + 8, paddingBottom: 90 + insets.bottom }
        ]}
        ListHeaderComponent={
          <>
            <LinearGradient colors={GRADIENTS.expenses} style={styles.hero}>
              <Text style={styles.heroTitle}>Track Your Spending</Text>
              <Text style={styles.heroSubtitle}>Stay on budget with smart expense tracking</Text>
            </LinearGradient>

            {/* Add Expense Card */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Add Expense</Text>
              <View style={styles.pickerWrapper}>
                <Picker
                  selectedValue={category}
                  onValueChange={setCategory}
                  itemStyle={Platform.OS === "ios" ? { height: 110, fontSize: 16 } : undefined}
                >
                  <Picker.Item label="Select category" value="" />
                  {activeCategories.map(cat => (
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
                placeholder="Note"
                value={note}
                onChangeText={setNote}
                style={styles.input}
                placeholderTextColor={COLORS.textMuted}
              />
              {/* Recurring toggle */}
              <View style={styles.recurringRow}>
                <View>
                  <Text style={styles.recurringLabel}>Recurring Expense</Text>
                  <Text style={styles.recurringHint}>Auto-logs on the same day each month</Text>
                </View>
                <Switch
                  value={isRecurring}
                  onValueChange={setIsRecurring}
                  trackColor={{ false: COLORS.progressBg, true: COLORS.dangerLight }}
                  thumbColor={isRecurring ? COLORS.danger : COLORS.textMuted}
                />
              </View>
              {isRecurring && (
                <TextInput
                  placeholder="Day of month (1–28)"
                  keyboardType="numeric"
                  value={recurringDay}
                  onChangeText={setRecurringDay}
                  style={[styles.input, { marginTop: 0 }]}
                  placeholderTextColor={COLORS.textMuted}
                />
              )}
              <TouchableOpacity style={styles.button} onPress={handleAddExpense} activeOpacity={0.8}>
                <Ionicons name="add-circle-outline" size={20} color={COLORS.white} style={{ marginRight: 8 }} />
                <Text style={styles.buttonText}>Add Expense</Text>
              </TouchableOpacity>
            </View>

            {/* Search & Filter */}
            <View style={styles.searchRow}>
              <View style={styles.searchBox}>
                <Ionicons name="search-outline" size={18} color={COLORS.textMuted} style={{ marginRight: 8 }} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search expenses..."
                  placeholderTextColor={COLORS.textMuted}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
                {searchQuery.length > 0 && (
                  <TouchableOpacity onPress={() => setSearchQuery("")}>
                    <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
                  </TouchableOpacity>
                )}
              </View>
              <TouchableOpacity
                style={[styles.filterToggleBtn, showFilters && { backgroundColor: COLORS.secondary }]}
                onPress={() => setShowFilters(v => !v)}
              >
                <Ionicons name="options-outline" size={20} color={showFilters ? COLORS.white : COLORS.secondary} />
              </TouchableOpacity>
            </View>

            {showFilters && (
              <View style={styles.filterPanel}>
                <Text style={styles.filterLabel}>Date Range</Text>
                <View style={styles.filterChips}>
                  {DATE_FILTERS.map(f => (
                    <TouchableOpacity
                      key={f}
                      style={[styles.chip, dateFilter === f && styles.chipActive]}
                      onPress={() => setDateFilter(f)}
                    >
                      <Text style={[styles.chipText, dateFilter === f && styles.chipTextActive]}>{f}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <Text style={[styles.filterLabel, { marginTop: 10 }]}>Category</Text>
                <View style={styles.filterChips}>
                  <TouchableOpacity
                    style={[styles.chip, categoryFilter === "all" && styles.chipActive]}
                    onPress={() => setCategoryFilter("all")}
                  >
                    <Text style={[styles.chipText, categoryFilter === "all" && styles.chipTextActive]}>All</Text>
                  </TouchableOpacity>
                  {activeCategories.map(cat => (
                    <TouchableOpacity
                      key={cat.key}
                      style={[styles.chip, categoryFilter === cat.key && styles.chipActive]}
                      onPress={() => setCategoryFilter(cat.key)}
                    >
                      <Text style={[styles.chipText, categoryFilter === cat.key && styles.chipTextActive]}>
                        {cat.emoji} {cat.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            <View style={styles.resultsSummary}>
              <Text style={styles.recentTitle}>
                {filteredExpenses.length} transaction{filteredExpenses.length !== 1 ? 's' : ''}
              </Text>
              <Text style={styles.resultTotal}>{formatCurrency(filteredTotal)}</Text>
            </View>
          </>
        }
        ListEmptyComponent={
          <Text style={styles.emptyText}>No expenses found.</Text>
        }
      />

      {/* Edit Modal */}
      <Modal visible={editModalVisible} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Expense</Text>
              <TouchableOpacity onPress={() => setEditModalVisible(false)}>
                <Ionicons name="close-circle" size={28} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalLabel}>Category</Text>
            <View style={styles.pickerWrapper}>
              <Picker
                selectedValue={editCategory}
                onValueChange={setEditCategory}
                itemStyle={Platform.OS === "ios" ? { height: 110, fontSize: 16 } : undefined}
              >
                {activeCategories.map(cat => (
                  <Picker.Item key={cat.key} label={`${cat.emoji} ${cat.label}`} value={cat.key} />
                ))}
              </Picker>
            </View>
            <Text style={styles.modalLabel}>Amount</Text>
            <TextInput
              style={styles.modalInput}
              keyboardType="numeric"
              value={editAmount}
              onChangeText={setEditAmount}
              placeholder={`Amount (${CURRENCY_SYMBOL})`}
              placeholderTextColor={COLORS.textMuted}
            />
            <Text style={styles.modalLabel}>Note</Text>
            <TextInput
              style={styles.modalInput}
              value={editNote}
              onChangeText={setEditNote}
              placeholder="Note"
              placeholderTextColor={COLORS.textMuted}
            />
            <TouchableOpacity style={styles.saveBtn} onPress={handleSaveEdit} activeOpacity={0.8}>
              <Text style={styles.saveBtnText}>Save Changes</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, backgroundColor: COLORS.background },
  hero: { borderRadius: 20, padding: 24, marginBottom: 20, marginTop: 10, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { color: COLORS.white, fontSize: 26, fontWeight: "bold", textAlign: 'center' },
  heroSubtitle: { color: COLORS.border, fontSize: 14, marginTop: 4, textAlign: 'center' },
  card: { backgroundColor: COLORS.card, borderRadius: 20, padding: 20, elevation: 4, marginBottom: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8 },
  cardTitle: { fontSize: 20, fontWeight: "700", marginBottom: 12, color: COLORS.secondary },
  pickerWrapper: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, marginBottom: 10 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, padding: 12, marginBottom: 10, fontSize: 15, color: COLORS.textPrimary },
  recurringRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: COLORS.inputBg, borderRadius: 12, padding: 14, marginBottom: 10 },
  recurringLabel: { fontSize: 15, fontWeight: '600', color: COLORS.secondary },
  recurringHint: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  button: { backgroundColor: COLORS.primary, padding: 16, borderRadius: 30, alignItems: "center", flexDirection: 'row', justifyContent: 'center', marginTop: 4 },
  buttonText: { color: COLORS.white, fontWeight: "700", fontSize: 16 },
  // Search & filter
  searchRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 8 },
  searchBox: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.card, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderColor: COLORS.border },
  searchInput: { flex: 1, fontSize: 14, color: COLORS.textPrimary },
  filterToggleBtn: { width: 44, height: 44, borderRadius: 12, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, justifyContent: 'center', alignItems: 'center' },
  filterPanel: { backgroundColor: COLORS.card, borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: COLORS.border },
  filterLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 },
  filterChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: COLORS.inputBg, borderWidth: 1, borderColor: COLORS.border },
  chipActive: { backgroundColor: COLORS.secondary, borderColor: COLORS.secondary },
  chipText: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '600' },
  chipTextActive: { color: COLORS.white },
  resultsSummary: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  recentTitle: { fontSize: 18, fontWeight: "700", color: COLORS.secondary },
  resultTotal: { fontSize: 16, fontWeight: '700', color: COLORS.danger },
  historyItem: { backgroundColor: COLORS.card, padding: 15, borderRadius: 18, flexDirection: "row", justifyContent: "space-between", marginBottom: 10, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4 },
  historyLeft: { flexDirection: "row", alignItems: "center", flex: 1 },
  iconCircle: { width: 42, height: 42, borderRadius: 21, backgroundColor: COLORS.inputBg, justifyContent: "center", alignItems: "center", marginRight: 12 },
  historyCategory: { fontWeight: "bold", fontSize: 13, color: COLORS.secondary },
  recurringBadge: { fontSize: 11, marginLeft: 6 },
  historyNote: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  historyDate: { color: COLORS.textMuted, fontSize: 10, marginTop: 2 },
  historyRight: { alignItems: 'flex-end', justifyContent: 'center' },
  historyAmount: { color: COLORS.danger, fontWeight: "bold", fontSize: 15 },
  deleteBtn: { marginTop: 5, padding: 5 },
  emptyText: { textAlign: 'center', color: COLORS.textMuted, marginTop: 20, fontSize: 14 },
  // Edit modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: COLORS.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 22, fontWeight: '800', color: COLORS.secondary },
  modalLabel: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 },
  modalInput: { backgroundColor: COLORS.inputBg, borderRadius: 12, padding: 14, fontSize: 16, color: COLORS.textPrimary, marginBottom: 16 },
  saveBtn: { backgroundColor: COLORS.primary, padding: 16, borderRadius: 30, alignItems: 'center', marginTop: 4 },
  saveBtnText: { color: COLORS.white, fontWeight: '700', fontSize: 16 },
});
