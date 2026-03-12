import React, { useState, useEffect } from "react";
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  Alert, FlatList, KeyboardAvoidingView, Platform
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Picker } from "@react-native-picker/picker";
import { Ionicons } from "@expo/vector-icons";
import { useIsFocused } from "@react-navigation/native";
import { loadExpenses, addExpense, deleteExpenseById, loadCategories } from "../utils/storage";
import { COLORS, GRADIENTS } from "../utils/theme";

const ExpenseItem = React.memo(({ item, onDelete, getEmoji }) => (
  <View style={styles.historyItem}>
    <View style={styles.historyLeft}>
      <View style={styles.iconCircle}><Text>{getEmoji(item.category)}</Text></View>
      <View>
        <Text style={styles.historyCategory}>{item.category.toUpperCase()}</Text>
        <Text style={styles.historyNote}>{item.note}</Text>
        <Text style={styles.historyDate}>{new Date(item.date).toLocaleDateString()}</Text>
      </View>
    </View>
    <View style={styles.historyRight}>
      <Text style={styles.historyAmount}>-₱{item.amount.toFixed(2)}</Text>
      <TouchableOpacity onPress={() => onDelete(item.id)} style={styles.deleteBtn}>
        <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
      </TouchableOpacity>
    </View>
  </View>
));

export default function ExpensesScreen() {
  const isFocused = useIsFocused();
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [allExpenses, setAllExpenses] = useState([]);
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    if (isFocused) {
      fetchData();
    }
  }, [isFocused]);

  const fetchData = React.useCallback(() => {
    const data = loadExpenses();
    const cats = loadCategories();
    setAllExpenses(data);
    setCategories(cats);
  }, []);

  const handleAddExpense = React.useCallback(() => {
    if (!category || !amount) {
      Alert.alert("Error", "Please select a category and enter an amount.");
      return;
    }

    const newExpense = {
      id: Date.now().toString(),
      category: category.toLowerCase(),
      amount: parseFloat(amount),
      note: note || "No description",
      date: new Date().toISOString(),
    };

    addExpense(newExpense);
    setAllExpenses(prev => [newExpense, ...prev]);

    setCategory(""); setAmount(""); setNote("");
  }, [category, amount, note]);

  const deleteExpense = React.useCallback((id) => {
    Alert.alert("Delete", "Remove this record?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          deleteExpenseById(id);
          setAllExpenses(prev => prev.filter(item => item.id !== id));
        }
      }
    ]);
  }, []);


  const getEmoji = React.useCallback((catKey) => {
    const found = categories.find(c => c.key === catKey);
    if (found) return found.emoji;
    const fallback = { food: "🍽️", grocery: "🛒", rent: "🏠", bills: "📄", fare: "🚕", other: "💸" };
    return fallback[catKey] || "💰";
  }, [categories]);

  const activeCategories = React.useMemo(() => categories.filter(c => c.active), [categories]);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
      <FlatList
        data={allExpenses}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <ExpenseItem item={item} onDelete={deleteExpense} getEmoji={getEmoji} />}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={5}
        removeClippedSubviews={true}
        contentContainerStyle={[styles.container, { paddingBottom: 100 }]}
        ListHeaderComponent={
          <>
            <LinearGradient colors={GRADIENTS.expenses} style={styles.hero}>
              <Text style={styles.heroTitle}>Track Your Spending</Text>
              <Text style={styles.heroSubtitle}>Stay on budget on smart expense tracking</Text>
            </LinearGradient>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Add Expense</Text>
              <View style={styles.pickerWrapper}>
                <Picker selectedValue={category} onValueChange={(item) => setCategory(item)}>
                  <Picker.Item label="Select category" value="" />
                  {activeCategories.map(cat => (
                    <Picker.Item key={cat.key} label={`${cat.emoji} ${cat.label}`} value={cat.key} />
                  ))}
                </Picker>
              </View>
              <TextInput placeholder="Amount (₱)" keyboardType="numeric" value={amount} onChangeText={setAmount} style={styles.input} placeholderTextColor={COLORS.textMuted} />
              <TextInput placeholder="Note" value={note} onChangeText={setNote} style={styles.input} placeholderTextColor={COLORS.textMuted} />
              <TouchableOpacity style={styles.button} onPress={handleAddExpense} activeOpacity={0.8}>
                <Ionicons name="add-circle-outline" size={20} color={COLORS.white} style={{ marginRight: 8 }} />
                <Text style={styles.buttonText}>Add Expense</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.recentTitle}>Recent Transactions</Text>
          </>
        }
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, backgroundColor: COLORS.background },
  hero: { borderRadius: 20, padding: 24, marginBottom: 20, marginTop: 10, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { color: COLORS.white, fontSize: 26, fontWeight: "bold", textAlign: 'center' },
  heroSubtitle: { color: COLORS.border, fontSize: 14, marginTop: 4, textAlign: 'center' },

  card: { backgroundColor: COLORS.card, borderRadius: 20, padding: 20, elevation: 4, marginBottom: 25, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8 },
  cardTitle: { fontSize: 20, fontWeight: "700", marginBottom: 12, color: COLORS.secondary },
  pickerWrapper: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, marginBottom: 10 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, padding: 12, marginBottom: 10, fontSize: 15, color: COLORS.textPrimary },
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
  historyAmount: { color: COLORS.danger, fontWeight: "bold", fontSize: 15 },
  deleteBtn: { marginTop: 5, padding: 5 }
});