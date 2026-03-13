import { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { OrderRecord } from '../types/supabase';

class OrderService {
  private readyChannel: RealtimeChannel | null = null;

  async fetchActiveOrder(partnerId: string) {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('assigned_partner_id', partnerId)
      .in('status', ['partner_assigned', 'picked_up'])
      .maybeSingle();

    if (error) throw error;
    return data as OrderRecord | null;
  }

  subscribeToReadyOrders(
    onIncoming: (order: OrderRecord) => void,
    onError?: (err: Error) => void
  ) {
    if (this.readyChannel) {
      this.readyChannel.unsubscribe();
      this.readyChannel = null;
    }

    this.readyChannel = supabase
      .channel('ready-orders')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'orders',
          filter: "status=eq.ready_for_pickup",
        },
        (payload: { new: OrderRecord }) => {
          try {
            onIncoming(payload.new as OrderRecord);
          } catch (err) {
            onError?.(err as Error);
          }
        }
      )
      .subscribe((status: 'SUBSCRIBED' | 'TIMED_OUT' | 'CHANNEL_ERROR' | 'CLOSED') => {
        if (status === 'SUBSCRIBED') {
          console.log('Subscribed to ready orders');
        }
      });

    return () => this.readyChannel?.unsubscribe();
  }

  async acceptOrder(orderId: string, partnerId: string) {
    const { data, error } = await supabase
      .from('orders')
      .update({
        assigned_partner_id: partnerId,
        status: 'partner_assigned',
      })
      .eq('id', orderId)
      .eq('status', 'ready_for_pickup')
      .select('*')
      .single();

    if (error) throw error;
    return data as OrderRecord;
  }

  async rejectOrder(orderId: string) {
    const { error } = await supabase.rpc('reject_order', {
      p_order_id: orderId,
    });
    if (error) throw error;
  }

  async confirmPickup(orderId: string, code: string) {
    const { data, error } = await supabase.rpc('confirm_pickup_with_code', {
      p_order_id: orderId,
      p_code: code,
    });
    if (error) throw error;
    return data as OrderRecord;
  }

  async confirmDelivery(orderId: string, code: string) {
    const { data, error } = await supabase.rpc('confirm_delivery_with_code', {
      p_order_id: orderId,
      p_code: code,
    });
    if (error) throw error;
    return data as OrderRecord;
  }
}

export const orderService = new OrderService();
