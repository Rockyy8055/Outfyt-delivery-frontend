import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import MapView, { Marker, Polyline, Region } from 'react-native-maps';
import * as Location from 'expo-location';
import { useFocusEffect, useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Linking } from 'react-native';
import { shallow } from 'zustand/shallow';

import { theme } from '../../constants/theme';
import { supabase } from '../../services/supabase';
import { OrderRecord } from '../../types/supabase';
import { useOrderStore } from '../../store/useOrderStore';
import PrimaryButton from '../../components/buttons/PrimaryButton';
import { formatDistance } from '../../utils/formatters';
import { RootStackParamList } from '../../navigation/types';
import { handleSupabaseError } from '../../utils/handleSupabaseError';

type PickupRoute = RouteProp<RootStackParamList, 'Pickup'>;

const PickupScreen: React.FC = () => {
  const navigation = useNavigation();
  const route = useRoute<PickupRoute>();
  const orderIdParam = route.params?.orderId ?? null;

  const { currentActiveOrder, updateActiveOrder, subscribeToActiveOrder, unsubscribeActiveOrder } = useOrderStore(
    (state) => ({
      currentActiveOrder: state.currentActiveOrder,
      updateActiveOrder: state.updateActiveOrder,
      subscribeToActiveOrder: state.subscribeToActiveOrder,
      unsubscribeActiveOrder: state.unsubscribeActiveOrder,
    }),
    shallow
  );

  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [loadingLocation, setLoadingLocation] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const order = currentActiveOrder && (!orderIdParam || currentActiveOrder.id === orderIdParam) ? currentActiveOrder : null;

  useFocusEffect(
    useCallback(() => {
      if (!order?.id) return undefined;
      subscribeToActiveOrder(order.id);
      return () => {
        unsubscribeActiveOrder();
      };
    }, [order?.id, subscribeToActiveOrder, unsubscribeActiveOrder])
  );

  useFocusEffect(
    useCallback(() => {
      if (!order) return undefined;

      let subscription: Location.LocationSubscription | null = null;
      let isMounted = true;

      const requestLocation = async () => {
        setLoadingLocation(true);
        try {
          const { status } = await Location.requestForegroundPermissionsAsync();
          if (status !== Location.PermissionStatus.GRANTED) {
            Alert.alert('Permission needed', 'Location access is required to guide you to the pickup point.');
            return;
          }

          const current = await Location.getCurrentPositionAsync({});
          if (isMounted) {
            setLocation(current);
          }

          subscription = await Location.watchPositionAsync(
            {
              accuracy: Location.Accuracy.High,
              distanceInterval: 25,
            },
            (loc) => {
              if (isMounted) {
                setLocation(loc);
              }
            }
          );
        } catch (error) {
          const message = handleSupabaseError(error as Error, 'location.watch');
          Alert.alert('Location unavailable', message);
        } finally {
          if (isMounted) {
            setLoadingLocation(false);
          }
        }
      };

      requestLocation();

      return () => {
        isMounted = false;
        subscription?.remove();
      };
    }, [order])
  );

  useEffect(() => {
    if (!order) {
      navigation.navigate('Main' as never);
    }
  }, [order, navigation]);

  const storeCoords = useMemo(() => {
    if (order?.store_lat && order?.store_lng) {
      return {
        latitude: order.store_lat,
        longitude: order.store_lng,
      };
    }
    return null;
  }, [order?.store_lat, order?.store_lng]);

  const currentCoords = useMemo(() => {
    if (!location) return null;
    const { latitude, longitude } = location.coords;
    return { latitude, longitude };
  }, [location]);

  const region: Region | undefined = useMemo(() => {
    if (storeCoords && currentCoords) {
      const latitude = (storeCoords.latitude + currentCoords.latitude) / 2;
      const longitude = (storeCoords.longitude + currentCoords.longitude) / 2;
      const latDelta = Math.max(Math.abs(storeCoords.latitude - currentCoords.latitude) * 2, 0.01);
      const lngDelta = Math.max(Math.abs(storeCoords.longitude - currentCoords.longitude) * 2, 0.01);
      return {
        latitude,
        longitude,
        latitudeDelta: latDelta,
        longitudeDelta: lngDelta,
      };
    }

    if (storeCoords) {
      return {
        latitude: storeCoords.latitude,
        longitude: storeCoords.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      };
    }

    if (currentCoords) {
      return {
        latitude: currentCoords.latitude,
        longitude: currentCoords.longitude,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      };
    }

    return undefined;
  }, [storeCoords, currentCoords]);

  const routePolyline = useMemo(() => {
    if (!storeCoords || !currentCoords) return [];
    return [currentCoords, storeCoords];
  }, [storeCoords, currentCoords]);

  const openMaps = useCallback(() => {
    if (storeCoords) {
      const url = `https://www.google.com/maps/dir/?api=1&destination=${storeCoords.latitude},${storeCoords.longitude}&travelmode=driving`;
      Linking.openURL(url).catch(() => Alert.alert('Navigation unavailable', 'Unable to open Google Maps on this device.'));
      return;
    }

    if (order?.store_address) {
      const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(order.store_address)}&travelmode=driving`;
      Linking.openURL(url).catch(() => Alert.alert('Navigation unavailable', 'Unable to open Google Maps on this device.'));
      return;
    }

    Alert.alert('No location data', 'Store location information is not available for this order.');
  }, [order?.store_address, storeCoords]);

  const handleConfirmPickup = useCallback(async () => {
    if (!order) return;

    try {
      setConfirming(true);
      const { data, error } = await supabase
        .from('orders')
        .update({ status: 'picked_up' })
        .eq('id', order.id)
        .select('*')
        .single();

      if (error) {
        throw error;
      }

      updateActiveOrder(data as OrderRecord);
      navigation.navigate('Delivery' as never, { orderId: order.id } as never);
    } catch (error) {
      const message = handleSupabaseError(error as Error, 'pickup.confirm');
      Alert.alert('Pickup failed', message);
    } finally {
      setConfirming(false);
    }
  }, [navigation, order, updateActiveOrder]);

  if (!order) {
    return null;
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.heading}>{order.store_name ?? 'Pickup location'}</Text>
          {order.store_address ? <Text style={styles.subheading}>{order.store_address}</Text> : null}
        </View>
        <View style={styles.badge}>
          <Ionicons name="locate" size={16} color={theme.palette.background} />
          <Text style={styles.badgeText}>{formatDistance(order.distance_km)}</Text>
        </View>
      </View>

      <View style={styles.mapWrapper}>
        {region ? (
          <MapView style={styles.map} region={region} showsUserLocation loadingEnabled>
            {storeCoords ? (
              <Marker coordinate={storeCoords} title={order.store_name ?? 'Store'} description={order.store_address ?? undefined}>
                <Ionicons name="storefront" size={28} color={theme.palette.accent} />
              </Marker>
            ) : null}
            {routePolyline.length === 2 ? (
              <Polyline coordinates={routePolyline} strokeWidth={3} strokeColor={theme.palette.primaryNeon} />
            ) : null}
          </MapView>
        ) : (
          <View style={styles.mapPlaceholder}>
            <Ionicons name="map" size={32} color={theme.palette.muted} />
            <Text style={styles.placeholderText}>
              {loadingLocation ? 'Fetching your location…' : 'Location data unavailable. Ensure GPS is enabled.'}
            </Text>
          </View>
        )}

        <TouchableOpacity style={styles.navigateButton} onPress={openMaps}>
          <Ionicons name="navigate" size={18} color={theme.palette.background} />
          <Text style={styles.navigateText}>Navigate via Google Maps</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Pickup code</Text>
        <View style={styles.codeCard}>
          <Text style={styles.codeText}>{order.pickup_code}</Text>
          <Text style={styles.codeHelper}>Share this code with store staff to collect the order.</Text>
        </View>
      </View>

      <PrimaryButton label="Confirm Pickup" onPress={handleConfirmPickup} loading={confirming} />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.palette.background,
  },
  content: {
    padding: theme.spacing.xl,
    gap: theme.spacing.xl,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  heading: {
    ...theme.typography.headingLg,
    color: theme.palette.textPrimary,
  },
  subheading: {
    ...theme.typography.body,
    color: theme.palette.textSecondary,
    marginTop: theme.spacing.xs,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    backgroundColor: theme.palette.primary,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radii.pill,
  },
  badgeText: {
    ...theme.typography.caption,
    color: theme.palette.background,
  },
  mapWrapper: {
    borderRadius: theme.radii.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: theme.palette.glassStroke,
  },
  map: {
    height: 240,
    width: '100%',
  },
  mapPlaceholder: {
    height: 240,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.palette.surface,
  },
  placeholderText: {
    ...theme.typography.body,
    color: theme.palette.muted,
    textAlign: 'center',
    paddingHorizontal: theme.spacing.lg,
  },
  navigateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.palette.primaryNeon,
    paddingVertical: theme.spacing.sm,
  },
  navigateText: {
    ...theme.typography.body,
    color: theme.palette.background,
    fontWeight: '600',
  },
  section: {
    gap: theme.spacing.md,
  },
  sectionLabel: {
    ...theme.typography.caption,
    color: theme.palette.textSecondary,
  },
  codeCard: {
    backgroundColor: theme.palette.surface,
    borderRadius: theme.radii.lg,
    padding: theme.spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.palette.glassStroke,
    gap: theme.spacing.sm,
  },
  codeText: {
    ...theme.typography.headingXL,
    color: theme.palette.primaryNeon,
    letterSpacing: 8,
  },
  codeHelper: {
    ...theme.typography.body,
    color: theme.palette.textSecondary,
    textAlign: 'center',
  },
});

export default memo(PickupScreen);
