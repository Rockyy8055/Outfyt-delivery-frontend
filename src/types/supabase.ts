export type VerificationStatus = 'pending' | 'approved' | 'rejected';
export type OrderStatus =
  | 'placed'
  | 'store_accepted'
  | 'ready_for_pickup'
  | 'partner_assigned'
  | 'picked_up'
  | 'delivered'
  | 'completed';
	export type WalletTransactionStatus = 'pending' | 'processing' | 'completed';
	export interface DeliveryPartner {
  id: string;
  name: string | null;
  phone: string;
  vehicle_type: string | null;
  vehicle_number: string | null;
  online_status: boolean;
  verification_status: VerificationStatus;
  rating: number | null;
  active_order_id?: string | null;
  avatar_url?: string | null;
}

export interface DocumentRecord {
  id: string;
  partner_id: string;
  type: 'dl' | 'aadhaar' | 'pan';
  url: string;
  status: VerificationStatus;
  uploaded_at: string;
}

export interface BankDetails {
  id: string;
  partner_id: string;
  account_holder_name: string;
  account_number: string;
  ifsc: string;
  upi?: string | null;
  created_at: string;
}

export interface OrderRecord {
  id: string;
  store_id: string;
  customer_id: string;
  assigned_partner_id: string | null;
  status: OrderStatus;
  pickup_code: string;
  delivery_code: string;
  distance_km: number;
  earnings: number | null;
  placed_at: string;
  pickup_time: string | null;
  delivered_time: string | null;
  surge_multiplier?: number | null;
  store_name?: string | null;
  store_address?: string | null;
  store_lat?: number | null;
  store_lng?: number | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  customer_address?: string | null;
  customer_lat?: number | null;
  customer_lng?: number | null;
}

export interface WalletSummary {
  currentBalance: number;
  withdrawableAmount: number;
  pendingEarnings: number;
}

export interface WalletTransaction {
  id: string;
  partner_id: string;
  order_id?: string | null;
  amount: number;
  type: 'credit' | 'debit';
  status: WalletTransactionStatus;
  created_at: string;
}

export interface NotificationRecord {
  id: string;
  partner_id: string;
  title: string;
  body: string;
  type: 'order' | 'earnings' | 'summary' | 'system';
  created_at: string;
  read: boolean;
}

export interface RatingRecord {
  id: string;
  order_id: string;
  partner_id: string;
  rating: number;
  comment?: string | null;
  created_at: string;
}
