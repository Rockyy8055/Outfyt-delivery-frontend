import React, { useEffect } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuthStore } from '../store/useAuthStore';
import { useOrderStore } from '../store/useOrderStore';
import SplashScreen from '../screens/auth/SplashScreen';
import AuthNavigator from './AuthNavigator';
import MainTabNavigator from './MainTabNavigator';
import PickupScreen from '../screens/orders/PickupScreen';
import DeliveryScreen from '../screens/orders/DeliveryScreen';
import OrderDetailsScreen from '../screens/orders/OrderDetailsScreen';
import IncomingOrderModal from '../screens/home/IncomingOrderModal';
import { RootStackParamList } from './types';
import { navigationRef } from './navigationRef';

type RootNavigatorProps = {
  navigationReady: boolean;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

const RootNavigator: React.FC<RootNavigatorProps> = ({ navigationReady }) => {
  const { sessionChecked, initialize, isAuthenticated, isProfileComplete, partner, hasDeferredProfile } = useAuthStore();
  const currentActiveOrder = useOrderStore((state) => state.currentActiveOrder);
  const incomingOrder = useOrderStore((state) => state.incomingOrder);
  const resetIncoming = useOrderStore((state) => state.resetIncoming);
  const initializeActiveOrder = useOrderStore((state) => state.initializeActiveOrder);
  const subscribeToIncomingOrders = useOrderStore((state) => state.subscribeToIncomingOrders);
  const unsubscribeIncomingOrders = useOrderStore((state) => state.unsubscribeIncomingOrders);
  const clearActiveOrder = useOrderStore((state) => state.clearActiveOrder);

  useEffect(() => {
    initialize();
  }, [initialize]);

  useEffect(() => {
    if (!isAuthenticated || !partner?.id) {
      unsubscribeIncomingOrders();
      clearActiveOrder();
      return;
    }

    initializeActiveOrder(partner.id);
    subscribeToIncomingOrders(partner.id);

    return () => {
      unsubscribeIncomingOrders();
    };
  }, [isAuthenticated, partner?.id, initializeActiveOrder, subscribeToIncomingOrders, unsubscribeIncomingOrders, clearActiveOrder]);

  useEffect(() => {
    if (!navigationReady) {
      return;
    }

    const currentRoute = navigationRef.getCurrentRoute()?.name;

    if (currentActiveOrder) {
      if (currentActiveOrder.status === 'partner_assigned' && currentRoute !== 'Pickup') {
        navigationRef.navigate('Pickup', { orderId: currentActiveOrder.id });
      } else if (currentActiveOrder.status === 'picked_up' && currentRoute !== 'Delivery') {
        navigationRef.navigate('Delivery', { orderId: currentActiveOrder.id });
      } else if (currentActiveOrder.status === 'completed') {
        clearActiveOrder();
        if (currentRoute !== 'Main') {
          navigationRef.navigate('Main');
        }
      }
    } else if (currentRoute === 'Pickup' || currentRoute === 'Delivery') {
      navigationRef.navigate('Main');
    }
  }, [currentActiveOrder, clearActiveOrder, navigationReady]);

  return (
    <>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          animation: 'fade',
        }}
      >
        {!sessionChecked ? (
          <Stack.Screen name="Splash" component={SplashScreen} />
        ) : !isAuthenticated || (!isProfileComplete && !hasDeferredProfile) ? (
          <Stack.Screen name="Auth" component={AuthNavigator} />
        ) : (
          <Stack.Screen name="Main" component={MainTabNavigator} />
        )}
        <Stack.Screen name="Pickup" component={PickupScreen} />
        <Stack.Screen name="Delivery" component={DeliveryScreen} />
        <Stack.Screen name="OrderDetails" component={OrderDetailsScreen} />
      </Stack.Navigator>

      <IncomingOrderModal order={incomingOrder} visible={Boolean(incomingOrder)} onClose={resetIncoming} />
    </>
  );
};

export default RootNavigator;
