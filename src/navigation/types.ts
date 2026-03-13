export type RootStackParamList = {
  AuthStack: undefined;
  MainStack: undefined;
  PickupScreen: { orderId: string } | undefined;
  DeliveryScreen: { orderId: string } | undefined;
  OrderDetailsScreen: { orderId: string } | undefined;
};

export type AuthStackParamList = {
  Onboarding: undefined;
  Login: undefined;
  OTPVerification: { phone: string };
  ProfileSetup: { phone: string } | undefined;
};

export type HomeStackParamList = {
  Dashboard: undefined;
  OrderDetails: { orderId: string } | undefined;
  Pickup: { orderId: string } | undefined;
  Delivery: { orderId: string } | undefined;
};

export type OrdersStackParamList = {
  OrdersHome: undefined;
  OrderDetails: { orderId: string } | undefined;
};

export type WalletStackParamList = {
  WalletOverview: undefined;
  EarningsHistory: undefined;
  Withdraw: undefined;
};

export type ProfileStackParamList = {
  ProfileHome: undefined;
  EditProfile: undefined;
  Documents: undefined;
  BankDetails: undefined;
  ProfileSetup: undefined;
};

export type NotificationsStackParamList = {
  NotificationsFeed: undefined;
};
