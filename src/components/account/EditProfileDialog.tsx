import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { Check, Gift, Sparkles, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { supabase } from "@/shared/lib/supabase";

import { useAuth } from "@/features/Auth/context/AuthContext";
import { useCustomerProfileMutation } from "@/features/customers/hooks/useCustomerProfileMutation";

import AvatarUpload from "./AvatarUpload";

const schema = z.object({
  first_name: z.string().min(2, "First name is required"),
  last_name: z.string().optional(),
  date_of_birth: z.string().optional(),
  email: z
    .string()
    .trim()
    .optional()
    .refine(
      (value) => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
      "Please enter a valid email address."
    ),
});

type FormData = z.infer<typeof schema>;

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function EditProfileDialog({ open, onClose }: Props) {
  const { customer } = useAuth();

  const { updateMutation } = useCustomerProfileMutation(customer?.id);

  const [avatar, setAvatar] = useState<string | null>(null);
  const [initialAvatar, setInitialAvatar] = useState<string | null>(null);
  const [showEmailReward, setShowEmailReward] = useState(false);

  const dobUpdateCount = customer?.date_of_birth_update_count ?? 0;
  const dobUpdateLimit = 2;
  const dobLocked = dobUpdateCount >= dobUpdateLimit;

  // Once the database already contains an email, it cannot be edited again.
  const emailLocked = Boolean(customer?.email?.trim());

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      first_name: "",
      last_name: "",
      date_of_birth: "",
      email: "",
    },
  });

  useEffect(() => {
    if (!customer) return;

    reset({
      first_name: customer.first_name || "",
      last_name: customer.last_name || "",
      date_of_birth: customer.date_of_birth || "",
      email: customer.email || "",
    });

    const customerAvatar = customer.avatar || null;
    setAvatar(customerAvatar);
    setInitialAvatar(customerAvatar);
  }, [customer, open, reset]);

  function submit(data: FormData) {
    if (!customer?.id) {
      toast.error("Customer information is not available.");
      return;
    }

    // The profile RPC requires p_email. When the email is already saved,
    // pass that same value so a DOB update does not send NULL and fail
    // the database's immutable-email check.
    const emailToSave = emailLocked
      ? customer.email?.trim().toLowerCase() ?? null
      : data.email?.trim().toLowerCase() || null;

    const nextDob = dobLocked
      ? customer.date_of_birth ?? null
      : data.date_of_birth || null;

    const profileWillBeComplete =
      Boolean(emailToSave) && Boolean(nextDob);

    // Read the one-time reward state before saving. The success popup is
    // displayed only if the database reports that the reward was newly added.
    void (async () => {
      let rewardWasAlreadyCredited = false;

      try {
        const { data: rewardBefore, error: rewardBeforeError } =
          await supabase.rpc("get_my_profile_completion_bonus_status");

        if (rewardBeforeError) {
          throw rewardBeforeError;
        }

        rewardWasAlreadyCredited = Boolean(rewardBefore);
      } catch (error) {
        console.error("Could not check profile reward status:", error);
        toast.error("Couldn't verify your wallet reward. Please try again.");
        return;
      }

      updateMutation.mutate(
        {
          first_name: data.first_name,
          last_name: data.last_name,
          avatar,
          date_of_birth: nextDob,
          email: emailToSave,
        },
        {
          onSuccess: async () => {
            onClose();

            if (!profileWillBeComplete || rewardWasAlreadyCredited) {
              toast.success("Profile updated successfully");
              return;
            }

            try {
              const { data: rewardAfter, error: rewardAfterError } =
                await supabase.rpc("get_my_profile_completion_bonus_status");

              if (rewardAfterError) {
                throw rewardAfterError;
              }

              if (Boolean(rewardAfter)) {
                setShowEmailReward(true);
              } else {
                toast.success("Profile updated successfully");
              }
            } catch (error) {
              console.error("Could not verify profile reward:", error);
              toast.success("Profile updated successfully");
            }
          },
          onError: (error) => {
          const message = error instanceof Error ? error.message : "";

          if (message.includes("DATE_OF_BIRTH_UPDATE_LIMIT_REACHED")) {
            toast.error("Your date of birth can no longer be changed.");
            return;
          }

          if (message.includes("EMAIL_ALREADY_SAVED")) {
            toast.error("An email address has already been saved and cannot be changed.");
            return;
          }

          toast.error(message || "Unable to update profile");
        },
      }
    );
    })();
  }

  return (
    <>
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value) onClose();
      }}
    >
      <DialogContent
        className="
          flex max-h-[90vh] w-[95vw] flex-col overflow-hidden
          rounded-3xl border-neutral-200 bg-white p-0 text-black
          shadow-xl sm:max-w-xl [&>button]:hidden
        "
      >
        <div className="flex shrink-0 items-center justify-between border-b border-neutral-200 bg-white px-6 py-5">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold">
              Edit Profile
            </DialogTitle>
          </DialogHeader>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-300 transition hover:bg-neutral-100"
            aria-label="Close edit profile"
          >
            <X size={18} />
          </button>
        </div>

        <form
          id="edit-profile-form"
          onSubmit={handleSubmit(submit)}
          className="min-h-0 flex-1 space-y-5 overflow-y-auto p-6"
        >
          <AvatarUpload
            customerId={customer?.id || ""}
            avatar={avatar}
            onUpload={setAvatar}
          />

          <div>
            <label className="mb-2 block text-sm font-medium text-neutral-700">
              First Name
            </label>
            <input
              {...register("first_name")}
              placeholder="First name"
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm outline-none transition focus:border-[#C8A44D] focus:bg-white"
            />
            <p className="mt-1 text-xs text-red-500">
              {errors.first_name?.message}
            </p>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-neutral-700">
              Last Name
            </label>
            <input
              {...register("last_name")}
              placeholder="Last name"
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm outline-none transition focus:border-[#C8A44D] focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-neutral-700">
              Date of Birth
            </label>
            <input
              type="date"
              {...register("date_of_birth")}
              max={new Date().toISOString().split("T")[0]}
              disabled={dobLocked}
              className={`w-full rounded-xl border border-neutral-200 px-4 py-3 text-sm outline-none transition ${
                dobLocked
                  ? "cursor-not-allowed bg-neutral-100 text-neutral-400"
                  : "bg-neutral-50 focus:border-[#C8A44D] focus:bg-white"
              }`}
            />
            <p className="mt-2 text-xs leading-5 text-neutral-500">
              {dobLocked
                ? "Your date of birth can no longer be changed."
                : `You can update your date of birth up to 2 times. Changes used: ${dobUpdateCount}/2.`}
            </p>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-neutral-700">
              Email
            </label>
            <input
              type="email"
              {...register("email")}
              placeholder="Enter your email address"
              disabled={emailLocked}
              autoComplete="email"
              className={`w-full rounded-xl border border-neutral-200 px-4 py-3 text-sm outline-none transition ${
                emailLocked
                  ? "cursor-not-allowed bg-neutral-100 text-neutral-500"
                  : "bg-neutral-50 focus:border-[#C8A44D] focus:bg-white"
              }`}
            />
            {errors.email?.message && (
              <p className="mt-1 text-xs text-red-500">
                {errors.email.message}
              </p>
            )}
            <p className="mt-2 text-xs leading-5 text-neutral-500">
              {emailLocked
                ? "Your email address has been saved and cannot be changed."
                : "You can save your email address once. Please check it before saving."}
            </p>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-neutral-700">
              Phone Number
            </label>
            <input
              value={customer?.phone || ""}
              readOnly
              className="w-full rounded-xl border border-neutral-200 bg-neutral-100 px-4 py-3 text-sm text-neutral-500 outline-none"
            />
          </div>
        </form>

        {(isDirty || avatar !== initialAvatar) && (
          <div className="shrink-0 border-t border-neutral-200 bg-white p-6 pt-4">
            <button
              type="submit"
              form="edit-profile-form"
              disabled={updateMutation.isPending || !customer?.id}
              className="w-full rounded-xl bg-[#C8A44D] py-3.5 font-semibold text-black transition hover:bg-[#b8943f] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {updateMutation.isPending ? "Saving..." : "Save Changes"}
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>

    {/* One-time email completion reward celebration */}
    <Dialog open={showEmailReward} onOpenChange={setShowEmailReward}>
      <DialogContent
        className="w-[92vw] max-w-[420px] overflow-hidden rounded-[28px] border border-[#C8A44D]/30 bg-white p-0 text-neutral-900 shadow-2xl [&>button]:hidden"
      >
        <div className="relative overflow-hidden bg-[#11100D] px-7 pb-8 pt-9 text-center text-white">
          <div className="pointer-events-none absolute -right-12 -top-14 h-40 w-40 rounded-full bg-[#C8A44D]/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-16 -left-12 h-40 w-40 rounded-full bg-[#C8A44D]/15 blur-3xl" />

          <button
            type="button"
            onClick={() => setShowEmailReward(false)}
            className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 text-white/70 transition hover:bg-white/10 hover:text-white"
            aria-label="Close reward message"
          >
            <X size={17} />
          </button>

          <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#C8A44D]/40 bg-[#C8A44D]/15 text-[#E5C66D] shadow-[0_0_35px_rgba(200,164,77,0.16)]">
            <Gift size={30} strokeWidth={1.7} />
            <Sparkles size={16} className="absolute -right-2 -top-2 text-[#E5C66D]" />
          </div>

          <p className="relative mt-5 text-[11px] font-semibold uppercase tracking-[0.24em] text-[#D8BD73]">
            A little something from us
          </p>
          <h2 className="relative mt-2 text-2xl font-semibold tracking-tight">
            You just got ₹5 richer!
          </h2>
          <p className="relative mx-auto mt-2 max-w-[290px] text-sm leading-6 text-white/65">
            Thanks for completing your profile. Your T&amp;M Wallet just got a little love.
          </p>
        </div>

        <div className="px-7 pb-7 pt-6 text-center">
          <div className="mx-auto flex max-w-[270px] items-center justify-center gap-3 rounded-2xl border border-[#C8A44D]/35 bg-[#FFFCF4] px-5 py-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#C8A44D]/15 text-[#9A7628]">
              <Check size={19} strokeWidth={2.5} />
            </div>
            <div className="text-left">
              <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">Wallet bonus credited</p>
              <p className="text-2xl font-bold leading-tight text-neutral-900">₹5.00</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowEmailReward(false)}
            className="mt-6 w-full rounded-xl bg-[#C8A44D] px-5 py-3.5 text-sm font-semibold text-black transition hover:bg-[#B8943F] active:scale-[0.99]"
          >
            Yay, thank you! 💛
          </button>
          <p className="mt-3 text-[11px] text-neutral-400">
            Happy shopping with T&amp;M Jewels.
          </p>
        </div>
      </DialogContent>
    </Dialog>
    </>
  );
}
