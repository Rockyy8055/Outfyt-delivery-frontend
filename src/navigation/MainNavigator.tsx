import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import DashboardScreen from '../screens/home/DashboardScreen';
import OrdersScreen from '../screens/orders/OrdersScreen';
import WalletScreen from '../screens/wallet/WalletScreen';
import EarningsHistory from '../screens/wallet/EarningsHistory';
import WithdrawScreen from '../screens/wallet/WithdrawScreen';
import AnalyticsScreen from '../screens/analytics/AnalyticsScreen';
import ProfileScreen from '../screens/profile/ProfileScreen';
import EditProfile from '../screens/profile/EditProfile';
import DocumentsScreen from '../screens/profile/DocumentsScreen';
import BankDetailsScreen from '../screens/profile/BankDetailsScreen';
import NotificationsScreen from '../screens/notifications/NotificationsScreen';
import { theme } from '../constants/theme';
import {
  HomeStackParamList,
  OrdersStackParamList,
  WalletStackParamList,
  ProfileStackParamList,
  NotificationsStackParamList,
} from './types';

const Tab = createBottomTabNavigator();
const HomeStack = createNativeStackNavigator<HomeStackParamList>();
const OrdersStack = createNativeStackNavigator<OrdersStackParamList>();
const WalletStack = createNativeStackNavigator<WalletStackParamList>();
const ProfileStack = createNativeStackNavigator<ProfileStackParamList>();
const NotificationsStack = createNativeStackNavigator<NotificationsStackParamList>();

const HomeStackNavigator = () => (
  <HomeStack.Navigator screenOptions={{ headerShown: false }}>
    <HomeStack.Screen name="Dashboard" component={DashboardScreen} />
  </HomeStack.Navigator>
);

const OrdersStackNavigator = () => (
  <OrdersStack.Navigator screenOptions={{ headerShown: false }}>
    <OrdersStack.Screen name="OrdersHome" component={OrdersScreen} />
  </OrdersStack.Navigator>
);

const WalletStackNavigator = () => (
  <WalletStack.Navigator screenOptions={{ headerShown: false }}>
    <WalletStack.Screen name="WalletOverview" component={WalletScreen} />
    <WalletStack.Screen name="EarningsHistory" component={EarningsHistory} />
    <WalletStack.Screen name="Withdraw" component={WithdrawScreen} />
  </WalletStack.Navigator>
);

const ProfileStackNavigator = () => (
  <ProfileStack.Navigator screenOptions={{ headerShown: false }}>
    <ProfileStack.Screen name="ProfileHome" component={ProfileScreen} />
    <ProfileStack.Screen name="EditProfile" component={EditProfile} />
    <ProfileStack.Screen name="Documents" component={DocumentsScreen} />
    <ProfileStack.Screen name="BankDetails" component={BankDetailsScreen} />
  </ProfileStack.Navigator>
);

const NotificationsStackNavigator = () => (
  <NotificationsStack.Navigator screenOptions={{ headerShown: false }}>
    <NotificationsStack.Screen name="NotificationsFeed" component={NotificationsScreen} />
  </NotificationsStack.Navigator>
);

const renderIcon = (name: React.ComponentProps<typeof Ionicons>['name'], focused: boolean) => (
  <Ionicons
    name={name}
    size={22}
    color={focused ? theme.palette.primaryNeon : theme.palette.muted}
  />
);

const MainTabNavigator = () => (
  <Tab.Navigator
    screenOptions={{
      headerShown: false,
      tabBarStyle: {
        backgroundColor: theme.palette.surface,
        borderTopColor: 'transparent',
        height: 72,
        paddingBottom: 12,
        paddingTop: 12,
      },
      tabBarActiveTintColor: theme.palette.primaryNeon,
      tabBarInactiveTintColor: theme.palette.muted,
      tabBarLabelStyle: {
        fontSize: 12,
      },
    }}
  >
    <Tab.Screen
      name="Home"
      component={HomeStackNavigator}
      options={{
        tabBarIcon: ({ focused }) => renderIcon(focused ? 'rocket' : 'rocket-outline', focused),
        tabBarLabel: 'Home',
      }}
    />
    <Tab.Screen
      name="Orders"
      component={OrdersStackNavigator}
      options={{
        tabBarIcon: ({ focused }) => renderIcon(focused ? 'cube' : 'cube-outline', focused),
      }}
    />
    <Tab.Screen
      name="Wallet"
      component={WalletStackNavigator}
      options={{
        tabBarIcon: ({ focused }) => renderIcon(focused ? 'wallet' : 'wallet-outline', focused),
      }}
    />
    <Tab.Screen
      name="Analytics"
      component={AnalyticsScreen}
      options={{
        tabBarIcon: ({ focused }) => renderIcon(focused ? 'analytics' : 'analytics-outline', focused),
      }}
    />
    <Tab.Screen
      name="Profile"
      component={ProfileStackNavigator}
      options={{
        tabBarIcon: ({ focused }) => renderIcon(focused ? 'person' : 'person-outline', focused),
      }}
    />
    <Tab.Screen
      name="Notifications"
      component={NotificationsStackNavigator}
      options={{
        tabBarIcon: ({ focused }) => renderIcon(focused ? 'notifications' : 'notifications-outline', focused),
        tabBarLabel: 'Alerts',
      }}
    />
  </Tab.Navigator>
);

export default MainTabNavigator;
