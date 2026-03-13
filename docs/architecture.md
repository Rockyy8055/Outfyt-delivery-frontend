# Outfit Partner Delivery App – Architecture Overview

## 1. Foundations
- **Framework**: Expo-managed React Native (TypeScript).
- **State & Data**
  - Global auth/order/wallet state via Zustand slices under `src/store`.
  - Server interactions wrapped with React Query hooks for caching, retries, and background refresh.
- **Backend**: Supabase (PostgreSQL, Auth, Realtime, Storage) accessed through typed services.
- **Navigation**: React Navigation (native stack + bottom tabs) with Root/Auth/Main tab stacks split under `src/navigation`.
- **Styling & UI**: Dark theme with neon accents, glassmorphism surfaces; theming via `src/constants/theme.ts` and `src/utils/theme.ts` helpers.
- **Animations**: React Native Reanimated for bottom sheets, toggles, and progress countdowns.
- **Maps & Location**: `react-native-maps`, `expo-location`, and Google Directions API wrappers in `src/services/locationService.ts`.
- **Notifications**: Firebase Cloud Messaging integration encapsulated in `src/services/notificationService.ts` (to be implemented) with backend sync to Supabase `notifications` table.

## 2. Directory Highlights
```
src/
 ├─ assets/             // Fonts, icons, Lottie files, mock data
 ├─ components/
 │   ├─ common/         // Typography, layout primitives, badges, toggles
 │   ├─ cards/          // Dashboard stat cards, order summary cards
 │   ├─ modals/         // Bottom sheets (incoming order, withdrawal, SOS)
 │   ├─ charts/         // Analytics charts using Victory Native / Reanimated
 │   ├─ buttons/        // Primary, outline, SOS floating button variants
 │   └─ inputs/         // Phone input, OTP keypad, bank detail forms
 ├─ navigation/         // RootNavigator, AuthNavigator, MainTabNavigator
 ├─ screens/            // Feature screens grouped by domain (auth, orders…)
 ├─ services/           // Supabase client, API wrappers (auth, orders, wallet, location, notifications)
 ├─ store/              // Zustand slices with selectors + actions
 ├─ utils/              // Formatters, validators, countdown helpers, hooks
 ├─ constants/          // Theme tokens, copy, API endpoints, enum maps
 └─ types/              // Shared TypeScript types/interfaces (DB, store, forms)
```

## 3. Authentication & Approval Flow
1. `SplashScreen`
   - Read Supabase session via `supabase.auth.getSession()`.
   - Hydrate Zustand auth store and prefetch profile (`fetchUserProfile`).
   - Navigate to `DashboardScreen` if session + `verification_status==='approved'`; otherwise Onboarding/Login/ProfileSetup as needed.
2. `LoginScreen`
   - Collect phone number, request OTP via `authService.sendOtp` (Supabase OTP).
   - Transition to `OTPVerification` using masked phone.
3. `OTPVerification`
   - Confirm OTP (`verifyOtp`). On success, upsert partner record and fetch profile.
   - Redirect: incomplete profile → `ProfileSetup`; otherwise `DashboardScreen`.
4. `ProfileSetup`
   - Multi-step form collecting personal, vehicle, compliance, and bank data.
   - Upload documents to Supabase Storage; create records in `delivery_partners`, `documents`, `bank_details` tables.
   - Set `verification_status='pending'`; display status and disable Online toggle until `approved`.

## 4. Orders Lifecycle
- **Realtime Subscription**: `orderService.subscribeToReadyOrders(partnerId)` listens on `orders` channel filtering `status='ready_for_pickup'` and `assigned_partner_id IS NULL`.
- **Incoming Order Modal**: Bottom sheet with countdown handled by Reanimated. Accept/Reject updates Supabase (`partner_assigned` or record rejection).
- **Pickup**: `PickupScreen` displays store info, map preview, and code. On confirmation, call `orderService.confirmPickup(orderId, code)` → set `status='picked_up'`.
- **Delivery**: `DeliveryScreen` manages navigation, customer contact, and code entry. Successful code verification marks `status='delivered'` and triggers wallet earnings mutation.
- **Completion**: Backend processes `delivered` → `completed`, calculates earnings and inserts `wallet_transactions` credit event.

## 5. Wallet & Earnings
- **WalletScreen** via React Query fetch of partner summary + transactions.
- Tabs for time ranges using `FlashList` or `SectionList` with aggregated stats.
- `WithdrawScreen` handles min ₹500 validation, payout method selection, and Supabase insert (`status='pending'`).
- `EarningsHistory` screen surfaces ledger with filters.

## 6. Analytics & Ratings
- `AnalyticsScreen` queries aggregated metrics through Supabase RPC (daily/weekly/monthly, averages).
- `ProfileScreen` displays average rating computed via Supabase view or aggregated query. `ratings` table writes handled post-delivery.
- Ratings prompt appears after delivery (future scope) but store type defined in types.

## 7. Safety & Notifications
- **SOS FAB** shown during active order; triggers native call + shares live location (Supabase function or external webhook).
- **Notifications**: Firebase token stored in Supabase. Service listens for key events (new order, earnings, weekly summary, account status) and logs into `notifications` table for in-app history.

## 8. Tech Debt & Future Hooks
- Reserve slices/queries for future features (batch delivery, incentives, leaderboard, surge heatmap, referrals). Maintain extensible enums and optional fields in types.
- Integrate feature flag utility under `utils/featureFlags.ts` to toggle upcoming modules without refactor.

## 9. Testing & Tooling
- Unit tests with Jest / React Testing Library (mobile). E2E via Detox (future).
- Linting with ESLint + Prettier; type safety enforced across services.

## 10. Key Principles
- Single source of truth in Zustand store; services memoized to avoid repeated client instantiation.
- Optimistic UI for accepts/rejects with rollbacks on Supabase error.
- Internationalization-ready copy via simple dictionary file in `constants/strings.ts`.
