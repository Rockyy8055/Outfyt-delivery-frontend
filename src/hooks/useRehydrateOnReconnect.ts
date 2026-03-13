import { useEffect } from 'react';
import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import { useAuthStore } from '../store/useAuthStore';
import { useOrderStore } from '../store/useOrderStore';
import { walletService } from '../services/walletService';

export const useRehydrateOnReconnect = () => {
  const { partner } = useAuthStore();
  const { initializeActiveOrder, triggerWalletRefresh } = useOrderStore();
  const partnerId = partner?.id ?? null;

  useEffect(() => {
    let wasOffline = false;

    const unsubscribe = NetInfo.addEventListener((state: NetInfoState) => {
      const isOnline = state.isConnected === true && state.isInternetReachable === true;
      if (isOnline && wasOffline && partnerId) {
        // Rehydrate critical data on reconnect
        (async () => {
          try {
            await initializeActiveOrder(partnerId);
            triggerWalletRefresh();
          } catch (error) {
            // Silently ignore; UI will handle via normal flows
          }
        })();
      }
      wasOffline = !isOnline;
    });

    return () => unsubscribe();
  }, [partnerId, initializeActiveOrder, triggerWalletRefresh]);
};
