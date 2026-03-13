import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Session, User } from '@supabase/supabase-js';
import { supabase } from '../services/supabase';
import { DeliveryPartner, VerificationStatus } from '../types/supabase';

interface AuthState {
  session: Session | null;
  user: User | null;
  partner: DeliveryPartner | null;
  sessionChecked: boolean;
  isAuthenticated: boolean;
  isProfileComplete: boolean;
  isApproved: boolean;
  hasDeferredProfile: boolean;
  loading: boolean;
  initialize: () => Promise<void>;
  loginWithOtp: (phone: string) => Promise<void>;
  verifyOtp: (phone: string, token: string) => Promise<void>;
  fetchUserProfile: () => Promise<void>;
  skipProfileSetup: () => Promise<void>;
  logout: () => Promise<void>;
  setOnlineStatus: (online: boolean) => Promise<void>;
}

const isProfileComplete = (partner: DeliveryPartner | null) => {
  if (!partner) return false;
  return Boolean(partner.name && partner.vehicle_type && partner.vehicle_number);
};

const isApproved = (status: VerificationStatus | undefined) => status === 'approved';
const SKIP_PROFILE_KEY = 'outfyt:skip_profile_setup';

export const useAuthStore = create<AuthState>((set, get) => ({
  session: null,
  user: null,
  partner: null,
  sessionChecked: false,
  isAuthenticated: false,
  isProfileComplete: false,
  isApproved: false,
  hasDeferredProfile: false,
  loading: false,
  initialize: async () => {
    try {
      set({ loading: true });
      const { data } = await supabase.auth.getSession();
      const session = data.session ?? null;
      const user = session?.user ?? null;
      set({ session, user, isAuthenticated: Boolean(session) });

      if (session) {
        await get().fetchUserProfile();
      }
      const storedSkip = await AsyncStorage.getItem(SKIP_PROFILE_KEY);
      set((state) => ({ hasDeferredProfile: storedSkip === '1' && !state.isProfileComplete }));
    } catch (error) {
      console.warn('Auth initialize failed', error);
    } finally {
      const partner = get().partner;
      const profileComplete = isProfileComplete(partner);
      const approved = isApproved(partner?.verification_status);
      set((state) => ({
        sessionChecked: true,
        isProfileComplete: profileComplete,
        isApproved: approved,
        loading: false,
        hasDeferredProfile: profileComplete ? false : state.hasDeferredProfile,
      }));
    }
  },
  loginWithOtp: async (phone: string) => {
    const formattedPhone = phone.startsWith('+') ? phone : `+91${phone}`;
    const { error } = await supabase.auth.signInWithOtp({
      phone: formattedPhone,
      options: {
        channel: 'sms',
        shouldCreateUser: true,
      },
    });
    if (error) {
      throw error;
    }
  },
  verifyOtp: async (phone: string, token: string) => {
    const formattedPhone = phone.startsWith('+') ? phone : `+91${phone}`;
    const { data, error } = await supabase.auth.verifyOtp({
      phone: formattedPhone,
      token,
      type: 'sms',
    });

    if (error) {
      throw error;
    }

    const session = data.session ?? null;
    const user = data.user ?? null;
    set({ session, user, isAuthenticated: Boolean(session) });
    await get().fetchUserProfile();
  },
  fetchUserProfile: async () => {
    const user = get().user;
    if (!user) return;
    const { data, error } = await supabase
      .from('delivery_partners')
      .select('*')
      .eq('id', user.id)
      .single();

    if (error && error.code !== 'PGRST116') {
      console.warn('Fetch partner profile failed', error);
      return;
    }

    const partner = (data as DeliveryPartner | null) ?? null;
    const profileComplete = isProfileComplete(partner ?? null);
    const approved = isApproved(partner?.verification_status);

    set((state) => ({
      partner: partner ?? state.partner,
      isProfileComplete: profileComplete,
      isApproved: approved,
      hasDeferredProfile: profileComplete ? false : state.hasDeferredProfile,
    }));

    if (profileComplete) {
      await AsyncStorage.removeItem(SKIP_PROFILE_KEY);
    }
  },
  skipProfileSetup: async () => {
    await AsyncStorage.setItem(SKIP_PROFILE_KEY, '1');
    set({ hasDeferredProfile: true });
  },
  logout: async () => {
    await supabase.auth.signOut();
    await AsyncStorage.removeItem(SKIP_PROFILE_KEY);
    set({
      session: null,
      user: null,
      partner: null,
      isAuthenticated: false,
      isProfileComplete: false,
      isApproved: false,
      hasDeferredProfile: false,
    });
  },
  setOnlineStatus: async (online: boolean) => {
    const partner = get().partner;
    if (!partner) return;
    const { error } = await supabase
      .from('delivery_partners')
      .update({ online_status: online })
      .eq('id', partner.id);
    if (error) {
      throw error;
    }
    set({ partner: { ...partner, online_status: online } });
  },
}));
