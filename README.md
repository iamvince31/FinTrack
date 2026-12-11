# FinTrack — Personal Finance Tracker

> A mobile-first personal finance app built with React Native and Expo. Track expenses and income, manage budgets, set savings goals, and gain insights into your spending habits — all stored locally on your device with no account required.

[![Expo SDK](https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo)](https://expo.dev)
[![React Native](https://img.shields.io/badge/React%20Native-0.88-61DAFB?logo=react)](https://reactnative.dev)
[![Platform](https://img.shields.io/badge/Platform-Android%20%7C%20iOS-lightgrey)](https://reactnative.dev)
[![License](https://img.shields.io/badge/License-Not%20specified-lightgrey)](#license)

---

## Table of Contents

1. [Overview](#overview)
2. [Features](#features)
3. [Screenshots](#screenshots)
4. [Tech Stack](#tech-stack)
5. [System Requirements](#system-requirements)
6. [Installation](#installation)
7. [Project Structure](#project-structure)
8. [Database Schema](#database-schema)
9. [Navigation](#navigation)
10. [Settings and Configuration](#settings-and-configuration)
11. [Building for Production](#building-for-production)
12. [Known Issues and Limitations](#known-issues-and-limitations)
13. [Roadmap](#roadmap)
14. [License](#license)

---

## Overview

FinTrack is a fully offline personal finance tracker for Android and iOS. All data is stored in a local SQLite database on the device — no backend server, no cloud sync, no account registration.

**Version:** 1.0.0  
**Package:** `com.budgettracker.app`  
**Status:** Active development

---

## Features

### 🏠 Dashboard (Home)
- Monthly net balance with surplus/deficit indicator
- Savings rate calculation
- Side-by-side income vs. expenses summary
- Budget alerts for categories at or above 80% of their limit
- Top spending category for the month
- Last 5 transactions at a glance

### 💸 Transactions
- Unified screen for expenses and income with an Expenses / Income toggle
- Add expenses with category, amount, note, and optional recurring flag
- Add income with category, amount, note, and recurring flag
- Edit any expense via a bottom-sheet modal
- Delete expenses and income with confirmation
- **Search** by note or category name in real time
- **Filter** by date range (This Month / Last Month / All Time) and category
- **Pagination** — 15 records per page with numbered page controls and Previous/Next buttons
- Recurring expenses auto-log each month on a set day of month

### 💰 Budget
- Set monthly spending limits per category
- Visual progress bars with over-budget detection
- Alert banners when a category reaches 80% or exceeds 100% of its limit
- Push notifications fired automatically when budget thresholds are crossed
- Add custom categories with emoji picker
- Toggle categories on/off without deleting them
- Delete custom (non-built-in) categories
- Month reset prompt to acknowledge new-month progress reset
- Yearly projection per category

### 📊 Analytics
- Filter by Day / Week / Month / Year
- Spending bar chart (pure React Native, no external chart library)
  - Day → 3-hour time blocks
  - Week → day of week bars
  - Month → weekly bars (W1–W4)
  - Year → monthly bars
- Category breakdown with percentage progress bars
- **Generate Insights** button produces:
  - Detailed per-category insights (over-budget, low spend, large transactions)
  - Spending trends (% vs. budget limit)
  - Actionable recommendations with priority badges

### 🚩 Savings Goals
- Create goals with a name, target amount, and emoji
- Deposit savings toward any goal
- Progress bar with percentage and remaining amount
- Completion detection with congratulations alert
- Completed goals display a ✅ badge

### ⚙️ Settings
- **Currency selector** — 10 supported currencies (PHP, USD, EUR, GBP, JPY, AUD, CAD, SGD, KRW, INR). Symbol updates live across the entire app via React Context.
- **Daily reminder** — schedule a local push notification at a custom time to remind you to log expenses.

---

## Screenshots

> Screenshots are not yet included in this repository. Add device screenshots to `assets/screenshots/` and update the paths below.

| Home | Transactions | Budget |
|------|-------------|--------|
| _Coming soon_ | _Coming soon_ | _Coming soon_ |

| Analytics | Goals | Settings |
|-----------|-------|---------|
| _Coming soon_ | _Coming soon_ | _Coming soon_ |

---

## Tech Stack

| Category | Technology | Version |
|---|---|---|
| Framework | React Native | 0.88.2 |
| Platform | Expo | SDK 58 |
| Language | JavaScript (ES2022) | — |
| Navigation | React Navigation (Bottom Tabs) | 7.x |
| Database | Expo SQLite (local, on-device) | ~58.0.18 |
| Gradients | Expo Linear Gradient | ~58.0.4 |
| Icons | @expo/vector-icons (Ionicons) | ^15.0.2 |
| Notifications | Expo Notifications | ~58.1.11 |
| Dates | Day.js | ^1.11.19 |
| Category Picker | @react-native-picker/picker | 2.11.4 |
| Safe Area | react-native-safe-area-context | ~5.11.1 |
| Build Service | EAS Build (Expo) | — |

**No backend.** All data is stored in a SQLite database file on the device using `expo-sqlite`.

---

## System Requirements

| Requirement | Minimum |
|---|---|
| Node.js | 22, 24, or 26 (LTS) |
| npm | 10+ |
| Expo CLI | Latest |
| EAS CLI | 3.0.0+ (for builds) |
| Android | API level 24+ (Android 7.0+) |
| iOS | iOS 16+ |
| Expo Go | For development previews |

> **Node 25 is not supported.** Use Node 22, 24, or 26.

---

## Installation

### 1. Clone the repository

```bash
git clone https://github.com/your-username/FinTrack.git
cd FinTrack
```

### 2. Install dependencies

```bash
npm install
```

### 3. Start the development server

```bash
npx expo start
```

Scan the QR code with the **Expo Go** app (Android/iOS) to run on your device, or press `a` to open an Android emulator.

```bash
# Android emulator
npx expo start --android

# iOS simulator (macOS only)
npx expo start --ios
```

> No environment variables or database setup is required. The SQLite database is created automatically on first launch.

---

## Project Structure

```
FinTrack/
├── App.js                        # Root component — DB init, recurring expense processor, navigation
├── index.js                      # Entry point (registerRootComponent)
├── app.json                      # Expo app configuration
├── eas.json                      # EAS Build profiles (preview APK, production AAB)
├── package.json
│
├── assets/
│   ├── icon.png                  # App icon
│   ├── adaptive-icon.png         # Android adaptive icon foreground
│   ├── splash-icon.png           # Splash screen image
│   └── favicon.png               # Web favicon
│
├── navigation/
│   └── TabNavigator.js           # Bottom tab navigator (6 tabs)
│
├── screens/
│   ├── HomeScreen.js             # Dashboard — balance, alerts, recent transactions
│   ├── TransactionsScreen.js     # Combined expenses + income with search, filter, pagination
│   ├── GoalsScreen.js            # Savings goals — create, deposit, track progress
│   ├── BudgetScreen.js           # Category budget limits, progress, alerts
│   ├── AnalyticsScreen.js        # Spending chart, category breakdown, AI-style insights
│   ├── SettingsScreen.js         # Currency picker, notification settings
│   ├── ExpensesScreen.js         # Legacy standalone expenses screen (kept for reference)
│   └── IncomeScreen.js           # Legacy standalone income screen (kept for reference)
│
└── utils/
    ├── database.js               # SQLite setup, table creation, migrations, seeding
    ├── storage.js                # All DB read/write functions (expenses, income, budgets, goals, settings)
    ├── CurrencyContext.js        # React Context — active currency + format() helper
    ├── notifications.js          # Expo Notifications helpers (permissions, schedule, budget alerts)
    └── theme.js                  # Centralized design tokens (COLORS, GRADIENTS, formatCurrency)
```

---

## Database Schema

The SQLite database (`budget.db`) is created automatically on first launch. No migrations need to be run manually.

### Tables

#### `expenses`
| Column | Type | Description |
|---|---|---|
| `id` | TEXT PK | Unique ID (`timestamp_random`) |
| `category` | TEXT | Category key (e.g. `food`, `rent`) |
| `amount` | REAL | Amount spent |
| `note` | TEXT | Description |
| `date` | TEXT | ISO 8601 timestamp |
| `recurring` | INTEGER | 1 = recurring, 0 = one-time |

#### `income`
| Column | Type | Description |
|---|---|---|
| `id` | TEXT PK | Unique ID |
| `category` | TEXT | Income category (e.g. `salary`, `freelance`) |
| `amount` | REAL | Amount received |
| `note` | TEXT | Description |
| `date` | TEXT | ISO 8601 timestamp |
| `recurring` | INTEGER | 1 = recurring |

#### `budgets`
| Column | Type | Description |
|---|---|---|
| `category` | TEXT PK | Category key |
| `amount` | REAL | Monthly limit |

#### `categories`
| Column | Type | Description |
|---|---|---|
| `key` | TEXT PK | Unique category key |
| `label` | TEXT | Display name |
| `emoji` | TEXT | Emoji icon |
| `active` | INTEGER | 1 = visible, 0 = hidden |
| `builtIn` | INTEGER | 1 = default, 0 = user-created |

**Default categories:** Food 🍽️, Grocery 🛒, Rent 🏠, Bills 📄, Fare 🚕, Other 💸

#### `recurring_expenses`
| Column | Type | Description |
|---|---|---|
| `id` | TEXT PK | Unique ID |
| `category` | TEXT | Category key |
| `amount` | REAL | Amount to auto-log |
| `note` | TEXT | Description |
| `day_of_month` | INTEGER | Day (1–28) to auto-log each month |
| `last_logged` | TEXT | `YYYY-MM` of last auto-log |

#### `savings_goals`
| Column | Type | Description |
|---|---|---|
| `id` | TEXT PK | Unique ID |
| `title` | TEXT | Goal name |
| `target_amount` | REAL | Target to reach |
| `saved_amount` | REAL | Amount saved so far |
| `emoji` | TEXT | Emoji icon |
| `created_at` | TEXT | ISO 8601 creation date |
| `completed` | INTEGER | 1 = goal reached |

#### `settings`
| Column | Type | Description |
|---|---|---|
| `key` | TEXT PK | Setting key (e.g. `currency`) |
| `value` | TEXT | Setting value (e.g. `USD`) |

---

## Navigation

The app uses a bottom tab bar with 6 tabs:

| Tab | Icon | Screen |
|---|---|---|
| Home | `home` | Dashboard |
| Transactions | `swap-vertical` | Expenses + Income |
| Goals | `flag` | Savings Goals |
| Budget | `wallet` | Budget Management |
| Analytics | `bar-chart` | Spending Analytics |
| Settings | `settings` | App Settings |

---

## Settings and Configuration

### Currency
Navigate to **Settings → Currency** and tap any currency to switch. The symbol updates live across all screens. Supported currencies:

`PHP` `USD` `EUR` `GBP` `JPY` `AUD` `CAD` `SGD` `KRW` `INR`

### Daily Reminder Notification
Navigate to **Settings → Notifications**, toggle **Daily Reminder** on, set your preferred time (24-hour format), and tap **Save Time**. The notification fires every day at that time.

### Recurring Expenses
When adding an expense, toggle **Recurring** on and enter the day of month (1–28). On every subsequent app launch, `processRecurringExpenses()` checks for any recurring templates whose day has passed this month and hasn't been logged yet, and auto-inserts the expense.

---

## Building for Production

### Prerequisites

```bash
npm install -g eas-cli
eas login
```

### Preview build (installable APK — Android)

```bash
eas build -p android --profile preview
```

Produces a `.apk` file you can download and install directly on any Android device.

### Production build (Play Store — AAB)

```bash
eas build -p android --profile production
```

Produces an `.aab` for submission to the Google Play Store.

### iOS build (Simulator)

```bash
eas build -p ios --profile preview
```

> An Apple Developer account is required for device/TestFlight builds.

### Run natively (requires Android Studio / Xcode)

```bash
npx expo run:android
npx expo run:ios
```

---

## Known Issues and Limitations

| Issue | Detail |
|---|---|
| No cloud sync | All data is local to the device. Uninstalling the app deletes all data. |
| No data export | There is no CSV or PDF export feature yet. |
| No biometric lock | The app has no PIN or biometric protection. |
| No dark mode | Only a light theme is implemented. |
| Recurring expenses — income only | Recurring logic covers expenses only; income recurrence is flagged but not auto-logged. |
| iOS notification scheduling | Expo Notifications daily triggers require a physical device on iOS; simulators may not fire. |
| No multi-user support | The app is designed for single-user use only. |

---

## Roadmap

| Feature | Status |
|---|---|
| Data export (CSV) | Planned |
| Dark mode | Planned |
| Cloud backup / sync | Planned |
| Biometric / PIN lock | Planned |
| Recurring income auto-log | Planned |
| Multiple accounts / wallets | Planned |
| Bill due date reminders | Planned |
| Net worth tracker | Planned |
| Widget support | Planned |

---

## License

No license has been specified for this project. All rights are reserved by the author until a license is added.

---

<p align="center">Built with ❤️ using React Native + Expo</p>
