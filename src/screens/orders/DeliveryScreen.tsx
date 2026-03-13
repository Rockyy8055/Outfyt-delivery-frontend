import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Linking,
} from 'react-native';
import MapView, { Marker, Polyline, Region } from 'react-native-maps';
import * as Location from 'expo-location';
import { RouteProp, useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import NeonTextInput from '../../components/inputs/NeonTextInput';
import PrimaryButton from '../../components/buttons/PrimaryButton';
import { theme } from '../../constants/theme';
import { RootStackParamList } from '../../navigation/types';
import { useOrderStore } from '../../store/useOrderStore';
import { formatDistance } from '../../utils/formatters';
import { handleSupabaseError } from '../../utils/handleSupabaseError';
import { shallow } from 'zustand/shallow';

type DeliveryRoute = RouteProp<RootStackParamList, 'Delivery'>;

const DeliveryScreen: React.FC = () => {
  const navigation = useNavigation();
  const route = useRoute<DeliveryRoute>();
  const orderId = route.params?.orderId;

  const {
    currentActiveOrder,
    updateActiveOrder,
    subscribeToActiveOrder,
    unsubscribeActiveOrder,
    confirmDelivery,
  } = useOrderStore(
    (state) => ({
      currentActiveOrder: state.currentActiveOrder,
      updateActiveOrder: state.updateActiveOrder,
      subscribeToActiveOrder: state.subscribeToActiveOrder,
      unsubscribeActiveOrder: state.unsubscribeActiveOrder,
      confirmDelivery: state.confirmDelivery,
    }),
    shallow
  );

  const order = currentActiveOrder && (!orderId || currentActiveOrder.id === orderId) ? currentActiveOrder : null;

  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [loadingLocation, setLoadingLocation] = useState(false);
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!order?.id) return undefined;
      subscribeToActiveOrder(order.id);
      return () => unsubscribeActiveOrder();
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
            Alert.alert('Permission needed', 'Location access keeps the drop-off ETA accurate.');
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
        } catch (err) {
          const message = handleSupabaseError(err as Error, 'location.watch');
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
      return;
    }

    if (order.status === 'completed' || order.status === 'delivered') {
      navigation.navigate('Main' as never);
    }
  }, [order, navigation]);

  const customerCoords = useMemo(() => {
    if (order?.customer_lat && order?.customer_lng) {
      return { latitude: order.customer_lat, longitude: order.customer_lng };
    }
    return null;
  }, [order?.customer_lat, order?.customer_lng]);

  const currentCoords = useMemo(() => {
    if (!location) return null;
    const { latitude, longitude } = location.coords;
    return { latitude, longitude };
  }, [location]);

  const region: Region | undefined = useMemo(() => {
    if (customerCoords && currentCoords) {
      const latitude = (customerCoords.latitude + currentCoords.latitude) / 2;
      const longitude = (customerCoords.longitude + currentCoords.longitude) / 2;
      const latDelta = Math.max(Math.abs(customerCoords.latitude - currentCoords.latitude) * 2, 0.01);
      const lngDelta = Math.max(Math.abs(customerCoords.longitude - currentCoords.longitude) * 2, 0.01);
      return {
        latitude,
        longitude,
        latitudeDelta: latDelta,
        longitudeDelta: lngDelta,
      };
    }

    if (customerCoords) {
      return {
        latitude: customerCoords.latitude,
        longitude: customerCoords.longitude,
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
  }, [customerCoords, currentCoords]);

  const routePolyline = useMemo(() => {
    if (!customerCoords || !currentCoords) return [];
    return [currentCoords, customerCoords];
  }, [customerCoords, currentCoords]);

  const openNavigation = useCallback(() => {
    if (customerCoords) {
      const url = `https://www.google.com/maps/dir/?api=1&destination=${customerCoords.latitude},${customerCoords.longitude}&travelmode=driving`;
      Linking.openURL(url).catch(() => Alert.alert('Navigation unavailable', 'Unable to launch Google Maps.'));
      return;
    }

    if (order?.customer_address) {
      const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(order.customer_address)}&travelmode=driving`;
      Linking.openURL(url).catch(() => Alert.alert('Navigation unavailable', 'Unable to launch Google Maps.'));
      return;
    }

    Alert.alert('No location data', 'Customer location details are not available.');
  }, [customerCoords, order?.customer_address]);

  const callCustomer = useCallback(() => {
    if (!order?.customer_phone) {
      Alert.alert('Missing phone number', 'The customer phone number is unavailable.');
      return;
    }
    Linking.openURL(`tel:${order.customer_phone}`).catch(() => Alert.alert('Call failed', 'Unable to start a call on this device.'));
  }, [order?.customer_phone]);

  const handleSOS = useCallback(() => {
    if (currentCoords) {
      const mapsLink = `https://www.google.com/maps/search/?api=1&query=${currentCoords.latitude},${currentCoords.longitude}`;
      Linking.openURL(`sms:?body=SOS! Please help. I'm at ${mapsLink}`).catch(() =>
        Alert.alert('Unable to share location', 'Please contact support immediately.')
      );
    }
    Linking.openURL('tel:112').catch(() => Alert.alert('Emergency call failed', 'Dial your local emergency contact.'));
  }, [currentCoords]);

  const handleConfirmDelivery = useCallback(async () => {
    if (!order) return;

    try {
      setSubmitting(true);
      setError(null);
      await confirmDelivery(order.id, code.trim());
      navigation.navigate('Main' as never);
    } catch (err) {
      const message = handleSupabaseError(err as Error, 'delivery.confirm');
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }, [code, confirmDelivery, navigation, order]);

  if (!order) {
    return null;
  }

  return (
    <View style={styles.root}>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.heading}>{order.customer_name ?? 'Customer'}</Text>
            {order.customer_address ? <Text style={styles.subheading}>{order.customer_address}</Text> : null}
          </View>
          <TouchableOpacity style={styles.callButton} onPress={callCustomer}>
            <Ionicons name="call" size={18} color={theme.palette.background} />
            <Text style={styles.callText}>Call</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.mapWrapper}>
          {region ? (
            <MapView style={styles.map} region={region} showsUserLocation loadingEnabled>
              {customerCoords ? (
                <Marker
                  coordinate={customerCoords}
                  title={order.customer_name ?? 'Customer'}
                  description={order.customer_address ?? undefined}
                >
                  <Ionicons name="home" size={28} color={theme.palette.primaryNeon} />
                </Marker>
              ) : null}
              {routePolyline.length === 2 ? (
                <Polyline coordinates={routePolyline} strokeWidth={3} strokeColor={theme.palette.primary} />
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

          <TouchableOpacity style={styles.navigateButton} onPress={openNavigation}>
            <Ionicons name="navigate" size={18} color={theme.palette.background} />
            <Text style={styles.navigateText}>Navigate via Google Maps</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Ionicons name="time" size={18} color={theme.palette.primaryNeon} />
            <Text style={styles.statLabel}>Status</Text>
            <Text style={styles.statValue}>{order.status.replace(/_/g, ' ')}</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="speedometer" size={18} color={theme.palette.primaryNeon} />
            <Text style={styles.statLabel}>Distance</Text>
            <Text style={styles.statValue}>{formatDistance(order.distance_km)}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Delivery code</Text>
          <NeonTextInput
            placeholder="Enter 4-digit code"
            keyboardType="number-pad"
            maxLength={4}
            value={code}
            onChangeText={(value) => {
              setError(null);
              setCode(value.replace(/[^0-9]/g, ''));
            }}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={handleConfirmDelivery}
          />
          {error ? <Text style={styles.errorText}>{error}</Text> : null}
        </View>

        <PrimaryButton label="Submit" onPress={handleConfirmDelivery} disabled={code.length !== 4 || submitting} loading={submitting} />
      </ScrollView>

      <TouchableOpacity style={styles.sosButton} onPress={handleSOS}>
        <Ionicons name="alert" size={20} color={theme.palette.background} />
        <Text style={styles.sosText}>SOS</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: theme.palette.background,
  },
  container: {
    flex: 1,
  },
  content: {
    padding: theme.spacing.xl,
    paddingBottom: theme.spacing.xxl * 2,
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
  callButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    backgroundColor: theme.palette.primaryNeon,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radii.pill,
  },
  callText: {
    ...theme.typography.body,
    color: theme.palette.background,
    fontWeight: '600',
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
    backgroundColor: theme.palette.primary,
    paddingVertical: theme.spacing.sm,
  },
  navigateText: {
    ...theme.typography.body,
    color: theme.palette.background,
    fontWeight: '600',
  },
  statsRow: {
    flexDirection: 'row',
    gap: theme.spacing.md,
  },
  statCard: {
    flex: 1,
    backgroundColor: theme.palette.surface,
    borderRadius: theme.radii.lg,
    padding: theme.spacing.lg,
    gap: theme.spacing.sm,
    borderWidth: 1,
    borderColor: theme.palette.glassStroke,
    alignItems: 'flex-start',
  },
  statLabel: {
    ...theme.typography.caption,
    color: theme.palette.textSecondary,
  },
  statValue: {
    ...theme.typography.body,
    color: theme.palette.textPrimary,
    fontWeight: '600',
  },
  section: {
    gap: theme.spacing.md,
  },
  sectionLabel: {
    ...theme.typography.caption,
    color: theme.palette.textSecondary,
  },
  errorText: {
    ...theme.typography.caption,
    color: theme.palette.error,
  },
  sosButton: {
    position: 'absolute',
    bottom: theme.spacing.xxl,
    right: theme.spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    backgroundColor: theme.palette.accent,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.pill,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
  },
  sosText: {
    ...theme.typography.body,
    color: theme.palette.background,
    fontWeight: '600',
  },
});

export default memo(DeliveryScreen);
