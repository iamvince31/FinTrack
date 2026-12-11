import React, { useState, useCallback } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useIsFocused } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import dayjs from "dayjs";
import {
  loadExpenses, loadIncome, loadBudgets, loadCategories, getCategoryMeta
} from "../utils/storage";
import { COLORS, GRADIENTS, formatCurrency } from "../utils/theme";

export default function HomeScreen() {
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();

  const [data, setData] = useState({
    totalIncome: 0,
    totalExpenses: 0,
    netBalance: 0,
    topCategory: null,
    recentExpenses: [],
    budgetAlerts: [],
    savingsRate: 0,
  });

  React.useEffect(() => {
    if (isFocused) loadData();
  }, [isFocused]);

  const loadData = useCallback(() => {
    const now = dayjs();
    const categories = loadCategories();
    const budgets = loadBudgets();

    const expenses = loadExpenses().filter(e => dayjs(e.date).isSame(now, 'month'));
    const income = loadIncome().filter(i => dayjs(i.date).isSame(now, 'month'));

    const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
    const totalIncome = income.reduce((s, i) => s + i.amount, 0);
    const netBalance = totalIncome - totalExpenses;
    const savingsRate = totalIncome > 0 ? ((netBalance / totalIncome) * 100) : 0;

    // Top spending category
    const catSpend = {};
    expenses.forEach(e => {
      catSpend[e.category] = (catSpend[e.category] || 0) + e.amount;
    });
    const topCatKey = Object.keys(catSpend).sort((a, b) => catSpend[b] - catSpend[a])[0];
    const topCategory = topCatKey
      ? { ...getCategoryMeta(topCatKey, categories), amount: catSpend[topCatKey], key: topCatKey }
      : null;

    // Budget alerts — categories at or over 80%
    const budgetAlerts = [];
    categories.filter(c => c.active).forEach(cat => {
      const limit = parseFloat(budgets[cat.key]) || 0;
      const spent = catSpend[cat.key] || 0;
      if (limit > 0) {
        const pct = (spent / limit) * 100;
        if (pct >= 80) {
          budgetAlerts.push({
            key: cat.key,
            label: cat.label,
            emoji: cat.emoji,
            spent,
            limit,
            pct,
            isOver: pct >= 100,
          });
        }
      }
    });

    // Recent 5 expenses
    const recentExpenses = loadExpenses().slice(0, 5).map(e => ({
      ...e,
      meta: getCategoryMeta(e.category, categories),
    }));

    setData({ totalIncome, totalExpenses, netBalance, topCategory, recentExpenses, budgetAlerts, savingsRate });
  }, []);

  const { totalIncome, totalExpenses, netBalance, topCategory, recentExpenses, budgetAlerts, savingsRate } = data;
  const isPositive = netBalance >= 0;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        { paddingTop: Math.max(insets.top, 12) + 8, paddingBottom: 90 + insets.bottom }
      ]}
    >
      {/* Hero — Net Balance */}
      <LinearGradient
        colors={isPositive ? GRADIENTS.home.positive : GRADIENTS.home.negative}
        style={styles.hero}
      >
        <Text style={styles.heroLabel}>This Month's Balance</Text>
        <Text style={styles.heroAmount}>{formatCurrency(Math.abs(netBalance))}</Text>
        <Text style={styles.heroSub}>{isPositive ? '▲ Surplus' : '▼ Deficit'}</Text>
        {totalIncome > 0 && (
          <View style={styles.savingsRow}>
            <Ionicons name="trending-up" size={14} color="rgba(255,255,255,0.8)" />
            <Text style={styles.savingsText}>
              {savingsRate >= 0 ? savingsRate.toFixed(1) : '0.0'}% savings rate
            </Text>
          </View>
        )}
      </LinearGradient>

      {/* Income vs Expenses */}
      <View style={styles.row}>
        <View style={[styles.statCard, { borderLeftColor: COLORS.primary, borderLeftWidth: 4 }]}>
          <View style={styles.statIcon}>
            <Ionicons name="arrow-down-circle" size={22} color={COLORS.primary} />
          </View>
          <Text style={styles.statLabel}>Income</Text>
          <Text style={[styles.statAmount, { color: COLORS.primary }]}>{formatCurrency(totalIncome)}</Text>
        </View>
        <View style={[styles.statCard, { borderLeftColor: COLORS.danger, borderLeftWidth: 4 }]}>
          <View style={styles.statIcon}>
            <Ionicons name="arrow-up-circle" size={22} color={COLORS.danger} />
          </View>
          <Text style={styles.statLabel}>Expenses</Text>
          <Text style={[styles.statAmount, { color: COLORS.danger }]}>{formatCurrency(totalExpenses)}</Text>
        </View>
      </View>

      {/* Budget Alerts */}
      {budgetAlerts.length > 0 && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="warning" size={18} color={COLORS.warningDark} style={{ marginRight: 8 }} />
            <Text style={styles.cardTitle}>Budget Alerts</Text>
          </View>
          {budgetAlerts.map(alert => (
            <View key={alert.key} style={[styles.alertRow, { backgroundColor: alert.isOver ? COLORS.dangerFaint : COLORS.warningFaint }]}>
              <Text style={styles.alertEmoji}>{alert.emoji}</Text>
              <View style={{ flex: 1 }}>
                <View style={styles.alertTopRow}>
                  <Text style={styles.alertLabel}>{alert.label}</Text>
                  <Text style={[styles.alertPct, { color: alert.isOver ? COLORS.danger : COLORS.warningDark }]}>
                    {alert.pct.toFixed(0)}%
                  </Text>
                </View>
                <View style={styles.alertBarBg}>
                  <View style={[
                    styles.alertBarFill,
                    {
                      width: `${Math.min(alert.pct, 100)}%`,
                      backgroundColor: alert.isOver ? COLORS.danger : COLORS.warning,
                    }
                  ]} />
                </View>
                <Text style={styles.alertSub}>
                  {formatCurrency(alert.spent)} / {formatCurrency(alert.limit)}
                  {alert.isOver ? '  — Over budget!' : '  — Approaching limit'}
                </Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Top Category */}
      {topCategory && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="podium" size={18} color={COLORS.info} style={{ marginRight: 8 }} />
            <Text style={styles.cardTitle}>Top Spending Category</Text>
          </View>
          <View style={styles.topCatRow}>
            <Text style={styles.topCatEmoji}>{topCategory.emoji}</Text>
            <View>
              <Text style={styles.topCatLabel}>{topCategory.label}</Text>
              <Text style={styles.topCatAmount}>{formatCurrency(topCategory.amount)}</Text>
            </View>
          </View>
        </View>
      )}

      {/* Recent Transactions */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Ionicons name="time" size={18} color={COLORS.secondary} style={{ marginRight: 8 }} />
          <Text style={styles.cardTitle}>Recent Transactions</Text>
        </View>
        {recentExpenses.length === 0 && (
          <Text style={styles.emptyText}>No expenses this month yet.</Text>
        )}
        {recentExpenses.map(e => (
          <View key={e.id} style={styles.txRow}>
            <View style={styles.txIcon}>
              <Text style={{ fontSize: 18 }}>{e.meta.emoji}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.txCat}>{e.meta.label}</Text>
              <Text style={styles.txNote} numberOfLines={1}>{e.note}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.txAmount}>-{formatCurrency(e.amount)}</Text>
              <Text style={styles.txDate}>{dayjs(e.date).format('MMM D')}</Text>
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { paddingHorizontal: 16 },
  hero: { borderRadius: 24, padding: 28, alignItems: 'center', marginBottom: 16, marginTop: 10 },
  heroLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 14, fontWeight: '600', letterSpacing: 0.5 },
  heroAmount: { color: COLORS.white, fontSize: 42, fontWeight: '800', marginTop: 6 },
  heroSub: { color: 'rgba(255,255,255,0.8)', fontSize: 14, marginTop: 4, fontWeight: '600' },
  savingsRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10, backgroundColor: 'rgba(0,0,0,0.15)', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5 },
  savingsText: { color: 'rgba(255,255,255,0.9)', fontSize: 13, marginLeft: 6, fontWeight: '600' },
  row: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  statCard: { flex: 1, backgroundColor: COLORS.card, borderRadius: 18, padding: 16, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4 },
  statIcon: { marginBottom: 8 },
  statLabel: { fontSize: 12, color: COLORS.textMuted, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  statAmount: { fontSize: 18, fontWeight: '800', marginTop: 4 },
  card: { backgroundColor: COLORS.card, borderRadius: 20, padding: 20, marginBottom: 12, elevation: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 6 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: COLORS.secondary },
  alertRow: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, padding: 12, marginBottom: 8 },
  alertEmoji: { fontSize: 22, marginRight: 12 },
  alertTopRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  alertLabel: { fontSize: 14, fontWeight: '700', color: COLORS.secondary },
  alertPct: { fontSize: 14, fontWeight: '800' },
  alertBarBg: { height: 6, backgroundColor: COLORS.progressBg, borderRadius: 3, marginBottom: 4 },
  alertBarFill: { height: '100%', borderRadius: 3 },
  alertSub: { fontSize: 11, color: COLORS.textMuted },
  topCatRow: { flexDirection: 'row', alignItems: 'center' },
  topCatEmoji: { fontSize: 36, marginRight: 16 },
  topCatLabel: { fontSize: 20, fontWeight: '700', color: COLORS.secondary },
  topCatAmount: { fontSize: 16, fontWeight: '600', color: COLORS.danger, marginTop: 2 },
  txRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  txIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.inputBg, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  txCat: { fontSize: 14, fontWeight: '700', color: COLORS.secondary },
  txNote: { fontSize: 12, color: COLORS.textMuted, marginTop: 1 },
  txAmount: { fontSize: 14, fontWeight: '700', color: COLORS.danger },
  txDate: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  emptyText: { color: COLORS.textMuted, fontSize: 14, textAlign: 'center', paddingVertical: 10 },
});
