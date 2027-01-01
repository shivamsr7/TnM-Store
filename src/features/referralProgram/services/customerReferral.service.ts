
import { supabase } from "@/shared/lib/supabase";

export interface CustomerReferralSettings {
  enabled: boolean;
  referrer_reward_enabled: boolean;
  referrer_reward_type: "reward_points" | "wallet";
  referrer_reward_amount: number;
  referred_reward_enabled: boolean;
  referred_reward_type: "reward_points" | "wallet";
  referred_reward_amount: number;
  minimum_order_amount: number;
}

export interface CustomerReferralRecord {
  referral_code: string;
  total_referrals: number;
  successful_referrals: number;
}

export interface CustomerReferralTransaction {
  id: string;
  referrer_id: string;
  referred_customer_id: string;
  order_id: string | null;
  status: string;
  reward_points: number;
  referrer_reward_enabled: boolean;
  referrer_reward_type: "reward_points" | "wallet";
  referrer_reward_amount: number;
  referred_reward_enabled: boolean;
  referred_reward_type: "reward_points" | "wallet";
  referred_reward_amount: number;
  qualifying_order_amount: number | null;
  qualified_at: string | null;
  rewarded_at: string | null;
  created_at: string;
  referred_customer?: {
    first_name: string;
    last_name: string | null;
  } | null;
}

export interface CustomerReferralDashboardData {
  referral: CustomerReferralRecord | null;
  settings: CustomerReferralSettings | null;
  referredTransactions: CustomerReferralTransaction[];
  receivedTransactions: CustomerReferralTransaction[];
}

export async function getCustomerReferralDashboard(
  customerId: string
): Promise<CustomerReferralDashboardData> {
  if (!customerId) {
    throw new Error("Customer not found.");
  }

  const [
    referralResult,
    settingsResult,
    referredResult,
    receivedResult,
  ] = await Promise.all([
    supabase
      .from("customer_referrals")
      .select(`
        referral_code,
        total_referrals,
        successful_referrals
      `)
      .eq("customer_id", customerId)
      .maybeSingle(),

    supabase
      .from("referral_program_settings")
      .select(`
        enabled,
        referrer_reward_enabled,
        referrer_reward_type,
        referrer_reward_amount,
        referred_reward_enabled,
        referred_reward_type,
        referred_reward_amount,
        minimum_order_amount
      `)
      .eq("id", true)
      .maybeSingle(),

    supabase
      .from("referral_transactions")
      .select(`
        id,
        referrer_id,
        referred_customer_id,
        order_id,
        status,
        reward_points,
        referrer_reward_enabled,
        referrer_reward_type,
        referrer_reward_amount,
        referred_reward_enabled,
        referred_reward_type,
        referred_reward_amount,
        qualifying_order_amount,
        qualified_at,
        rewarded_at,
        created_at,
        referred_customer:customers!referral_transactions_customer_fkey (
          first_name,
          last_name
        )
      `)
      .eq("referrer_id", customerId)
      .order("created_at", { ascending: false }),

    supabase
      .from("referral_transactions")
      .select(`
        id,
        referrer_id,
        referred_customer_id,
        order_id,
        status,
        reward_points,
        referrer_reward_enabled,
        referrer_reward_type,
        referrer_reward_amount,
        referred_reward_enabled,
        referred_reward_type,
        referred_reward_amount,
        qualifying_order_amount,
        qualified_at,
        rewarded_at,
        created_at
      `)
      .eq("referred_customer_id", customerId)
      .order("created_at", { ascending: false }),
  ]);

  if (referralResult.error) {
    throw referralResult.error;
  }

  if (settingsResult.error) {
    throw settingsResult.error;
  }

  if (referredResult.error) {
    throw referredResult.error;
  }

  if (receivedResult.error) {
    throw receivedResult.error;
  }

  return {
    referral: referralResult.data as CustomerReferralRecord | null,
    settings: settingsResult.data as CustomerReferralSettings | null,
    referredTransactions:
      (referredResult.data ?? []) as unknown as CustomerReferralTransaction[],
    receivedTransactions:
      (receivedResult.data ?? []) as unknown as CustomerReferralTransaction[],
  };
}
