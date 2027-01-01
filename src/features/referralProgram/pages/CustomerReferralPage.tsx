
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  Copy,
  Gift,
  Share2,
  Users,
  Wallet,
  Coins,
  Clock3,
  Sparkles,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/features/Auth/context/AuthContext";

import {
  getCustomerReferralDashboard,
  type CustomerReferralDashboardData,
  type CustomerReferralTransaction,
} from "@/features/referralProgram/services/customerReferral.service";

function formatReward(
  enabled: boolean,
  type: "reward_points" | "wallet",
  amount: number
) {
  if (!enabled || amount <= 0) {
    return "No reward";
  }

  if (type === "wallet") {
    return `₹${Number(amount).toLocaleString("en-IN")} Wallet Cashback`;
  }

  return `${Number(amount).toLocaleString("en-IN")} Reward Points`;
}

function formatDate(value: string | null) {
  if (!value) return "Not yet";

  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getStatus(status: string) {
  switch (status) {
    case "rewarded":
      return {
        label: "Rewarded",
        className: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
      };

    case "qualified":
      return {
        label: "Qualified",
        className: "border-blue-500/30 bg-blue-500/10 text-blue-400",
      };

    case "cancelled":
      return {
        label: "Cancelled",
        className: "border-red-500/30 bg-red-500/10 text-red-400",
      };

    case "completed":
      return {
        label: "Completed",
        className: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
      };

    default:
      return {
        label: "Pending",
        className: "border-amber-500/30 bg-amber-500/10 text-amber-400",
      };
  }
}

function ReceivedReferralReward({
  transaction,
}: {
  transaction: CustomerReferralTransaction;
}) {
  const status = getStatus(transaction.status);
  const reward = formatReward(
    transaction.referred_reward_enabled,
    transaction.referred_reward_type,
    transaction.referred_reward_amount
  );

  const isRewarded =
    transaction.status === "rewarded" ||
    transaction.status === "completed";

  return (
    <div className="rounded-2xl border border-[#C8A44D]/20 bg-[#C8A44D]/[0.04] p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#C8A44D]/30 bg-[#C8A44D]/10 text-[#C8A44D]">
            <Gift size={18} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">
              Your Welcome Reward
            </h3>
            <p className="mt-1 text-xs text-neutral-400">
              Referral code applied on {formatDate(transaction.created_at)}
            </p>
          </div>
        </div>

        <span
          className={`w-fit rounded-full border px-2.5 py-1 text-[10px] font-semibold ${status.className}`}
        >
          {status.label}
        </span>
      </div>

      <div className="mt-4 rounded-xl border border-white/10 bg-black/30 p-4">
        <p className="text-xs text-neutral-400">Your referral reward</p>
        <p className="mt-1 text-lg font-semibold text-[#C8A44D]">
          {reward}
        </p>
        <p className="mt-2 text-xs leading-5 text-neutral-400">
          {isRewarded
            ? `Your reward was credited${transaction.rewarded_at ? ` on ${formatDate(transaction.rewarded_at)}` : ""}.`
            : transaction.status === "cancelled"
              ? "This referral is not eligible for a reward."
              : !transaction.referred_reward_enabled || transaction.referred_reward_amount <= 0
                ? "No welcome reward was configured for this referral."
                : "Your reward will be unlocked when your first qualifying order is delivered."}
        </p>
      </div>
    </div>
  );
}

function ReferralHistoryItem({
  transaction,
}: {
  transaction: CustomerReferralTransaction;
}) {
  const status = getStatus(transaction.status);

  const customerName = transaction.referred_customer
    ? [
        transaction.referred_customer.first_name,
        transaction.referred_customer.last_name,
      ]
        .filter(Boolean)
        .join(" ")
    : "Referred customer";

  const reward = formatReward(
    transaction.referrer_reward_enabled,
    transaction.referrer_reward_type,
    transaction.referrer_reward_amount
  );

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.025] p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#C8A44D]/30 bg-[#C8A44D]/10 text-[#C8A44D]">
          <Users size={18} />
        </div>

        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">
            {customerName}
          </p>

          <p className="mt-1 text-xs text-neutral-500">
            Joined {formatDate(transaction.created_at)}
          </p>

          {transaction.rewarded_at && (
            <p className="mt-1 text-xs text-neutral-500">
              Rewarded on {formatDate(transaction.rewarded_at)}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
        <span
          className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold ${status.className}`}
        >
          {status.label}
        </span>

        <p className="text-xs font-medium text-[#C8A44D]">
          {transaction.status === "rewarded" ? reward : "Reward pending"}
        </p>
      </div>
    </div>
  );
}

export default function CustomerReferralPage() {
  const { customer } = useAuth();

  const [data, setData] =
    useState<CustomerReferralDashboardData | null>(null);

  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const loadReferralData = useCallback(async () => {
    if (!customer?.id) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);

      const result = await getCustomerReferralDashboard(
        customer.id
      );

      setData(result);
    } catch (error) {
      console.error("Referral dashboard error:", error);
      toast.error("Unable to load referral details.");
    } finally {
      setLoading(false);
    }
  }, [customer?.id]);

  useEffect(() => {
    loadReferralData();
  }, [loadReferralData]);

  const referralCode = data?.referral?.referral_code ?? "";

  const copyReferralCode = async () => {
    if (!referralCode) return;

    try {
      await navigator.clipboard.writeText(referralCode);

      setCopied(true);
      toast.success("Referral code copied!");

      window.setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch {
      toast.error("Unable to copy referral code.");
    }
  };

  const shareReferralCode = async () => {
    if (!referralCode) return;

    const settings = data?.settings;

    const friendReward = settings
      ? formatReward(
          settings.referred_reward_enabled,
          settings.referred_reward_type,
          settings.referred_reward_amount
        )
      : "exclusive rewards";

    const message =
      `Hey! Join me at T&M Jewels ✨\n\n` +
      `Use my referral code: ${referralCode}\n\n` +
      `You can get ${friendReward} when your first qualifying order is delivered.\n\n` +
      `Happy shopping! ❤️`;

    try {
      if (navigator.share) {
        await navigator.share({
          title: "Join T&M Jewels",
          text: message,
        });
      } else {
        await navigator.clipboard.writeText(message);
        toast.success("Referral message copied!");
      }
    } catch (error) {
      if ((error as Error)?.name !== "AbortError") {
        toast.error("Unable to share referral code.");
      }
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-black text-[#C8A44D]">
        <Loader2 size={28} className="animate-spin" />
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="min-h-screen bg-black px-4 py-16 text-center text-white">
        Please log in to view your referral programme.
      </div>
    );
  }

  const settings = data?.settings;

  const programmeEnabled = settings?.enabled === true;

  const invitedCount = data?.referredTransactions.length ?? 0;

  const successfulCount =
    data?.referredTransactions.filter(
      (item) =>
        item.status === "rewarded" ||
        item.status === "completed"
    ).length ?? 0;

  const totalEarnedPoints =
    data?.referredTransactions
      .filter((item) => item.status === "rewarded")
      .reduce((sum, item) => {
        return (
          sum +
          (item.referrer_reward_enabled &&
          item.referrer_reward_type === "reward_points"
            ? Number(item.referrer_reward_amount)
            : 0)
        );
      }, 0) ?? 0;

  const totalEarnedWallet =
    data?.referredTransactions
      .filter((item) => item.status === "rewarded")
      .reduce((sum, item) => {
        return (
          sum +
          (item.referrer_reward_enabled &&
          item.referrer_reward_type === "wallet"
            ? Number(item.referrer_reward_amount)
            : 0)
        );
      }, 0) ?? 0;

  return (
    <div className="min-h-screen bg-black px-4 py-8 text-white sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <Link
          to="/account"
          className="mb-6 inline-flex items-center gap-2 text-sm text-neutral-400 transition hover:text-[#C8A44D]"
        >
          <ArrowLeft size={16} />
          Back to My Account
        </Link>

        <div className="mb-7">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#C8A44D]">
            T&M Family Rewards
          </p>

          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
            Refer & Earn
          </h1>

          <p className="mt-2 max-w-xl text-sm leading-6 text-neutral-400">
            Share the love of T&M Jewels with your friends and earn
            rewards when they complete their first qualifying order.
          </p>
        </div>

        {!programmeEnabled ? (
          <div className="rounded-2xl border border-[#C8A44D]/20 bg-[#C8A44D]/5 p-6 text-center">
            <Gift className="mx-auto text-[#C8A44D]" size={30} />

            <h2 className="mt-3 text-lg font-semibold">
              Referral programme temporarily unavailable
            </h2>

            <p className="mt-2 text-sm text-neutral-400">
              Please check back soon. Thank you for being part of T&M Family.
            </p>
          </div>
        ) : (
          <>
            <section className="relative overflow-hidden rounded-3xl border border-[#C8A44D]/40 bg-gradient-to-br from-[#211b0e] via-[#100e0a] to-black p-6 shadow-[0_0_35px_rgba(200,164,77,0.08)] sm:p-8">
              <div className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-[#C8A44D]/10 blur-3xl" />

              <div className="relative">
                <div className="flex items-center gap-2 text-[#C8A44D]">
                  <Sparkles size={17} />
                  <span className="text-xs font-semibold uppercase tracking-widest">
                    Your exclusive referral code
                  </span>
                </div>

                <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="flex min-h-16 flex-1 items-center justify-center rounded-2xl border border-[#C8A44D]/30 bg-black/40 px-4">
                    <span className="break-all text-center text-2xl font-bold tracking-[0.18em] text-white sm:text-3xl">
                      {referralCode || "Not available"}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={copyReferralCode}
                    disabled={!referralCode}
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#C8A44D] px-5 text-sm font-semibold text-black transition hover:bg-[#dfbd69] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {copied ? <Check size={17} /> : <Copy size={17} />}
                    {copied ? "Copied" : "Copy Code"}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={shareReferralCode}
                  disabled={!referralCode}
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] px-5 py-3 text-sm font-medium text-white transition hover:border-[#C8A44D]/50 hover:text-[#C8A44D] disabled:opacity-50 sm:w-auto"
                >
                  <Share2 size={17} />
                  Share with Friends
                </button>

                <p className="mt-4 text-xs leading-5 text-neutral-400">
                  Your friend can enter this code while creating their
                  T&M account.
                </p>
              </div>
            </section>

            <section className="mt-6 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-[#0D0D0D] p-5">
                <div className="flex items-center gap-2 text-[#C8A44D]">
                  <Gift size={18} />
                  <p className="text-xs font-semibold uppercase tracking-wider">
                    You get
                  </p>
                </div>

                <p className="mt-3 text-lg font-semibold">
                  {formatReward(
                    settings?.referrer_reward_enabled ?? false,
                    settings?.referrer_reward_type ?? "reward_points",
                    settings?.referrer_reward_amount ?? 0
                  )}
                </p>

                <p className="mt-2 text-xs leading-5 text-neutral-400">
                  Earn when your referred friend's first qualifying
                  order is delivered.
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0D0D0D] p-5">
                <div className="flex items-center gap-2 text-[#C8A44D]">
                  <Users size={18} />
                  <p className="text-xs font-semibold uppercase tracking-wider">
                    Your friend gets
                  </p>
                </div>

                <p className="mt-3 text-lg font-semibold">
                  {formatReward(
                    settings?.referred_reward_enabled ?? false,
                    settings?.referred_reward_type ?? "reward_points",
                    settings?.referred_reward_amount ?? 0
                  )}
                </p>

                <p className="mt-2 text-xs leading-5 text-neutral-400">
                  Their reward is unlocked when their first qualifying
                  order is delivered.
                </p>
              </div>
            </section>

            <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-white/10 bg-[#0D0D0D] p-4">
                <Users className="text-[#C8A44D]" size={19} />
                <p className="mt-3 text-2xl font-bold">{invitedCount}</p>
                <p className="mt-1 text-xs text-neutral-400">Friends invited</p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0D0D0D] p-4">
                <Check className="text-[#C8A44D]" size={19} />
                <p className="mt-3 text-2xl font-bold">{successfulCount}</p>
                <p className="mt-1 text-xs text-neutral-400">Successful referrals</p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0D0D0D] p-4">
                <Coins className="text-[#C8A44D]" size={19} />
                <p className="mt-3 text-2xl font-bold">
                  {totalEarnedPoints.toLocaleString("en-IN")}
                </p>
                <p className="mt-1 text-xs text-neutral-400">Points earned</p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0D0D0D] p-4">
                <Wallet className="text-[#C8A44D]" size={19} />
                <p className="mt-3 text-2xl font-bold">
                  ₹{totalEarnedWallet.toLocaleString("en-IN")}
                </p>
                <p className="mt-1 text-xs text-neutral-400">Wallet earned</p>
              </div>
            </section>

            {data?.receivedTransactions.length ? (
              <section className="mt-6">
                <div className="mb-3 flex items-center gap-2">
                  <Gift size={18} className="text-[#C8A44D]" />
                  <h2 className="text-lg font-semibold">Your Referral Reward</h2>
                </div>
                {data.receivedTransactions.map((transaction) => (
                  <ReceivedReferralReward
                    key={transaction.id}
                    transaction={transaction}
                  />
                ))}
              </section>
            ) : null}

            <section className="mt-6 overflow-hidden rounded-2xl border border-white/10 bg-[#0D0D0D]">
              <div className="border-b border-white/10 p-5">
                <div className="flex items-center gap-2">
                  <Clock3 size={18} className="text-[#C8A44D]" />
                  <h2 className="text-lg font-semibold">
                    Referral History
                  </h2>
                </div>

                <p className="mt-1 text-xs text-neutral-400">
                  Track the progress of friends who joined using your code.
                </p>
              </div>

              <div className="space-y-3 p-4 sm:p-5">
                {!data?.referredTransactions.length ? (
                  <div className="py-8 text-center">
                    <Users
                      size={30}
                      className="mx-auto text-neutral-600"
                    />

                    <p className="mt-3 text-sm font-medium text-neutral-300">
                      No referrals yet
                    </p>

                    <p className="mt-1 text-xs text-neutral-500">
                      Share your referral code and invite your friends.
                    </p>
                  </div>
                ) : (
                  data.referredTransactions.map((transaction) => (
                    <ReferralHistoryItem
                      key={transaction.id}
                      transaction={transaction}
                    />
                  ))
                )}
              </div>
            </section>

            <p className="mt-5 text-center text-[11px] leading-5 text-neutral-500">
              Minimum qualifying order amount: ₹
              {Number(settings?.minimum_order_amount ?? 0).toLocaleString("en-IN")}.
              Referral rewards are processed according to the T&M referral programme.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
