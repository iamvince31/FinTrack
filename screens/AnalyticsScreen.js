import React, { useState, useEffect } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Picker } from "@react-native-picker/picker";
import { Ionicons } from "@expo/vector-icons";
import { useIsFocused } from "@react-navigation/native";
import { loadExpenses, loadBudgets, loadCategories } from "../utils/storage";
import { COLORS, GRADIENTS } from "../utils/theme";
import dayjs from "dayjs";

export default function AnalyticsScreen() {
  const isFocused = useIsFocused();
  const [filter, setFilter] = useState("Month");
  const [stats, setStats] = useState({ total: 0, count: 0, average: 0, breakdown: [] });
  const [detailedInsights, setDetailedInsights] = useState([]);
  const [spendingTrends, setSpendingTrends] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [insightsGenerated, setInsightsGenerated] = useState(false);

  useEffect(() => {
    if (isFocused) {
      calculateAnalytics();
      setInsightsGenerated(false);
      setDetailedInsights([]);
      setSpendingTrends([]);
      setRecommendations([]);
    }
  }, [isFocused, filter]);

  const calculateAnalytics = React.useCallback(() => {
    const allExpenses = loadExpenses();
    const now = dayjs();

    const filteredExpenses = allExpenses.filter(item => {
      const itemDate = dayjs(item.date);
      if (filter === "Day") return itemDate.isSame(now, 'day');
      if (filter === "Week") return itemDate.isSame(now, 'week');
      if (filter === "Month") return itemDate.isSame(now, 'month');
      if (filter === "Year") return itemDate.isSame(now, 'year');
      return false;
    });

    const total = filteredExpenses.reduce((sum, item) => sum + item.amount, 0);
    const count = filteredExpenses.length;

    const group = filteredExpenses.reduce((acc, item) => {
      const cat = item.category.toLowerCase();
      acc[cat] = (acc[cat] || 0) + item.amount;
      return acc;
    }, {});

    const breakdown = Object.keys(group).map(cat => ({
      category: cat,
      amount: group[cat],
      percent: total > 0 ? (group[cat] / total) * 100 : 0
    })).sort((a, b) => b.amount - a.amount);

    setStats({ total, count, average: count > 0 ? total / count : 0, breakdown });
  }, [filter]);

  const generateInsights = React.useCallback(async () => {
    setInsightsLoading(true);
    await new Promise(resolve => setTimeout(resolve, 1000));

    const allExpenses = loadExpenses();
    const budgets = loadBudgets();
    const categories = loadCategories();
    const now = dayjs();

    // ... (rest of logic stays same, just wrapped)
    const monthExpenses = allExpenses.filter(item => dayjs(item.date).isSame(now, 'month'));
    const monthTotal = monthExpenses.reduce((sum, item) => sum + item.amount, 0);
    const dayOfMonth = now.date();
    const daysInMonth = now.daysInMonth();
    const dailyRate = dayOfMonth > 0 ? monthTotal / dayOfMonth : 0;

    // Category spending
    const categorySpend = {};
    monthExpenses.forEach(exp => {
      const cat = exp.category.toLowerCase();
      categorySpend[cat] = (categorySpend[cat] || 0) + exp.amount;
    });

    // Unique days with spending
    const spendingDays = new Set(monthExpenses.map(e => dayjs(e.date).format('YYYY-MM-DD'))).size;

    const activeCategories = categories.filter(c => c.active);
    const insights = [];
    const trends = [];
    const recs = [];

    if (monthExpenses.length === 0) {
      insights.push({
        type: 'info',
        title: 'No Expenses Recorded',
        description: 'Start logging your daily expenses to unlock detailed insights, spending trends, and personalized recommendations.'
      });
      setDetailedInsights(insights);
      setSpendingTrends([]);
      setRecommendations([]);
      setInsightsLoading(false);
      setInsightsGenerated(true);
      return;
    }

    // === DETAILED INSIGHTS ===
    activeCategories.forEach(cat => {
      const spent = categorySpend[cat.key] || 0;
      const limit = parseFloat(budgets[cat.key]) || 0;
      if (limit <= 0 || spent <= 0) return;

      const overPercent = ((spent - limit) / limit) * 100;

      if (spent > limit) {
        insights.push({
          type: 'danger',
          title: `${cat.label} Budget Exceeded`,
          description: `${cat.label} spending of ₱${spent.toFixed(0)} has exceeded the monthly budget limit of ₱${limit.toFixed(0)} by ${overPercent.toFixed(1)}%. This represents a significant overspend in a single category.`
        });
      } else if (spent < limit * 0.2 && limit > 100) {
        insights.push({
          type: 'warning',
          title: `Low ${cat.label} Expense Recorded`,
          description: `${cat.label} expense of only ₱${spent.toFixed(0)} is unusually low compared to the monthly budget of ₱${limit.toFixed(0)}, suggesting either a partial payment or data entry error.`
        });
      } else if (spent <= limit * 0.7) {
        insights.push({
          type: 'info',
          title: `${cat.label} Within Budget`,
          description: `${cat.label} expense of ₱${spent.toFixed(0)} is well within the monthly limit of ₱${limit.toFixed(0)}, showing good control in this category.`
        });
      }
    });

    // Single day spending pattern
    if (spendingDays <= 2 && monthExpenses.length >= 3) {
      insights.push({
        type: 'warning',
        title: 'Single Day Spending Pattern',
        description: `All recorded expenses occurred on ${spendingDays === 1 ? 'a single day' : 'just 2 days'}. This could indicate bulk logging rather than daily tracking, which may affect insight accuracy.`
      });
    }

    // High single transaction
    const maxExpense = monthExpenses.reduce((max, e) => e.amount > max.amount ? e : max, monthExpenses[0]);
    if (maxExpense && maxExpense.amount > monthTotal * 0.4 && monthExpenses.length > 1) {
      insights.push({
        type: 'warning',
        title: 'Large Single Transaction Detected',
        description: `A single ${maxExpense.category} expense of ₱${maxExpense.amount.toFixed(0)} accounts for ${((maxExpense.amount / monthTotal) * 100).toFixed(0)}% of your total monthly spending. Review if this is a one-time or recurring expense.`
      });
    }

    // === SPENDING TRENDS ===
    activeCategories.forEach(cat => {
      const spent = categorySpend[cat.key] || 0;
      const limit = parseFloat(budgets[cat.key]) || 0;
      if (limit <= 0) return;

      const percentDiff = ((spent - limit) / limit) * 100;
      const isOver = spent > limit;

      let description = '';
      if (isOver) {
        description = `${cat.label} spending exceeded budget by ${percentDiff.toFixed(1)}%, indicating potential overspending or bulk purchasing`;
      } else if (spent > limit * 0.8) {
        description = `${cat.label} spending at ${((spent / limit) * 100).toFixed(0)}% of budget allocation suggests spending is approaching the limit`;
      } else if (spent > 0) {
        description = `${cat.label} spending at ${((spent / limit) * 100).toFixed(0)}% of budget allocation suggests controlled expenses`;
      } else {
        return; // skip categories with no spending
      }

      trends.push({
        emoji: cat.emoji,
        label: cat.label,
        percentChange: percentDiff,
        isUp: isOver,
        description
      });
    });

    // Sort trends: over budget first, then by absolute percent
    trends.sort((a, b) => Math.abs(b.percentChange) - Math.abs(a.percentChange));

    // === RECOMMENDATIONS ===
    // Overspending recommendations
    activeCategories.forEach(cat => {
      const spent = categorySpend[cat.key] || 0;
      const limit = parseFloat(budgets[cat.key]) || 0;
      if (limit <= 0) return;

      if (spent > limit) {
        recs.push({
          priority: 'high',
          title: `Implement ${cat.label} Budget Controls`,
          description: `Set up spending alerts and consider meal planning to avoid large ${cat.label.toLowerCase()} overspends. Break down ${cat.label.toLowerCase()} shopping into weekly trips rather than bulk purchases.`
        });
      }
    });

    // Daily tracking recommendation
    if (spendingDays < dayOfMonth * 0.3 && dayOfMonth > 5) {
      recs.push({
        priority: 'medium',
        title: 'Establish Daily Expense Tracking',
        description: 'Record expenses throughout the month rather than on single days to better monitor spending patterns and budget adherence.'
      });
    }

    // Budget setup recommendation
    const catsWithoutBudget = activeCategories.filter(c => {
      const limit = parseFloat(budgets[c.key]) || 0;
      return limit <= 0 && (categorySpend[c.key] || 0) > 0;
    });
    if (catsWithoutBudget.length > 0) {
      const names = catsWithoutBudget.map(c => c.label).join(', ');
      recs.push({
        priority: 'high',
        title: 'Set Budget Limits',
        description: `You have spending in ${names} but no budget limits set. Go to the Budget tab to set monthly limits for better financial control.`
      });
    }

    // Savings recommendation
    if (stats.breakdown.length > 0) {
      const topCat = stats.breakdown[0];
      if (topCat.percent > 40) {
        const savings20 = topCat.amount * 0.2;
        recs.push({
          priority: 'medium',
          title: `Diversify ${topCat.category.charAt(0).toUpperCase() + topCat.category.slice(1)} Spending`,
          description: `${topCat.category.toUpperCase()} accounts for ${topCat.percent.toFixed(0)}% of total spending. Reducing it by 20% would save ₱${savings20.toFixed(0)}/month or ₱${(savings20 * 12).toFixed(0)}/year.`
        });
      }
    }

    // Emergency fund recommendation
    const projectedMonthly = dailyRate * daysInMonth;
    recs.push({
      priority: 'low',
      title: 'Create Emergency Savings Buffer',
      description: `Based on your projected monthly spending of ₱${projectedMonthly.toFixed(0)}, aim to save at least ₱${(projectedMonthly * 3).toFixed(0)} as 3-month emergency fund.`
    });

    setDetailedInsights(insights);
    setSpendingTrends(trends);
    setRecommendations(recs);
    setInsightsLoading(false);
    setInsightsGenerated(true);
  }, [stats.breakdown]);

  const getEmoji = (cat) => {
    const emojis = { food: "🍽️", grocery: "🛒", rent: "🏠", bills: "📄", fare: "🚕", other: "💸" };
    return emojis[cat] || "💰";
  };

  const getPriorityStyle = (priority) => {
    switch (priority) {
      case 'high': return { bg: '#FEE2E2', text: '#DC2626' };
      case 'medium': return { bg: '#FEF3C7', text: '#D97706' };
      case 'low': return { bg: '#DBEAFE', text: '#2563EB' };
      default: return { bg: COLORS.inputBg, text: COLORS.textSecondary };
    }
  };

  const getInsightBorderColor = (type) => {
    switch (type) {
      case 'danger': return '#FCA5A5';
      case 'warning': return '#FDE68A';
      case 'info': return '#93C5FD';
      default: return COLORS.border;
    }
  };

  const getInsightIcon = (type) => {
    switch (type) {
      case 'danger': return { name: 'alert-circle', color: '#DC2626' };
      case 'warning': return { name: 'alert-circle-outline', color: '#D97706' };
      case 'info': return { name: 'information-circle', color: '#2563EB' };
      default: return { name: 'ellipse', color: COLORS.textMuted };
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 100 }}>
      <LinearGradient colors={GRADIENTS.analytics} style={styles.hero}>
        <Text style={styles.heroTitle}>Spending Insights</Text>
        <Text style={styles.heroSubtitle}>Analysis of your financial habits</Text>
      </LinearGradient>

      {/* Filter + Generate Row */}
      <View style={styles.controlsRow}>
        <View style={styles.filterDropdown}>
          <Picker
            selectedValue={filter}
            onValueChange={(val) => setFilter(val)}
            style={styles.picker}
            dropdownIconColor={COLORS.textSecondary}
          >
            <Picker.Item label="Today" value="Day" />
            <Picker.Item label="Week" value="Week" />
            <Picker.Item label="Month" value="Month" />
            <Picker.Item label="Year" value="Year" />
          </Picker>
        </View>
        <TouchableOpacity
          style={styles.generateBtn}
          onPress={generateInsights}
          activeOpacity={0.8}
          disabled={insightsLoading}
        >
          {insightsLoading ? (
            <ActivityIndicator color={COLORS.white} size="small" />
          ) : (
            <>
              <Ionicons name="bar-chart" size={16} color={COLORS.white} style={{ marginRight: 6 }} />
              <Text style={styles.generateBtnText}>Generate Insights</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.statsGrid}>
        <View style={[styles.statBox, { borderBottomColor: COLORS.danger, borderBottomWidth: 3 }]}>
          <Text style={styles.statLabel}>Total Spent</Text>
          <Text style={[styles.statValue, { color: COLORS.danger }]}>₱{stats.total.toFixed(2)}</Text>
        </View>
        <View style={[styles.statBox, { borderBottomColor: COLORS.info, borderBottomWidth: 3 }]}>
          <Text style={styles.statLabel}>Transactions</Text>
          <Text style={[styles.statValue, { color: COLORS.info }]}>{stats.count}</Text>
        </View>
        <View style={[styles.statBox, { borderBottomColor: COLORS.primary, borderBottomWidth: 3 }]}>
          <Text style={styles.statLabel}>Avg Transaction</Text>
          <Text style={[styles.statValue, { color: COLORS.primary }]}>₱{stats.average.toFixed(2)}</Text>
        </View>
      </View>

      <View style={styles.breakdownCard}>
        <Text style={styles.breakdownTitle}>Category Breakdown</Text>
        {stats.breakdown.map((item) => (
          <View key={item.category} style={styles.categoryRow}>
            <View style={styles.rowInfo}>
              <Text style={styles.catName}>{getEmoji(item.category)} {item.category.toUpperCase()}</Text>
              <Text style={styles.catAmount}>₱{item.amount.toFixed(2)} <Text style={styles.percentInline}>({item.percent.toFixed(0)}%)</Text></Text>
            </View>
            <View style={styles.barBg}>
              <View style={[styles.barFill, { width: `${item.percent}%` }]} />
            </View>
          </View>
        ))}
        {stats.count === 0 && <Text style={styles.emptyText}>No data for this period.</Text>}
      </View>

      {/* ========== INSIGHTS RESULTS ========== */}
      {insightsGenerated && (
        <>
          {/* DETAILED INSIGHTS */}
          {detailedInsights.length > 0 && (
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Detailed Insights</Text>
              {detailedInsights.map((insight, index) => {
                const iconInfo = getInsightIcon(insight.type);
                return (
                  <View key={index} style={[styles.insightCard, { borderLeftColor: getInsightBorderColor(insight.type), backgroundColor: getInsightBorderColor(insight.type) + '12' }]}>
                    <View style={styles.insightTitleRow}>
                      <Ionicons name={iconInfo.name} size={20} color={iconInfo.color} style={{ marginRight: 8 }} />
                      <Text style={styles.insightTitle}>{insight.title}</Text>
                    </View>
                    <Text style={styles.insightDesc}>{insight.description}</Text>
                  </View>
                );
              })}
            </View>
          )}

          {/* SPENDING TRENDS */}
          {spendingTrends.length > 0 && (
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Spending Trends</Text>
              {spendingTrends.map((trend, index) => (
                <View key={index} style={styles.trendCard}>
                  <View style={styles.trendHeader}>
                    <View style={styles.trendLeft}>
                      <Text style={{ fontSize: 20 }}>{trend.emoji}</Text>
                      <Text style={styles.trendLabel}>{trend.label}</Text>
                    </View>
                    <View style={styles.trendRight}>
                      <Ionicons
                        name={trend.isUp ? "trending-up" : "trending-down"}
                        size={20}
                        color={trend.isUp ? COLORS.danger : COLORS.primary}
                      />
                      <Text style={[styles.trendPercent, { color: trend.isUp ? COLORS.danger : COLORS.primary }]}>
                        {trend.percentChange > 0 ? '+' : ''}{trend.percentChange.toFixed(1)}%
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.trendDesc}>{trend.description}</Text>
                </View>
              ))}
            </View>
          )}

          {/* RECOMMENDATIONS */}
          {recommendations.length > 0 && (
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Recommendations</Text>
              {recommendations.map((rec, index) => {
                const priorityStyle = getPriorityStyle(rec.priority);
                return (
                  <View key={index} style={styles.recCard}>
                    <View style={styles.recHeader}>
                      <Text style={styles.recTitle}>{rec.title}</Text>
                      <View style={[styles.priorityBadge, { backgroundColor: priorityStyle.bg }]}>
                        <Text style={[styles.priorityText, { color: priorityStyle.text }]}>{rec.priority}</Text>
                      </View>
                    </View>
                    <Text style={styles.recDesc}>{rec.description}</Text>
                  </View>
                );
              })}
            </View>
          )}

          {/* Regenerate */}
          <TouchableOpacity style={styles.regenBtn} onPress={generateInsights} activeOpacity={0.8}>
            <Ionicons name="refresh" size={18} color={COLORS.info} style={{ marginRight: 6 }} />
            <Text style={styles.regenText}>Regenerate Insights</Text>
          </TouchableOpacity>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background, padding: 16 },
  hero: { borderRadius: 24, padding: 30, alignItems: 'center', marginBottom: 16, marginTop: 10 },
  heroTitle: { color: COLORS.white, fontSize: 28, fontWeight: "bold", textAlign: 'center' },
  heroSubtitle: { color: '#BFDBFE', fontSize: 14, marginTop: 4, textAlign: 'center' },
  // Controls row
  controlsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  filterDropdown: { backgroundColor: COLORS.card, borderRadius: 12, overflow: 'hidden', width: '40%', elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, borderWidth: 1, borderColor: COLORS.border },
  picker: { height: 48, width: '100%' },
  generateBtn: { backgroundColor: COLORS.secondary, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, paddingHorizontal: 18, elevation: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4 },
  generateBtnText: { color: COLORS.white, fontWeight: '700', fontSize: 14 },
  statsGrid: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  statBox: { backgroundColor: COLORS.card, padding: 15, borderRadius: 16, width: '31%', elevation: 2, alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4 },
  statLabel: { fontSize: 10, color: COLORS.textMuted, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 0.5 },
  statValue: { fontSize: 14, fontWeight: '800', marginTop: 4 },
  breakdownCard: { backgroundColor: COLORS.card, borderRadius: 24, padding: 25, elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8 },
  breakdownTitle: { fontSize: 18, fontWeight: '800', marginBottom: 20, color: COLORS.secondary },
  categoryRow: { marginBottom: 20 },
  rowInfo: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  catName: { fontSize: 13, fontWeight: '700', color: COLORS.secondary },
  catAmount: { fontSize: 14, fontWeight: '700', color: COLORS.secondary },
  percentInline: { fontSize: 13, fontWeight: '600', color: COLORS.textMuted },
  barBg: { height: 8, backgroundColor: COLORS.progressBg, borderRadius: 4 },
  barFill: { height: '100%', borderRadius: 4, backgroundColor: COLORS.info },
  emptyText: { textAlign: "center", color: COLORS.textMuted, marginTop: 10, fontSize: 14 },
  // Sections
  sectionCard: { backgroundColor: COLORS.card, borderRadius: 24, padding: 20, marginTop: 20, elevation: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8 },
  sectionTitle: { fontSize: 20, fontWeight: '800', color: COLORS.secondary, marginBottom: 16 },
  // Detailed Insights
  insightCard: { borderLeftWidth: 4, borderRadius: 14, padding: 16, marginBottom: 12 },
  insightTitleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  insightTitle: { fontSize: 15, fontWeight: '700', color: COLORS.secondary, flex: 1 },
  insightDesc: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 20 },
  // Spending Trends
  trendCard: { backgroundColor: COLORS.inputBg, borderRadius: 14, padding: 16, marginBottom: 12 },
  trendHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  trendLeft: { flexDirection: 'row', alignItems: 'center' },
  trendLabel: { fontSize: 16, fontWeight: '700', color: COLORS.secondary, marginLeft: 10 },
  trendRight: { flexDirection: 'row', alignItems: 'center' },
  trendPercent: { fontSize: 15, fontWeight: '800', marginLeft: 6 },
  trendDesc: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 19 },
  // Recommendations
  recCard: { backgroundColor: COLORS.inputBg, borderRadius: 14, padding: 16, marginBottom: 12 },
  recHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
  recTitle: { fontSize: 15, fontWeight: '700', color: COLORS.secondary, flex: 1, marginRight: 10 },
  priorityBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  priorityText: { fontSize: 11, fontWeight: '700' },
  recDesc: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 20 },
  // Regenerate
  regenBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 14, marginTop: 16 },
  regenText: { color: COLORS.info, fontWeight: '700', fontSize: 14 },
});