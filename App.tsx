import 'react-native-gesture-handler';
import React, { useMemo, useState } from 'react';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { View, Platform } from 'react-native';

import ErrorBoundary from './src/components/common/ErrorBoundary';
import { ErrorFallback } from './src/components/common/ErrorFallback';
import RootNavigator from './src/navigation/RootNavigator';
import { theme } from './src/constants/theme';
import { navigationRef } from './src/navigation/navigationRef';
import { NetworkBanner } from './src/components/common/NetworkBanner';
import { useNetworkStatus } from './src/hooks/useNetworkStatus';
import { useRehydrateOnReconnect } from './src/hooks/useRehydrateOnReconnect';

const navigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: theme.palette.background,
    card: theme.palette.surface,
    text: theme.palette.textPrimary,
    primary: theme.palette.primary,
    border: theme.palette.border,
    notification: theme.palette.accent,
  },
};

export default function App() {
  const [queryClient] = useState(() => new QueryClient());
  const { isOffline } = useNetworkStatus();
  useRehydrateOnReconnect();

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: theme.palette.background }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <BottomSheetModalProvider>
            <ErrorBoundary fallbackRender={ErrorFallback}>
              <NavigationContainer theme={navigationTheme} ref={navigationRef}>
                <StatusBar style="light" translucent backgroundColor="transparent" hidden={false} />
                <View style={{ flex: 1, backgroundColor: theme.palette.background, paddingTop: Platform.OS === 'android' ? 24 : 0 }}>
                  <RootNavigator />
                </View>
                {isOffline ? <NetworkBanner /> : null}
              </NavigationContainer>
            </ErrorBoundary>
          </BottomSheetModalProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
