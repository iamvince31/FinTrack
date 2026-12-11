import React, { useState, useEffect, useRef } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Platform
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Picker } from "@react-native-picker/picker";
import { Ionicons } from "@expo/vector-icons";
import { useIsFocused } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { loadExpenses, loadBudgets, loadCategories, getCategoryMeta } from "../utils/storage";
import { COLORS, GRADIENTS, formatCurrency } from "../utils/theme";
import dayjs from "dayjs";

function SpendingBarChart({ data, maxValue }) {
  if (!data || data.length === 0) return null;
  const max = maxValue || Math.max(...data.map(d => d.value), 1);
  return (
    <View style={chartStyles.container}>
      <View style={chartStyles.barsRow}>
        {data.map((item, i) => {
          const heightPct = max > 0 ? (item.value / max) : 0;
          const barHeight = Math.max(heightPct * 120, item.value > 0 ? 4 : 0);
          return (
            <View key={i} style={chartStyles.barCol}>
              {item.value > 0 && (
                <Text style={chartStyles.barValue}>{formatCurrency(item.value, 0)}</Text>
              )}
              <View style={chartStyles.barBg}>
                <View style={[chartStyles.barFill, { height: barHeight }]} />
              </View>
              <Text style={chartStyles.barLabel} numberOfLines={1}>{item.label}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const chartStyles = StyleSheet.create({
  container: { marginTop: 8 },
  barsRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 160 },
  barCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', marginHorizontal: 2 },
  barBg: { width: '80%', height: 120, justifyContent: 'flex-end', backgroundColor: COLORS.inputBg, borderRadius: 6, overflow: 'hidden' },
  barFill: { width: '100%', backgroundColor: COLORS.info, borderRadius: 6 },
  barValue: { fontSize: 8, color: COLORS.textMuted, marginBottom: 2, textAlign: 'center' },
  barLabel: { fontSize: 9, color: COLORS.textSecondary, marginTop: 4, textAlign: 'center', fontWeight: '600' },
});

export default function AnalyticsScreen() {
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState("Month");
  const [categories, setCategories] = useState([]);
  const [stats, setStats] = useState({ total: 0, count: 0, average: 0, breakdown: [] });
  const [detailedInsights, setDetailedInsights] = useState([]);
  const [spendingTrends, setSpendingTrends] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [chartData, setChartData] = useState([]);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [insightsGenerated, setInsightsGenerated] = useState(false);
  const requestIdRef = useRef(0);

  useEffect(() => {
    return () => {
      requestIdRef.current += 1;
    };
  }, []);

  useEffect(() => {
    if (isFocused) {
      requestIdRef.current += 1;
      calculateAnalytics();
      setInsightsLoading(false);
      setInsightsGenerated(false);
      setDetailedInsights([]);
      setSpendingTrends([]);
      setRecommendations([]);
    }
  }, [isFocused, filter]);

  const calculateAnalytics = React.useCallback(() => {
    const allExpenses = loadExpenses();
    const loadedCategories = loadCategories();
    setCategories(loadedCategories);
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

    // Build chart data
    let chartData = [];
    if (filter === 'Day') {
      // Hours 0–23 grouped by 3-hour blocks
      const blocks = Array(8).fill(0);
      filteredExpenses.forEach(e => {
        const hour = dayjs(e.date).hour();
        blocks[Math.floor(hour / 3)] += e.amount;
      });
      chartData = blocks.map((value, i) => ({ label: `${i * 3}h`, value }));
    } else if (filter === 'Week') {
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const totals = Array(7).fill(0);
      filteredExpenses.forEach(e => { totals[dayjs(e.date).day()] += e.amount; });
      chartData = totals.map((value, i) => ({ label: days[i], value }));
    } else if (filter === 'Month') {
      // Group by week of month (W1–W4/W5)
      const weeks = Array(5).fill(0);
      filteredExpenses.forEach(e => {
        const week = Math.min(Math.floor((dayjs(e.date).date() - 1) / 7), 4);
        weeks[week] += e.amount;
      });
      chartData = weeks.map((value, i) => ({ label: `W${i + 1}`, value })).filter((_, i) => i < 4 || weeks[4] > 0);
    } else if (filter === 'Year') {
      const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
      const totals = Array(12).fill(0);
      filteredExpenses.forEach(e => { totals[dayjs(e.date).month()] += e.amount; });
      chartData = totals.map((value, i) => ({ label: months[i], value }));
    }
    setChartData(chartData);
  }, [filter]);

  const generateInsights = React.useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setInsightsLoading(true);
    await new Promise(resolve => setTimeout(resolve, 600));
    if (reqId !== requestIdRef.current) return;

    const allExpenses = loadExpenses();
    const budgets = loadBudgets();
    const loadedCategories = loadCategories();
    setCategories(loadedCategories);
    const now = dayjs();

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

    const activeCategories = loadedCategories.filter(c => c.active);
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
          description: `${cat.label} spending of ${formatCurrency(spent, 0)} has exceeded the monthly budget limit of ${formatCurrency(limit, 0)} by ${overPercent.toFixed(1)}%. This represents a significant overspend in a single category.`
        });
      } else if (spent < limit * 0.2 && limit > 100) {
        insights.push({
          type: 'warning',
          title: `Low ${cat.label} Expense Recorded`,
          description: `${cat.label} expense of only ${formatCurrency(spent, 0)} is unusually low compared to the monthly budget of ${formatCurrency(limit, 0)}, suggesting either a partial payment or data entry error.`
        });
      } else if (spent <= limit * 0.7) {
        insights.push({
          type: 'info',
          title: `${cat.label} Within Budget`,
          description: `${cat.label} expense of ${formatCurrency(spent, 0)} is well within the monthly limit of ${formatCurrency(limit, 0)}, showing good control in this category.`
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
    if (maxExpense && monthTotal > 0 && maxExpense.amount > monthTotal * 0.4 && monthExpenses.length > 1) {
      const maxLabel = getCategoryMeta(maxExpense.category, loadedCategories).label;
      insights.push({
        type: 'warning',
        title: 'Large Single Transaction Detected',
        description: `A single ${maxLabel} expense of ${formatCurrency(maxExpense.amount, 0)} accounts for ${((maxExpense.amount / monthTotal) * 100).toFixed(0)}% of your total monthly spending. Review if this is a one-time or recurring expense.`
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

    // Savings recommendation (always based on current month's breakdown)
    const monthBreakdown = Object.keys(categorySpend)
      .map(cat => ({
        category: cat,
        amount: categorySpend[cat],
        percent: monthTotal > 0 ? (categorySpend[cat] / monthTotal) * 100 : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    if (monthBreakdown.length > 0) {
      const topCat = monthBreakdown[0];
      if (topCat.percent > 40) {
        const savings20 = topCat.amount * 0.2;
        const topLabel = getCategoryMeta(topCat.category, loadedCategories).label;
        recs.push({
          priority: 'medium',
          title: `Diversify ${topLabel} Spending`,
          description: `${topLabel.toUpperCase()} accounts for ${topCat.percent.toFixed(0)}% of this month's spending. Reducing it by 20% would save ${formatCurrency(savings20, 0)}/month or ${formatCurrency(savings20 * 12, 0)}/year.`
        });
      }
    }

    // Emergency fund recommendation
    const projectedMonthly = dailyRate * daysInMonth;
    recs.push({
      priority: 'low',
      title: 'Create Emergency Savings Buffer',
      description: `Based on your projected monthly spending of ${formatCurrency(projectedMonthly, 0)}, aim to save at least ${formatCurrency(projectedMonthly * 3, 0)} as 3-month emergency fund.`
    });

    setDetailedInsights(insights);
    setSpendingTrends(trends);
    setRecommendations(recs);
    setInsightsLoading(false);
    setInsightsGenerated(true);
  }, []);

  const getPriorityStyle = (priority) => {
    switch (priority) {
      case 'high': return { bg: COLORS.dangerFaint, text: COLORS.dangerDark };
      case 'medium': return { bg: COLORS.warningMedFaint, text: COLORS.warningDark };
      case 'low': return { bg: COLORS.infoFaint, text: COLORS.infoDark };
      default: return { bg: COLORS.inputBg, text: COLORS.textSecondary };
    }
  };

  const getInsightBorderColor = (type) => {
    switch (type) {
      case 'danger': return COLORS.dangerLight;
      case 'warning': return COLORS.warningLight;
      case 'info': return COLORS.infoLight;
      default: return COLORS.border;
    }
  };

  const getInsightIcon = (type) => {
    switch (type) {
      case 'danger': return { name: 'alert-circle', color: COLORS.dangerDark };
      case 'warning': return { name: 'alert-circle-outline', color: COLORS.warningDark };
      case 'info': return { name: 'information-circle', color: COLORS.infoDark };
      default: return { name: 'ellipse', color: COLORS.textMuted };
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.contentContainer,
        { paddingTop: Math.max(insets.top, 12) + 8, paddingBottom: 90 + insets.bottom }
      ]}
    >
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
            itemStyle={Platform.OS === 'ios' ? { height: 50, fontSize: 15 } : undefined}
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
          <Text style={[styles.statValue, { color: COLORS.danger }]}>{formatCurrency(stats.total)}</Text>
        </View>
        <View style={[styles.statBox, { borderBottomColor: COLORS.info, borderBottomWidth: 3 }]}>
          <Text style={styles.statLabel}>Transactions</Text>
          <Text style={[styles.statValue, { color: COLORS.info }]}>{stats.count}</Text>
        </View>
        <View style={[styles.statBox, { borderBottomColor: COLORS.primary, borderBottomWidth: 3 }]}>
          <Text style={styles.statLabel}>Avg Transaction</Text>
          <Text style={[styles.statValue, { color: COLORS.primary }]}>{formatCurrency(stats.average)}</Text>
        </View>
      </View>

      {chartData.some(d => d.value > 0) && (
        <View style={[styles.breakdownCard, { marginBottom: 20 }]}>
          <Text style={styles.breakdownTitle}>Spending Chart</Text>
          <SpendingBarChart data={chartData} />
        </View>
      )}

      <View style={styles.breakdownCard}>
        <Text style={styles.breakdownTitle}>Category Breakdown</Text>
        {stats.breakdown.map((item) => {
          const meta = getCategoryMeta(item.category, categories);
          return (
            <View key={item.category} style={styles.categoryRow}>
              <View style={styles.rowInfo}>
                <Text style={styles.catName}>{meta.emoji} {meta.label.toUpperCase()}</Text>
                <Text style={styles.catAmount}>{formatCurrency(item.amount)} <Text style={styles.percentInline}>({item.percent.toFixed(0)}%)</Text></Text>
              </View>
              <View style={styles.barBg}>
                <View style={[styles.barFill, { width: `${Math.min(item.percent, 100)}%` }]} />
              </View>
            </View>
          );
        })}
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
  container: { flex: 1, backgroundColor: COLORS.background },
  contentContainer: { paddingHorizontal: 16 },
  hero: { borderRadius: 24, padding: 30, alignItems: 'center', marginBottom: 16, marginTop: 10 },
  heroTitle: { color: COLORS.white, fontSize: 28, fontWeight: "bold", textAlign: 'center' },
  heroSubtitle: { color: '#BFDBFE', fontSize: 14, marginTop: 4, textAlign: 'center' },
  // Controls row
  controlsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 16 },
  filterDropdown: { flex: 1, backgroundColor: COLORS.card, borderRadius: 12, overflow: 'hidden', elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, borderWidth: 1, borderColor: COLORS.border },
  picker: Platform.OS === 'android' ? { height: 50, width: '100%' } : { width: '100%' },
  generateBtn: { flexShrink: 0, backgroundColor: COLORS.secondary, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, paddingHorizontal: 16, elevation: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4 },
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