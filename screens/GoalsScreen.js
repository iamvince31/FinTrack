import React, { useState, useCallback } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  TextInput, Alert, Modal, KeyboardAvoidingView, Platform
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useIsFocused } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { addGoal, loadGoals, updateGoalSaved, deleteGoal } from "../utils/storage";
import { COLORS, GRADIENTS, formatCurrency } from "../utils/theme";

const GOAL_EMOJIS = ['🎯', '🏠', '✈️', '🚗', '💻', '📱', '🎓', '💍', '🏋️', '🎸', '📷', '⛵'];

export default function GoalsScreen() {
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const [goals, setGoals] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showDepositModal, setShowDepositModal] = useState(false);
  const [selectedGoal, setSelectedGoal] = useState(null);
  const [depositAmount, setDepositAmount] = useState('');

  // Add form
  const [title, setTitle] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [emoji, setEmoji] = useState('🎯');

  React.useEffect(() => {
    if (isFocused) fetchGoals();
  }, [isFocused]);

  const fetchGoals = useCallback(() => {
    setGoals(loadGoals());
  }, []);

  const handleAddGoal = useCallback(() => {
    const target = parseFloat(targetAmount.replace(/,/g, ''));
    if (!title.trim() || !Number.isFinite(target) || target <= 0) {
      Alert.alert('Error', 'Please enter a goal name and a valid target amount.');
      return;
    }
    const goal = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      title: title.trim(),
      target_amount: target,
      saved_amount: 0,
      emoji,
      created_at: new Date().toISOString(),
    };
    addGoal(goal);
    setGoals(prev => [goal, ...prev]);
    setTitle(''); setTargetAmount(''); setEmoji('🎯');
    setShowAddModal(false);
  }, [title, targetAmount, emoji]);

  const openDeposit = useCallback((goal) => {
    setSelectedGoal(goal);
    setDepositAmount('');
    setShowDepositModal(true);
  }, []);

  const handleDeposit = useCallback(() => {
    const amount = parseFloat(depositAmount.replace(/,/g, ''));
    if (!Number.isFinite(amount) || amount <= 0) {
      Alert.alert('Error', 'Enter a valid deposit amount.');
      return;
    }
    const newSaved = (selectedGoal.saved_amount || 0) + amount;
    updateGoalSaved(selectedGoal.id, newSaved);
    setGoals(prev => prev.map(g =>
      g.id === selectedGoal.id
        ? { ...g, saved_amount: newSaved, completed: newSaved >= g.target_amount ? 1 : 0 }
        : g
    ));
    setShowDepositModal(false);
    if (newSaved >= selectedGoal.target_amount) {
      Alert.alert('🎉 Goal Reached!', `Congratulations! You've reached your "${selectedGoal.title}" goal!`);
    }
  }, [depositAmount, selectedGoal]);

  const handleDelete = useCallback((id, title) => {
    Alert.alert('Delete Goal', `Remove "${title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: () => {
          deleteGoal(id);
          setGoals(prev => prev.filter(g => g.id !== id));
        }
      }
    ]);
  }, []);

  const totalSaved = goals.reduce((s, g) => s + (g.saved_amount || 0), 0);
  const totalTarget = goals.reduce((s, g) => s + g.target_amount, 0);
  const completedCount = goals.filter(g => g.completed).length;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: COLORS.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[
          styles.container,
          { paddingTop: Math.max(insets.top, 12) + 8, paddingBottom: 90 + insets.bottom }
        ]}
      >
        <LinearGradient colors={GRADIENTS.goals} style={styles.hero}>
          <Text style={styles.heroTitle}>Savings Goals</Text>
          <Text style={styles.heroSubtitle}>Work towards what matters</Text>
          <View style={styles.heroStats}>
            <View style={styles.heroStat}>
              <Text style={styles.heroStatValue}>{formatCurrency(totalSaved, 0)}</Text>
              <Text style={styles.heroStatLabel}>Total Saved</Text>
            </View>
            <View style={styles.heroStatDivider} />
            <View style={styles.heroStat}>
              <Text style={styles.heroStatValue}>{goals.length}</Text>
              <Text style={styles.heroStatLabel}>Goals</Text>
            </View>
            <View style={styles.heroStatDivider} />
            <View style={styles.heroStat}>
              <Text style={styles.heroStatValue}>{completedCount}</Text>
              <Text style={styles.heroStatLabel}>Completed</Text>
            </View>
          </View>
        </LinearGradient>

        <TouchableOpacity style={styles.addBtn} onPress={() => setShowAddModal(true)} activeOpacity={0.8}>
          <Ionicons name="add-circle-outline" size={22} color={COLORS.white} style={{ marginRight: 8 }} />
          <Text style={styles.addBtnText}>New Goal</Text>
        </TouchableOpacity>

        {goals.length === 0 && (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyEmoji}>🎯</Text>
            <Text style={styles.emptyTitle}>No goals yet</Text>
            <Text style={styles.emptySub}>Create a savings goal to start tracking your progress.</Text>
          </View>
        )}

        {goals.map(goal => {
          const pct = goal.target_amount > 0 ? Math.min((goal.saved_amount / goal.target_amount) * 100, 100) : 0;
          const remaining = Math.max(goal.target_amount - (goal.saved_amount || 0), 0);
          const isComplete = goal.completed === 1 || goal.saved_amount >= goal.target_amount;
          return (
            <View key={goal.id} style={[styles.goalCard, isComplete && styles.goalCardComplete]}>
              <View style={styles.goalHeader}>
                <Text style={styles.goalEmoji}>{goal.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.goalTitle}>{goal.title}</Text>
                  {isComplete && <Text style={styles.completeBadge}>✅ Completed!</Text>}
                </View>
                <TouchableOpacity onPress={() => handleDelete(goal.id, goal.title)} style={styles.deleteBtn}>
                  <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
                </TouchableOpacity>
              </View>

              <View style={styles.amountRow}>
                <Text style={styles.savedAmount}>{formatCurrency(goal.saved_amount || 0)}</Text>
                <Text style={styles.targetAmount}>of {formatCurrency(goal.target_amount)}</Text>
              </View>

              <View style={styles.barBg}>
                <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: isComplete ? COLORS.primary : COLORS.primary }]} />
              </View>

              <View style={styles.goalFooter}>
                <Text style={styles.pctText}>{pct.toFixed(0)}% complete</Text>
                {!isComplete && <Text style={styles.remainingText}>{formatCurrency(remaining)} to go</Text>}
              </View>

              {!isComplete && (
                <TouchableOpacity style={styles.depositBtn} onPress={() => openDeposit(goal)} activeOpacity={0.8}>
                  <Ionicons name="add" size={16} color={COLORS.white} style={{ marginRight: 6 }} />
                  <Text style={styles.depositBtnText}>Add Savings</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        })}
      </ScrollView>

      {/* Add Goal Modal */}
      <Modal visible={showAddModal} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>New Savings Goal</Text>
              <TouchableOpacity onPress={() => setShowAddModal(false)}>
                <Ionicons name="close-circle" size={28} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalLabel}>Goal Name</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="e.g. New Laptop, Vacation"
              placeholderTextColor={COLORS.textMuted}
              value={title}
              onChangeText={setTitle}
              autoFocus
            />
            <Text style={styles.modalLabel}>Target Amount</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="₱0.00"
              keyboardType="numeric"
              placeholderTextColor={COLORS.textMuted}
              value={targetAmount}
              onChangeText={setTargetAmount}
            />
            <Text style={styles.modalLabel}>Pick an Emoji</Text>
            <View style={styles.emojiGrid}>
              {GOAL_EMOJIS.map(e => (
                <TouchableOpacity
                  key={e}
                  style={[styles.emojiBtn, emoji === e && styles.emojiBtnActive]}
                  onPress={() => setEmoji(e)}
                >
                  <Text style={{ fontSize: 22 }}>{e}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity style={styles.saveBtn} onPress={handleAddGoal} activeOpacity={0.8}>
              <Text style={styles.saveBtnText}>Create Goal</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Deposit Modal */}
      <Modal visible={showDepositModal} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {selectedGoal?.emoji} Add Savings
              </Text>
              <TouchableOpacity onPress={() => setShowDepositModal(false)}>
                <Ionicons name="close-circle" size={28} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            {selectedGoal && (
              <View style={styles.depositInfo}>
                <Text style={styles.depositInfoText}>
                  {selectedGoal.title}: {formatCurrency(selectedGoal.saved_amount || 0)} / {formatCurrency(selectedGoal.target_amount)}
                </Text>
              </View>
            )}
            <Text style={styles.modalLabel}>Amount to Add</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="₱0.00"
              keyboardType="numeric"
              placeholderTextColor={COLORS.textMuted}
              value={depositAmount}
              onChangeText={setDepositAmount}
              autoFocus
            />
            <TouchableOpacity style={styles.saveBtn} onPress={handleDeposit} activeOpacity={0.8}>
              <Text style={styles.saveBtnText}>Add Savings</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, backgroundColor: COLORS.background },
  hero: { borderRadius: 24, padding: 28, alignItems: 'center', marginBottom: 16, marginTop: 10 },
  heroTitle: { color: COLORS.white, fontSize: 28, fontWeight: '800' },
  heroSubtitle: { color: 'rgba(255,255,255,0.7)', fontSize: 14, marginTop: 4 },
  heroStats: { flexDirection: 'row', marginTop: 20, backgroundColor: 'rgba(0,0,0,0.2)', borderRadius: 16, paddingVertical: 14, paddingHorizontal: 20, width: '100%', justifyContent: 'space-around' },
  heroStat: { alignItems: 'center' },
  heroStatValue: { color: COLORS.white, fontSize: 18, fontWeight: '800' },
  heroStatLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 11, marginTop: 2, fontWeight: '600' },
  heroStatDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.2)' },
  addBtn: { backgroundColor: COLORS.primary, padding: 16, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  addBtnText: { color: COLORS.white, fontWeight: '700', fontSize: 16 },
  emptyCard: { backgroundColor: COLORS.card, borderRadius: 20, padding: 32, alignItems: 'center', marginTop: 8 },
  emptyEmoji: { fontSize: 48, marginBottom: 12 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: COLORS.secondary, marginBottom: 6 },
  emptySub: { fontSize: 14, color: COLORS.textMuted, textAlign: 'center' },
  goalCard: { backgroundColor: COLORS.card, borderRadius: 20, padding: 20, marginBottom: 14, elevation: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 6 },
  goalCardComplete: { borderWidth: 1.5, borderColor: COLORS.primary },
  goalHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  goalEmoji: { fontSize: 28, marginRight: 12 },
  goalTitle: { fontSize: 17, fontWeight: '700', color: COLORS.secondary },
  completeBadge: { fontSize: 12, color: COLORS.primary, fontWeight: '600', marginTop: 2 },
  deleteBtn: { padding: 6 },
  amountRow: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 10 },
  savedAmount: { fontSize: 22, fontWeight: '800', color: COLORS.secondary },
  targetAmount: { fontSize: 14, color: COLORS.textMuted, marginLeft: 6 },
  barBg: { height: 10, backgroundColor: COLORS.progressBg, borderRadius: 5, marginBottom: 8, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 5 },
  goalFooter: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  pctText: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '600' },
  remainingText: { fontSize: 13, color: COLORS.textMuted },
  depositBtn: { backgroundColor: COLORS.primary, borderRadius: 12, padding: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  depositBtnText: { color: COLORS.white, fontWeight: '700', fontSize: 14 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: COLORS.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 20, fontWeight: '800', color: COLORS.secondary },
  modalLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  modalInput: { backgroundColor: COLORS.inputBg, borderRadius: 12, padding: 14, fontSize: 16, color: COLORS.textPrimary, marginBottom: 16 },
  emojiGrid: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 20 },
  emojiBtn: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', margin: 4, backgroundColor: COLORS.inputBg },
  emojiBtnActive: { backgroundColor: COLORS.primaryFaint, borderWidth: 2, borderColor: COLORS.primary },
  saveBtn: { backgroundColor: COLORS.primary, padding: 16, borderRadius: 30, alignItems: 'center' },
  saveBtnText: { color: COLORS.white, fontWeight: '700', fontSize: 16 },
  depositInfo: { backgroundColor: COLORS.inputBg, borderRadius: 12, padding: 12, marginBottom: 16 },
  depositInfoText: { fontSize: 14, color: COLORS.secondary, fontWeight: '600' },
});
