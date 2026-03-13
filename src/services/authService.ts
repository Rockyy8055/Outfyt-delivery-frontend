import { supabase } from './supabase';
import { DeliveryPartner } from '../types/supabase';

const formatPhone = (phone: string) => (phone.startsWith('+') ? phone : `+91${phone}`);

export const authService = {
  sendOtp: async (phone: string) => {
    const { error } = await supabase.auth.signInWithOtp({ phone: formatPhone(phone) });
    if (error) throw error;
  },
  verifyOtp: async (phone: string, token: string) => {
    const { data, error } = await supabase.auth.verifyOtp({
      phone: formatPhone(phone),
      token,
      type: 'sms',
    });
    if (error) throw error;
    return data;
  },
  fetchPartnerProfile: async (partnerId: string) => {
    const { data, error } = await supabase
      .from('delivery_partners')
      .select('*')
      .eq('id', partnerId)
      .maybeSingle();
    if (error) throw error;
    return data as DeliveryPartner | null;
  },
  upsertPartnerProfile: async (profile: Partial<DeliveryPartner> & { id: string }) => {
    const { data, error } = await supabase
      .from('delivery_partners')
      .upsert(profile, { onConflict: 'id' })
      .select('*')
      .single();
    if (error) throw error;
    return data as DeliveryPartner;
  },
};
