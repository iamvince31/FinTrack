import React, { useState, useEffect } from "react";
import {
  View, Text, StyleSheet, TextInput, ScrollView, KeyboardAvoidingView,
  Platform, Switch, TouchableOpacity, Alert, Modal
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useIsFocused } from "@react-navigation/native";
import { loadBudgets, saveBudgets, loadExpenses, loadCategories, saveCategories } from "../utils/storage";
import { COLORS, GRADIENTS } from "../utils/theme";

const EMOJI_OPTIONS = ['💰', '🎮', '🏋️', '🎓', '🎬', '🛍️', '💊', '🐾', '☕', '🎵', '📱', '✈️', '🧾', '🔧', '🎁', '📚'];

const BudgetCard = React.memo(({ cat, spentAmount, budgetAmount, onUpdateBudget, onToggle, onDelete }) => {
  const { key, label, emoji, active, builtIn } = cat;
  const progress = budgetAmount > 0 ? (spentAmount / budgetAmount) : 0;
  const isOverBudget = progress > 1;

  return (
    <View key={key} style={[styles.budgetCard, !active && styles.budgetCardInactive]}>
      <View style={styles.cardHeader}>
        <View style={[styles.iconBox, isOverBudget && active && { backgroundColor: '#FEE2E2' }, !active && { backgroundColor: COLORS.progressBg }]}>
          <Text style={{ fontSize: 20, opacity: active ? 1 : 0.4 }}>{emoji}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.categoryLabel, !active && { color: COLORS.textMuted }]}>{label}</Text>
          {isOverBudget && active && <Text style={styles.overBudgetTag}>Over budget!</Text>}
          {!active && <Text style={styles.inactiveTag}>Deactivated</Text>}
        </View>
        <View style={styles.cardActions}>
          {!builtIn && (
            <TouchableOpacity onPress={() => onDelete(key, label)} style={styles.deleteIconBtn}>
              <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
            </TouchableOpacity>
          )}
          <Switch
            value={active}
            onValueChange={() => onToggle(key)}
            trackColor={{ false: COLORS.progressBg, true: '#A7F3D0' }}
            thumbColor={active ? COLORS.primary : COLORS.textMuted}
          />
        </View>
      </View>

      {active && (
        <>
          <View style={styles.limitRow}>
            <Text style={styles.limitText}>Monthly Limit</Text>
            <Text style={[styles.limitAmount, isOverBudget && { color: COLORS.danger }]}>
              ₱{spentAmount.toFixed(2)} / ₱{budgetAmount.toFixed(2)}
            </Text>
          </View>

          <View style={styles.progressBarBg}>
            <View style={[
              styles.progressBarFill,
              {
                width: `${Math.min(progress * 100, 100)}%`,
                backgroundColor: isOverBudget ? COLORS.danger : COLORS.primary
              }
            ]} />
          </View>

          <TextInput
            style={styles.input}
            keyboardType="numeric"
            placeholder="Set monthly limit (₱)"
            placeholderTextColor={COLORS.textMuted}
            value={String(budgetAmount || '0')}
            onChangeText={(val) => onUpdateBudget(key, val)}
          />

          <View style={styles.limitRow}>
            <Text style={styles.limitText}>Yearly Projection</Text>
            <Text style={styles.limitAmount}>₱{(budgetAmount * 12).toFixed(2)}</Text>
          </View>
        </>
      )}
    </View>
  );
});

export default function BudgetScreen() {
  const isFocused = useIsFocused();
  const [budgets, setBudgets] = useState({});
  const [spent, setSpent] = useState({});
  const [categories, setCategories] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatEmoji, setNewCatEmoji] = useState('💰');

  useEffect(() => {
    if (isFocused) {
      fetchData();
    }
  }, [isFocused]);

  const fetchData = React.useCallback(() => {
    const savedBudgets = loadBudgets();
    const expenses = loadExpenses();
    const savedCategories = loadCategories();
    if (savedBudgets) setBudgets(savedBudgets);
    setCategories(savedCategories);

    const totals = expenses.reduce((acc, curr) => {
      const cat = curr.category.toLowerCase();
      acc[cat] = (acc[cat] || 0) + curr.amount;
      return acc;
    }, {});
    setSpent(totals);
  }, []);

  const updateBudget = React.useCallback((key, value) => {
    setBudgets(prev => {
      const updated = { ...prev, [key]: value };
      saveBudgets(updated);
      return updated;
    });
  }, []);

  const toggleCategory = React.useCallback((key) => {
    setCategories(prev => {
      const updated = prev.map(cat => cat.key === key ? { ...cat, active: !cat.active } : cat);
      saveCategories(updated);
      return updated;
    });
  }, []);

  const addCategory = React.useCallback(() => {
    const name = newCatName.trim();
    if (!name) {
      Alert.alert('Error', 'Please enter a category name.');
      return;
    }
    // ... existing logic ...
    const key = name.toLowerCase().replace(/\s+/g, '_') + '_' + Date.now();
    const exists = categories.some(c => c.label.toLowerCase() === name.toLowerCase());
    if (exists) {
      Alert.alert('Error', 'A category with that name already exists.');
      return;
    }

    const newCat = { key, label: name, emoji: newCatEmoji, active: true, builtIn: false };
    setCategories(prev => {
      const updated = [...prev, newCat];
      saveCategories(updated);
      return updated;
    });
    setNewCatName('');
    setNewCatEmoji('💰');
    setShowAddModal(false);
  }, [newCatName, newCatEmoji, categories]);

  const deleteCategory = React.useCallback((key, label) => {
    Alert.alert(
      'Delete Category',
      `Remove "${label}"? This won't delete existing expenses in this category.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            setCategories(prev => {
              const updated = prev.filter(cat => cat.key !== key);
              saveCategories(updated);
              return updated;
            });
          }
        }
      ]
    );
  }, []);



  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.container}>
        <LinearGradient colors={GRADIENTS.budget} style={styles.hero}>
          <Text style={styles.heroTitle}>Manage Your Budget</Text>
          <Text style={styles.heroSubtitle}>Set limits and track your spending goals</Text>
        </LinearGradient>

        <Text style={styles.sectionTitle}>Category Limits</Text>

        {categories.map(cat => (
          <BudgetCard
            key={cat.key}
            cat={cat}
            spentAmount={spent[cat.key] || 0}
            budgetAmount={parseFloat(budgets[cat.key]) || 0}
            onUpdateBudget={updateBudget}
            onToggle={toggleCategory}
            onDelete={deleteCategory}
          />
        ))}

        <TouchableOpacity style={styles.addButton} onPress={() => setShowAddModal(true)} activeOpacity={0.8}>
          <Ionicons name="add-circle-outline" size={22} color={COLORS.white} style={{ marginRight: 8 }} />
          <Text style={styles.addButtonText}>Add Category</Text>
        </TouchableOpacity>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Add Category Modal */}
      <Modal visible={showAddModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>New Category</Text>
              <TouchableOpacity onPress={() => setShowAddModal(false)}>
                <Ionicons name="close-circle" size={28} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalLabel}>Category Name</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="e.g. Gym, Coffee, Subscriptions"
              placeholderTextColor={COLORS.textMuted}
              value={newCatName}
              onChangeText={setNewCatName}
              autoFocus
            />

            <Text style={styles.modalLabel}>Pick an Emoji</Text>
            <View style={styles.emojiGrid}>
              {EMOJI_OPTIONS.map(e => (
                <TouchableOpacity
                  key={e}
                  style={[styles.emojiBtn, newCatEmoji === e && styles.emojiBtnActive]}
                  onPress={() => setNewCatEmoji(e)}
                >
                  <Text style={{ fontSize: 22 }}>{e}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.previewRow}>
              <Text style={styles.modalLabel}>Preview:</Text>
              <View style={styles.previewChip}>
                <Text style={{ fontSize: 16 }}>{newCatEmoji}</Text>
                <Text style={styles.previewText}>{newCatName || 'Category'}</Text>
              </View>
            </View>

            <TouchableOpacity style={styles.modalSaveBtn} onPress={addCategory} activeOpacity={0.8}>
              <Text style={styles.modalSaveBtnText}>Add Category</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, backgroundColor: COLORS.background },
  hero: { borderRadius: 20, padding: 30, alignItems: 'center', marginBottom: 25, marginTop: 10 },
  heroTitle: { color: COLORS.white, fontSize: 26, fontWeight: "bold", textAlign: 'center' },
  heroSubtitle: { color: '#D1FAE5', fontSize: 14, textAlign: 'center', marginTop: 10 },
  sectionTitle: { fontSize: 20, fontWeight: '700', marginBottom: 20, color: COLORS.secondary, marginLeft: 5 },
  budgetCard: { backgroundColor: COLORS.card, borderRadius: 20, padding: 20, marginBottom: 16, elevation: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8 },
  budgetCardInactive: { opacity: 0.7, backgroundColor: '#F3F4F6' },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 5 },
  iconBox: { width: 45, height: 45, backgroundColor: COLORS.inputBg, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 15 },
  categoryLabel: { fontSize: 18, fontWeight: 'bold', color: COLORS.secondary },
  overBudgetTag: { color: COLORS.danger, fontSize: 11, fontWeight: '700', marginTop: 2 },
  inactiveTag: { color: COLORS.textMuted, fontSize: 11, fontWeight: '600', fontStyle: 'italic', marginTop: 2 },
  cardActions: { flexDirection: 'row', alignItems: 'center' },
  deleteIconBtn: { padding: 6, marginRight: 4 },
  limitRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, marginBottom: 5 },
  limitText: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '600' },
  limitAmount: { color: COLORS.textSecondary, fontSize: 13, fontWeight: '700' },
  input: { backgroundColor: COLORS.inputBg, borderRadius: 10, padding: 12, fontSize: 16, color: COLORS.textPrimary, marginTop: 10 },
  progressBarBg: { height: 8, backgroundColor: COLORS.progressBg, borderRadius: 4, overflow: 'hidden', marginVertical: 5 },
  progressBarFill: { height: '100%', borderRadius: 4 },
  addButton: { backgroundColor: COLORS.secondary, padding: 16, borderRadius: 16, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', marginTop: 5 },
  addButtonText: { color: COLORS.white, fontWeight: '700', fontSize: 16 },
  // Modal styles
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 24 },
  modalContent: { backgroundColor: COLORS.card, borderRadius: 24, padding: 24 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 22, fontWeight: '800', color: COLORS.secondary },
  modalLabel: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  modalInput: { backgroundColor: COLORS.inputBg, borderRadius: 12, padding: 14, fontSize: 16, color: COLORS.textPrimary, marginBottom: 20 },
  emojiGrid: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 20 },
  emojiBtn: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', margin: 4, backgroundColor: COLORS.inputBg },
  emojiBtnActive: { backgroundColor: '#D1FAE5', borderWidth: 2, borderColor: COLORS.primary },
  previewRow: { marginBottom: 20 },
  previewChip: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.inputBg, padding: 12, borderRadius: 12, marginTop: 4 },
  previewText: { fontSize: 16, fontWeight: '600', color: COLORS.secondary, marginLeft: 10 },
  modalSaveBtn: { backgroundColor: COLORS.primary, padding: 16, borderRadius: 30, alignItems: 'center' },
  modalSaveBtnText: { color: COLORS.white, fontWeight: '700', fontSize: 16 },
});