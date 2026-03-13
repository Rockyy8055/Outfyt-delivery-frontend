import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../services/supabase';
import { OrderRecord } from '../types/supabase';
import { handleSupabaseError } from '../utils/handleSupabaseError';
import { retryWithBackoff } from '../utils/retryWithBackoff';

export interface IncomingOrder extends OrderRecord {
  expiresAt: number;
}

interface OrderState {
  currentActiveOrder: OrderRecord | null;
  incomingOrder: IncomingOrder | null;
  countdown: number;
  isOnline: boolean;
  walletNeedsRefresh: boolean;
  setIsOnline: (online: boolean) => void;
  setActiveOrder: (order: OrderRecord | null) => void;
  updateActiveOrder: (order: OrderRecord) => void;
  clearActiveOrder: () => void;
  initializeActiveOrder: (partnerId: string) => Promise<OrderRecord | null>;
  subscribeToActiveOrder: (orderId: string) => void;
  unsubscribeActiveOrder: () => void;
  subscribeToIncomingOrders: (partnerId: string) => Promise<void>;
  unsubscribeIncomingOrders: () => void;
  resetIncoming: () => void;
  setCountdown: (seconds: number) => void;
  acceptOrder: (orderId: string, partnerId: string) => Promise<void>;
  rejectOrder: (orderId: string) => Promise<void>;
  confirmPickup: (orderId: string, code: string) => Promise<void>;
  confirmDelivery: (orderId: string, code: string) => Promise<void>;
  triggerWalletRefresh: () => void;
  acknowledgeWalletRefresh: () => void;
}

let incomingChannel: RealtimeChannel | null = null;
let activeOrderChannel: RealtimeChannel | null = null;
let activeOrderChannelId: string | null = null;

export const useOrderStore = create<OrderState>()(
  devtools((set, get) => ({
    currentActiveOrder: null,
    incomingOrder: null,
    countdown: 0,
    isOnline: false,
    walletNeedsRefresh: false,
    setIsOnline: (online) => set({ isOnline: online }),
    setActiveOrder: (order) => {
      if (!order) {
        get().clearActiveOrder();
        return;
      }

      set({ currentActiveOrder: order, incomingOrder: null, countdown: 0 });
      get().subscribeToActiveOrder(order.id);
    },
    updateActiveOrder: (order) => {
      set({ currentActiveOrder: order });
    },
    clearActiveOrder: () => {
      if (activeOrderChannel) {
        activeOrderChannel.unsubscribe();
        activeOrderChannel = null;
        activeOrderChannelId = null;
      }
      set({ currentActiveOrder: null });
    },
    initializeActiveOrder: async (partnerId: string) => {
      try {
        const { data, error } = await supabase
          .from('orders')
          .select('*')
          .eq('assigned_partner_id', partnerId)
          .in('status', ['partner_assigned', 'picked_up'])
          .maybeSingle();

        if (error && error.code !== 'PGRST116') {
          console.warn('initializeActiveOrder failed', error);
          return null;
        }

        const order = (data as OrderRecord | null) ?? null;
        if (order) {
          set({ currentActiveOrder: order, incomingOrder: null, countdown: 0 });
          get().subscribeToActiveOrder(order.id);
        } else {
          get().clearActiveOrder();
        }

        return order;
      } catch (e) {
        console.warn('initializeActiveOrder error', e);
        return null;
      }
    },
    subscribeToActiveOrder: (orderId: string) => {
      if (activeOrderChannelId === orderId && activeOrderChannel) {
        return;
      }

      if (activeOrderChannel) {
        activeOrderChannel.unsubscribe();
      }

      activeOrderChannelId = orderId;
      activeOrderChannel = supabase
        .channel(`order-${orderId}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'orders',
            filter: `id=eq.${orderId}`,
          },
          (payload) => {
            const updated = payload.new as OrderRecord;
            set({ currentActiveOrder: updated });
            if (updated.status === 'completed') {
              set({ walletNeedsRefresh: true });
            }
          }
        )
        .subscribe((status) => {
          if (status === 'CHANNEL_ERROR' || status === 'CLOSED') {
            activeOrderChannelId = null;
            activeOrderChannel = null;
          }
        });
    },
    unsubscribeActiveOrder: () => {
      if (activeOrderChannel) {
        activeOrderChannel.unsubscribe();
        activeOrderChannel = null;
        activeOrderChannelId = null;
      }
    },
    subscribeToIncomingOrders: async (partnerId: string) => {
      if (incomingChannel) {
        return;
      }

      incomingChannel = supabase
        .channel('ready-orders')
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'orders',
            filter: "status=eq.ready_for_pickup",
          },
          (payload) => {
            const record = payload.new as OrderRecord;
            if (record.assigned_partner_id && record.assigned_partner_id !== partnerId) {
              return;
            }

            if (get().currentActiveOrder) {
              return;
            }

            set({
              incomingOrder: {
                ...record,
                expiresAt: Date.now() + 30 * 1000,
              },
              countdown: 30,
            });
          }
        )
        .subscribe();
    },
    unsubscribeIncomingOrders: () => {
      if (incomingChannel) {
        incomingChannel.unsubscribe();
        incomingChannel = null;
      }
    },
    resetIncoming: () => {
      set({ incomingOrder: null, countdown: 0 });
    },
    setCountdown: (seconds) => set({ countdown: seconds }),
    acceptOrder: async (orderId: string, partnerId: string) => {
      try {
        const { data, error } = await retryWithBackoff(async () => {
          const res = await supabase.rpc('accept_order', { order_uuid: orderId, partner_uuid: partnerId });
          return res;
        });
        if (error) throw error;
        const order = data as OrderRecord;
        set({ currentActiveOrder: order, incomingOrder: null, countdown: 0 });
        get().subscribeToActiveOrder(order.id);
      } catch (error) {
        throw handleSupabaseError(error as Error, 'order.accept');
      }
    },
    rejectOrder: async (orderId: string) => {
      const { error } = await supabase.rpc('reject_order', {
        p_order_id: orderId,
      });

      if (error) {
        throw error;
      }

      get().resetIncoming();
    },
    confirmPickup: async (orderId, code) => {
      const { data, error } = await supabase.rpc('confirm_pickup_with_code', {
        p_order_id: orderId,
        p_code: code,
      });

      if (error) {
        throw error;
      }

      const order = data as OrderRecord;
      set({ currentActiveOrder: order });
    },
    confirmDelivery: async (orderId: string, code: string) => {
      try {
        const { data, error } = await retryWithBackoff(async () => {
          const res = await supabase.rpc('verify_delivery_code', {
            order_uuid: orderId,
            entered_code: code,
          });
          return res;
        });
        if (error) throw error;
        const order = data as OrderRecord;
        set({ currentActiveOrder: order, walletNeedsRefresh: true });
      } catch (error) {
        throw handleSupabaseError(error as Error, 'delivery.verify');
      }
    },
    triggerWalletRefresh: () => set({ walletNeedsRefresh: true }),
    acknowledgeWalletRefresh: () => set({ walletNeedsRefresh: false }),
  }))
);
