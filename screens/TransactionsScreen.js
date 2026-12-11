import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  Alert, FlatList, KeyboardAvoidingView, Platform, Switch, Modal
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Picker } from "@react-native-picker/picker";
import { Ionicons } from "@expo/vector-icons";
import { useIsFocused } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  loadExpenses, addExpense, deleteExpenseById, updateExpenseById,
  loadCategories, getCategoryMeta,
  addRecurringExpense,
  loadIncome, addIncome, deleteIncomeById,
} from "../utils/storage";
import { COLORS, GRADIENTS, CURRENCY_SYMBOL, formatCurrency } from "../utils/theme";

const DATE_FILTERS = ["All Time", "This Month", "Last Month"];
const PAGE_SIZE = 15;

const INCOME_CATEGORIES = [
  { key: 'salary',       label: 'Salary',     emoji: '💼' },
  { key: 'freelance',    label: 'Freelance',   emoji: '💻' },
  { key: 'business',     label: 'Business',    emoji: '🏢' },
  { key: 'investment',   label: 'Investment',  emoji: '📈' },
  { key: 'gift',         label: 'Gift',        emoji: '🎁' },
  { key: 'other_income', label: 'Other',       emoji: '💰' },
];

// ─── Shared transaction row ───────────────────────────────────────────────────
const TxItem = React.memo(({ item, type, onDelete, onEdit, getMeta }) => {
  const isExpense = type === 'expense';
  const meta = isExpense
    ? getMeta(item.category)
    : (INCOME_CATEGORIES.find(c => c.key === item.category) || { label: item.category, emoji: '💰' });

  return (
    <TouchableOpacity
      style={styles.historyItem}
      onPress={() => isExpense && onEdit(item)}
      activeOpacity={isExpense ? 0.7 : 1}
    >
      <View style={styles.historyLeft}>
        <View style={[styles.iconCircle, { backgroundColor: isExpense ? COLORS.inputBg : COLORS.primaryFaint }]}>
          <Text style={{ fontSize: 18 }}>{meta.emoji}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={styles.historyCategory}>{meta.label.toUpperCase()}</Text>
            {item.recurring ? <Text style={styles.recurringBadge}>🔁</Text> : null}
          </View>
          <Text style={styles.historyNote} numberOfLines={1}>{item.note}</Text>
          <Text style={styles.historyDate}>{new Date(item.date).toLocaleDateString()}</Text>
        </View>
      </View>
      <View style={styles.historyRight}>
        <Text style={[styles.historyAmount, { color: isExpense ? COLORS.danger : COLORS.primary }]}>
          {isExpense ? '-' : '+'}{formatCurrency(item.amount)}
        </Text>
        <TouchableOpacity onPress={() => onDelete(item.id)} style={styles.deleteBtn}>
          <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
});

// ─── Main screen ─────────────────────────────────────────────────────────────
export default function TransactionsScreen() {
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();

  // Tab: 'expense' | 'income'
  const [activeTab, setActiveTab] = useState('expense');

  // ── Expense form state ──
  const [expCategory, setExpCategory] = useState('');
  const [expAmount, setExpAmount]     = useState('');
  const [expNote, setExpNote]         = useState('');
  const [expRecurring, setExpRecurring] = useState(false);
  const [expRecurringDay, setExpRecurringDay] = useState('1');

  // ── Income form state ──
  const [incCategory, setIncCategory] = useState('salary');
  const [incAmount, setIncAmount]     = useState('');
  const [incNote, setIncNote]         = useState('');
  const [incRecurring, setIncRecurring] = useState(false);

  // ── Data ──
  const [allExpenses, setAllExpenses] = useState([]);
  const [allIncome,   setAllIncome]   = useState([]);
  const [categories,  setCategories]  = useState([]);

  // ── Search & filter (shared) ──
  const [searchQuery,     setSearchQuery]     = useState('');
  const [dateFilter,      setDateFilter]      = useState('This Month');
  const [categoryFilter,  setCategoryFilter]  = useState('all');
  const [showFilters,     setShowFilters]     = useState(false);

  // ── Pagination ──
  const [page, setPage] = useState(1);

  // ── Edit expense modal ──
  const [editVisible,      setEditVisible]      = useState(false);
  const [editingExpense,   setEditingExpense]   = useState(null);
  const [editCategory,     setEditCategory]     = useState('');
  const [editAmount,       setEditAmount]       = useState('');
  const [editNote,         setEditNote]         = useState('');

  useEffect(() => {
    if (isFocused) fetchData();
  }, [isFocused]);

  const fetchData = useCallback(() => {
    setAllExpenses(loadExpenses());
    setAllIncome(loadIncome());
    setCategories(loadCategories());
  }, []);

  const getMeta = useCallback(
    (catKey) => getCategoryMeta(catKey, categories),
    [categories]
  );

  const activeCategories = useMemo(() => categories.filter(c => c.active), [categories]);

  // ── Filtered lists ────────────────────────────────────────────────────────
  const applyFilters = useCallback((list, type) => {
    const now = new Date();
    let result = [...list];

    if (dateFilter === 'This Month') {
      result = result.filter(e => {
        const d = new Date(e.date);
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      });
    } else if (dateFilter === 'Last Month') {
      const lm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      result = result.filter(e => {
        const d = new Date(e.date);
        return d.getMonth() === lm.getMonth() && d.getFullYear() === lm.getFullYear();
      });
    }

    if (categoryFilter !== 'all') {
      result = result.filter(e => e.category === categoryFilter);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(e => {
        const meta = type === 'expense'
          ? getMeta(e.category)
          : (INCOME_CATEGORIES.find(c => c.key === e.category) || { label: e.category });
        return (
          (e.note || '').toLowerCase().includes(q) ||
          meta.label.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q)
        );
      });
    }

    return result;
  }, [dateFilter, categoryFilter, searchQuery, getMeta]);

  const filteredExpenses = useMemo(() => applyFilters(allExpenses, 'expense'), [allExpenses, applyFilters]);
  const filteredIncome   = useMemo(() => applyFilters(allIncome,   'income'),  [allIncome,   applyFilters]);

  const activeListFull = activeTab === 'expense' ? filteredExpenses : filteredIncome;

  // Reset to page 1 whenever the filtered list changes
  useEffect(() => { setPage(1); }, [activeListFull]);

  const activeTotal = useMemo(() => activeListFull.reduce((s, e) => s + e.amount, 0), [activeListFull]);
  const totalPages  = Math.max(Math.ceil(activeListFull.length / PAGE_SIZE), 1);
  const pagedList   = useMemo(() => activeListFull.slice(0, page * PAGE_SIZE), [activeListFull, page]);

  // Summary totals for this month (for the hero)
  const thisMonthExpenses = useMemo(() => {
    const now = new Date();
    return allExpenses
      .filter(e => { const d = new Date(e.date); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); })
      .reduce((s, e) => s + e.amount, 0);
  }, [allExpenses]);

  const thisMonthIncome = useMemo(() => {
    const now = new Date();
    return allIncome
      .filter(i => { const d = new Date(i.date); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); })
      .reduce((s, i) => s + i.amount, 0);
  }, [allIncome]);

  // ── Expense handlers ──────────────────────────────────────────────────────
  const handleAddExpense = useCallback(() => {
    const parsed = parseFloat(expAmount.replace(/,/g, '').trim());
    if (!expCategory || !Number.isFinite(parsed) || parsed <= 0) {
      Alert.alert('Error', 'Please select a category and enter a valid amount.');
      return;
    }
    const entry = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      category: expCategory.toLowerCase(),
      amount: parsed,
      note: expNote.trim() || 'No description',
      date: new Date().toISOString(),
      recurring: expRecurring ? 1 : 0,
    };
    addExpense(entry);
    if (expRecurring) {
      addRecurringExpense({
        id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        category: expCategory.toLowerCase(),
        amount: parsed,
        note: expNote.trim() || 'No description',
        day_of_month: Math.min(Math.max(parseInt(expRecurringDay) || 1, 1), 28),
        last_logged: null,
      });
    }
    setAllExpenses(prev => [entry, ...prev]);
    setExpCategory(''); setExpAmount(''); setExpNote('');
    setExpRecurring(false); setExpRecurringDay('1');
  }, [expCategory, expAmount, expNote, expRecurring, expRecurringDay]);

  const handleDeleteExpense = useCallback((id) => {
    Alert.alert('Delete', 'Remove this expense?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => {
        deleteExpenseById(id);
        setAllExpenses(prev => prev.filter(e => e.id !== id));
      }},
    ]);
  }, []);

  const openEdit = useCallback((expense) => {
    setEditingExpense(expense);
    setEditCategory(expense.category);
    setEditAmount(String(expense.amount));
    setEditNote(expense.note);
    setEditVisible(true);
  }, []);

  const handleSaveEdit = useCallback(() => {
    const parsed = parseFloat(editAmount.replace(/,/g, '').trim());
    if (!editCategory || !Number.isFinite(parsed) || parsed <= 0) {
      Alert.alert('Error', 'Enter a valid category and amount.');
      return;
    }
    const updated = { category: editCategory.toLowerCase(), amount: parsed, note: editNote.trim() || 'No description', recurring: editingExpense.recurring };
    updateExpenseById(editingExpense.id, updated);
    setAllExpenses(prev => prev.map(e => e.id === editingExpense.id ? { ...e, ...updated } : e));
    setEditVisible(false);
    setEditingExpense(null);
  }, [editCategory, editAmount, editNote, editingExpense]);

  // ── Income handlers ───────────────────────────────────────────────────────
  const handleAddIncome = useCallback(() => {
    const parsed = parseFloat(incAmount.replace(/,/g, '').trim());
    if (!incCategory || !Number.isFinite(parsed) || parsed <= 0) {
      Alert.alert('Error', 'Please select a category and enter a valid amount.');
      return;
    }
    const entry = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      category: incCategory,
      amount: parsed,
      note: incNote.trim() || 'No description',
      date: new Date().toISOString(),
      recurring: incRecurring ? 1 : 0,
    };
    addIncome(entry);
    setAllIncome(prev => [entry, ...prev]);
    setIncAmount(''); setIncNote(''); setIncRecurring(false);
  }, [incCategory, incAmount, incNote, incRecurring]);

  const handleDeleteIncome = useCallback((id) => {
    Alert.alert('Delete', 'Remove this income record?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => {
        deleteIncomeById(id);
        setAllIncome(prev => prev.filter(i => i.id !== id));
      }},
    ]);
  }, []);

  // ── Render ────────────────────────────────────────────────────────────────
  const isExpenseTab = activeTab === 'expense';

  const ListHeader = (
    <>
      {/* Hero */}
      <LinearGradient colors={GRADIENTS.transactions} style={styles.hero}>
        <Text style={styles.heroTitle}>Transactions</Text>
        <View style={styles.heroRow}>
          <View style={styles.heroStat}>
            <Text style={styles.heroStatLabel}>Expenses</Text>
            <Text style={[styles.heroStatValue, { color: COLORS.dangerLight }]}>{formatCurrency(thisMonthExpenses)}</Text>
          </View>
          <View style={styles.heroDiv} />
          <View style={styles.heroStat}>
            <Text style={styles.heroStatLabel}>Income</Text>
            <Text style={[styles.heroStatValue, { color: COLORS.primaryLight }]}>{formatCurrency(thisMonthIncome)}</Text>
          </View>
        </View>
      </LinearGradient>

      {/* Expense / Income toggle */}
      <View style={styles.tabRow}>
        <TouchableOpacity
          style={[styles.tabBtn, isExpenseTab && styles.tabBtnActiveExp]}
          onPress={() => { setActiveTab('expense'); setCategoryFilter('all'); }}
        >
          <Ionicons name="arrow-up-circle-outline" size={16} color={isExpenseTab ? COLORS.white : COLORS.textSecondary} style={{ marginRight: 6 }} />
          <Text style={[styles.tabBtnText, isExpenseTab && styles.tabBtnTextActive]}>Expenses</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, !isExpenseTab && styles.tabBtnActiveInc]}
          onPress={() => { setActiveTab('income'); setCategoryFilter('all'); }}
        >
          <Ionicons name="arrow-down-circle-outline" size={16} color={!isExpenseTab ? COLORS.white : COLORS.textSecondary} style={{ marginRight: 6 }} />
          <Text style={[styles.tabBtnText, !isExpenseTab && styles.tabBtnTextActive]}>Income</Text>
        </TouchableOpacity>
      </View>

      {/* Add form */}
      {isExpenseTab ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Add Expense</Text>
          <View style={styles.pickerWrapper}>
            <Picker selectedValue={expCategory} onValueChange={setExpCategory}
              itemStyle={Platform.OS === 'ios' ? { height: 110, fontSize: 16 } : undefined}>
              <Picker.Item label="Select category" value="" />
              {activeCategories.map(c => <Picker.Item key={c.key} label={`${c.emoji} ${c.label}`} value={c.key} />)}
            </Picker>
          </View>
          <TextInput placeholder={`Amount (${CURRENCY_SYMBOL})`} keyboardType="numeric" value={expAmount}
            onChangeText={setExpAmount} style={styles.input} placeholderTextColor={COLORS.textMuted} />
          <TextInput placeholder="Note" value={expNote} onChangeText={setExpNote}
            style={styles.input} placeholderTextColor={COLORS.textMuted} />
          <View style={styles.recurringRow}>
            <View>
              <Text style={styles.recurringLabel}>Recurring</Text>
              <Text style={styles.recurringHint}>Auto-logs monthly</Text>
            </View>
            <Switch value={expRecurring} onValueChange={setExpRecurring}
              trackColor={{ false: COLORS.progressBg, true: COLORS.dangerLight }}
              thumbColor={expRecurring ? COLORS.danger : COLORS.textMuted} />
          </View>
          {expRecurring && (
            <TextInput placeholder="Day of month (1–28)" keyboardType="numeric" value={expRecurringDay}
              onChangeText={setExpRecurringDay} style={[styles.input, { marginTop: 0 }]}
              placeholderTextColor={COLORS.textMuted} />
          )}
          <TouchableOpacity style={[styles.addBtn, { backgroundColor: COLORS.danger }]} onPress={handleAddExpense} activeOpacity={0.8}>
            <Ionicons name="add-circle-outline" size={20} color={COLORS.white} style={{ marginRight: 8 }} />
            <Text style={styles.addBtnText}>Add Expense</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Add Income</Text>
          <View style={styles.pickerWrapper}>
            <Picker selectedValue={incCategory} onValueChange={setIncCategory}
              itemStyle={Platform.OS === 'ios' ? { height: 110, fontSize: 16 } : undefined}>
              {INCOME_CATEGORIES.map(c => <Picker.Item key={c.key} label={`${c.emoji} ${c.label}`} value={c.key} />)}
            </Picker>
          </View>
          <TextInput placeholder={`Amount (${CURRENCY_SYMBOL})`} keyboardType="numeric" value={incAmount}
            onChangeText={setIncAmount} style={styles.input} placeholderTextColor={COLORS.textMuted} />
          <TextInput placeholder="Note (e.g. Monthly salary)" value={incNote} onChangeText={setIncNote}
            style={styles.input} placeholderTextColor={COLORS.textMuted} />
          <View style={styles.recurringRow}>
            <View>
              <Text style={styles.recurringLabel}>Recurring</Text>
              <Text style={styles.recurringHint}>Mark if this repeats monthly</Text>
            </View>
            <Switch value={incRecurring} onValueChange={setIncRecurring}
              trackColor={{ false: COLORS.progressBg, true: COLORS.primaryLight }}
              thumbColor={incRecurring ? COLORS.primary : COLORS.textMuted} />
          </View>
          <TouchableOpacity style={[styles.addBtn, { backgroundColor: COLORS.primary }]} onPress={handleAddIncome} activeOpacity={0.8}>
            <Ionicons name="add-circle-outline" size={20} color={COLORS.white} style={{ marginRight: 8 }} />
            <Text style={styles.addBtnText}>Add Income</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Search & filter */}
      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={18} color={COLORS.textMuted} style={{ marginRight: 8 }} />
          <TextInput style={styles.searchInput} placeholder="Search..." placeholderTextColor={COLORS.textMuted}
            value={searchQuery} onChangeText={setSearchQuery} />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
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
              <TouchableOpacity key={f} style={[styles.chip, dateFilter === f && styles.chipActive]} onPress={() => setDateFilter(f)}>
                <Text style={[styles.chipText, dateFilter === f && styles.chipTextActive]}>{f}</Text>
              </TouchableOpacity>
            ))}
          </View>
          {isExpenseTab && (
            <>
              <Text style={[styles.filterLabel, { marginTop: 10 }]}>Category</Text>
              <View style={styles.filterChips}>
                <TouchableOpacity style={[styles.chip, categoryFilter === 'all' && styles.chipActive]} onPress={() => setCategoryFilter('all')}>
                  <Text style={[styles.chipText, categoryFilter === 'all' && styles.chipTextActive]}>All</Text>
                </TouchableOpacity>
                {activeCategories.map(cat => (
                  <TouchableOpacity key={cat.key} style={[styles.chip, categoryFilter === cat.key && styles.chipActive]} onPress={() => setCategoryFilter(cat.key)}>
                    <Text style={[styles.chipText, categoryFilter === cat.key && styles.chipTextActive]}>{cat.emoji} {cat.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          )}
        </View>
      )}

      <View style={styles.resultsSummary}>
        <Text style={styles.resultCount}>{activeListFull.length} record{activeListFull.length !== 1 ? 's' : ''}</Text>
        <Text style={[styles.resultTotal, { color: isExpenseTab ? COLORS.danger : COLORS.primary }]}>
          {isExpenseTab ? '-' : '+'}{formatCurrency(activeTotal)}
        </Text>
      </View>
    </>
  );

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: COLORS.background }}>
      <FlatList
        data={pagedList}
        keyExtractor={item => item.id}
        renderItem={({ item }) => (
          <TxItem
            item={item}
            type={activeTab}
            onDelete={isExpenseTab ? handleDeleteExpense : handleDeleteIncome}
            onEdit={openEdit}
            getMeta={getMeta}
          />
        )}
        initialNumToRender={PAGE_SIZE}
        maxToRenderPerBatch={PAGE_SIZE}
        windowSize={5}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.container,
          { paddingTop: Math.max(insets.top, 12) + 8, paddingBottom: 90 + insets.bottom }
        ]}
        ListHeaderComponent={ListHeader}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No {isExpenseTab ? 'expenses' : 'income'} found.</Text>
        }
        ListFooterComponent={
          activeListFull.length > 0 ? (
            <View style={styles.paginationFooter}>
              <Text style={styles.paginationInfo}>
                Showing {Math.min(page * PAGE_SIZE, activeListFull.length)} of {activeListFull.length}
              </Text>
              <View style={styles.paginationBtns}>
                {page > 1 && (
                  <TouchableOpacity
                    style={styles.pageBtn}
                    onPress={() => setPage(p => Math.max(p - 1, 1))}
                  >
                    <Ionicons name="chevron-back" size={16} color={COLORS.secondary} />
                    <Text style={styles.pageBtnText}>Previous</Text>
                  </TouchableOpacity>
                )}
                <View style={styles.pageDots}>
                  {Array.from({ length: totalPages }, (_, i) => (
                    <TouchableOpacity
                      key={i}
                      onPress={() => setPage(i + 1)}
                      style={[styles.pageDot, page === i + 1 && styles.pageDotActive]}
                    >
                      <Text style={[styles.pageDotText, page === i + 1 && styles.pageDotTextActive]}>
                        {i + 1}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                {page < totalPages && (
                  <TouchableOpacity
                    style={styles.pageBtn}
                    onPress={() => setPage(p => Math.min(p + 1, totalPages))}
                  >
                    <Text style={styles.pageBtnText}>Next</Text>
                    <Ionicons name="chevron-forward" size={16} color={COLORS.secondary} />
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ) : null
        }
      />

      {/* Edit Expense Modal */}
      <Modal visible={editVisible} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Expense</Text>
              <TouchableOpacity onPress={() => setEditVisible(false)}>
                <Ionicons name="close-circle" size={28} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalLabel}>Category</Text>
            <View style={styles.pickerWrapper}>
              <Picker selectedValue={editCategory} onValueChange={setEditCategory}
                itemStyle={Platform.OS === 'ios' ? { height: 110, fontSize: 16 } : undefined}>
                {activeCategories.map(c => <Picker.Item key={c.key} label={`${c.emoji} ${c.label}`} value={c.key} />)}
              </Picker>
            </View>
            <Text style={styles.modalLabel}>Amount</Text>
            <TextInput style={styles.modalInput} keyboardType="numeric" value={editAmount}
              onChangeText={setEditAmount} placeholder={`Amount (${CURRENCY_SYMBOL})`} placeholderTextColor={COLORS.textMuted} />
            <Text style={styles.modalLabel}>Note</Text>
            <TextInput style={styles.modalInput} value={editNote} onChangeText={setEditNote}
              placeholder="Note" placeholderTextColor={COLORS.textMuted} />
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

  // Hero
  hero: { borderRadius: 20, padding: 24, marginBottom: 16, marginTop: 10, alignItems: 'center' },
  heroTitle: { color: COLORS.white, fontSize: 26, fontWeight: '800', marginBottom: 16 },
  heroRow: { flexDirection: 'row', alignItems: 'center', width: '100%', justifyContent: 'space-around' },
  heroStat: { alignItems: 'center' },
  heroStatLabel: { color: 'rgba(255,255,255,0.65)', fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  heroStatValue: { fontSize: 20, fontWeight: '800', marginTop: 4 },
  heroDiv: { width: 1, height: 36, backgroundColor: 'rgba(255,255,255,0.2)' },

  // Toggle tabs
  tabRow: { flexDirection: 'row', backgroundColor: COLORS.inputBg, borderRadius: 14, padding: 4, marginBottom: 14 },
  tabBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderRadius: 11 },
  tabBtnActiveExp: { backgroundColor: COLORS.danger },
  tabBtnActiveInc: { backgroundColor: COLORS.primary },
  tabBtnText: { fontSize: 14, fontWeight: '700', color: COLORS.textSecondary },
  tabBtnTextActive: { color: COLORS.white },

  // Form card
  card: { backgroundColor: COLORS.card, borderRadius: 20, padding: 20, elevation: 4, marginBottom: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8 },
  cardTitle: { fontSize: 18, fontWeight: '700', marginBottom: 12, color: COLORS.secondary },
  pickerWrapper: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, marginBottom: 10 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, padding: 12, marginBottom: 10, fontSize: 15, color: COLORS.textPrimary },
  recurringRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: COLORS.inputBg, borderRadius: 12, padding: 14, marginBottom: 10 },
  recurringLabel: { fontSize: 15, fontWeight: '600', color: COLORS.secondary },
  recurringHint: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  addBtn: { padding: 15, borderRadius: 30, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', marginTop: 4 },
  addBtnText: { color: COLORS.white, fontWeight: '700', fontSize: 15 },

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

  // Results summary
  resultsSummary: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  resultCount: { fontSize: 16, fontWeight: '700', color: COLORS.secondary },
  resultTotal: { fontSize: 16, fontWeight: '700' },

  // List items
  historyItem: { backgroundColor: COLORS.card, padding: 15, borderRadius: 18, flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4 },
  historyLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  iconCircle: { width: 42, height: 42, borderRadius: 21, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  historyCategory: { fontWeight: 'bold', fontSize: 13, color: COLORS.secondary },
  recurringBadge: { fontSize: 11, marginLeft: 6 },
  historyNote: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  historyDate: { color: COLORS.textMuted, fontSize: 10, marginTop: 2 },
  historyRight: { alignItems: 'flex-end', justifyContent: 'center' },
  historyAmount: { fontWeight: 'bold', fontSize: 15 },
  deleteBtn: { marginTop: 5, padding: 5 },
  emptyText: { textAlign: 'center', color: COLORS.textMuted, marginTop: 20, fontSize: 14 },

  // Pagination
  paginationFooter: { paddingVertical: 16, alignItems: 'center' },
  paginationInfo: { fontSize: 13, color: COLORS.textMuted, marginBottom: 12, fontWeight: '600' },
  paginationBtns: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pageBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.card, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: COLORS.border, gap: 4 },
  pageBtnText: { fontSize: 13, fontWeight: '700', color: COLORS.secondary },
  pageDots: { flexDirection: 'row', gap: 6 },
  pageDot: { minWidth: 32, height: 32, borderRadius: 8, backgroundColor: COLORS.inputBg, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 8 },
  pageDotActive: { backgroundColor: COLORS.secondary },
  pageDotText: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary },
  pageDotTextActive: { color: COLORS.white },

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
