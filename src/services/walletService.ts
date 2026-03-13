import { supabase } from './supabase';
import { WalletTransaction } from '../types/supabase';
import { handleSupabaseError } from '../utils/handleSupabaseError';
import { retryWithBackoff } from '../utils/retryWithBackoff';

interface WalletSummary {
  currentBalance: number;
  withdrawableAmount: number;
  pendingEarnings: number;
  nextPayoutDate: string | null;
}

export const walletService = {
  async getSummary(partnerId: string): Promise<WalletSummary> {
    const { data, error } = await supabase
      .from('wallet_summaries')
      .select('*')
      .eq('partner_id', partnerId)
      .maybeSingle();

    if (error) {
      console.warn('walletService.getSummary failed', error);
      return {
        currentBalance: 0,
        withdrawableAmount: 0,
        pendingEarnings: 0,
        nextPayoutDate: null,
      };
    }

    if (!data) {
      return {
        currentBalance: 0,
        withdrawableAmount: 0,
        pendingEarnings: 0,
        nextPayoutDate: null,
      };
    }

    return {
      currentBalance: data.current_balance ?? 0,
      withdrawableAmount: data.withdrawable_amount ?? 0,
      pendingEarnings: data.pending_earnings ?? 0,
      nextPayoutDate: data.next_payout_date ?? null,
    } as WalletSummary;
  },

  async getTransactionsByRange(partnerId: string, from: string, to: string): Promise<WalletTransaction[]> {
    const { data, error } = await supabase
      .from('wallet_transactions')
      .select('*')
      .eq('partner_id', partnerId)
      .gte('created_at', from)
      .lte('created_at', to)
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('walletService.getTransactionsByRange failed', error);
      return [];
    }

    return (data ?? []) as WalletTransaction[];
  },

  async createWithdrawRequest(partnerId: string, amount: number) {
    try {
      await retryWithBackoff(async () => {
        const { error } = await supabase.from('wallet_transactions').insert({
          partner_id: partnerId,
          amount,
          type: 'debit',
          status: 'pending',
        });
        if (error) throw error;
      });
    } catch (error) {
      throw handleSupabaseError(error as Error, 'withdraw.create');
    }
  },
};
