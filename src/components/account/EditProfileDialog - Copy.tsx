import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { useAuth } from "@/features/Auth/context/AuthContext";
import { useCustomerProfileMutation } from "@/features/customers/hooks/useCustomerProfileMutation";
import AvatarUpload from "./AvatarUpload";

const schema = z.object({
  first_name: z.string().min(2, "First name is required"),
  last_name: z.string().optional(),
  email: z.string().trim().refine(
    (value) => value === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
    "Please enter a valid email address"
  ),
  date_of_birth: z.string().optional(),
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

  const dobUpdateCount = customer?.date_of_birth_update_count ?? 0;
  const dobLocked = dobUpdateCount >= 2;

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
      email: "",
      date_of_birth: "",
    },
  });

  useEffect(() => {
    if (!customer) return;

    reset({
      first_name: customer.first_name || "",
      last_name: customer.last_name || "",
      email: customer.email || "",
      date_of_birth: customer.date_of_birth || "",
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

    updateMutation.mutate(
      {
        first_name: data.first_name,
        last_name: data.last_name,
        email: data.email.trim().toLowerCase() || null,
        avatar,
        date_of_birth: dobLocked
          ? customer.date_of_birth ?? null
          : data.date_of_birth || null,
      },
      {
        onSuccess: () => {
          toast.success("Profile updated successfully");
          onClose();
        },
        onError: (error) => {
          const message = error instanceof Error ? error.message : "";
          if (message.includes("DATE_OF_BIRTH_UPDATE_LIMIT_REACHED")) {
            toast.error("Your date of birth can no longer be changed.");
            return;
          }
          toast.error(message || "Unable to update profile");
        },
      }
    );
  }

  return (
    <Dialog open={open} onOpenChange={(value) => { if (!value) onClose(); }}>
      <DialogContent className="flex max-h-[90vh] w-[95vw] flex-col overflow-hidden rounded-3xl border-neutral-200 bg-white p-0 text-black shadow-xl sm:max-w-xl [&>button]:hidden">
        <div className="flex shrink-0 items-center justify-between border-b border-neutral-200 bg-white px-6 py-5">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold">Edit Profile</DialogTitle>
          </DialogHeader>
          <button type="button" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-300 transition hover:bg-neutral-100" aria-label="Close edit profile">
            <X size={18} />
          </button>
        </div>

        <form id="edit-profile-form" onSubmit={handleSubmit(submit)} className="min-h-0 flex-1 space-y-5 overflow-y-auto p-6">
          <AvatarUpload customerId={customer?.id || ""} avatar={avatar} onUpload={setAvatar} />

          <div>
            <label className="mb-2 block text-sm font-medium text-neutral-700">First Name</label>
            <input {...register("first_name")} placeholder="First name" className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm outline-none transition focus:border-[#C8A44D] focus:bg-white" />
            <p className="mt-1 text-xs text-red-500">{errors.first_name?.message}</p>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-neutral-700">Last Name</label>
            <input {...register("last_name")} placeholder="Last name" className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm outline-none transition focus:border-[#C8A44D] focus:bg-white" />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-neutral-700">Date of Birth</label>
            <input type="date" {...register("date_of_birth")} max={new Date().toISOString().split("T")[0]} disabled={dobLocked} className={`w-full rounded-xl border border-neutral-200 px-4 py-3 text-sm outline-none transition ${dobLocked ? "cursor-not-allowed bg-neutral-100 text-neutral-400" : "bg-neutral-50 focus:border-[#C8A44D] focus:bg-white"}`} />
            <p className="mt-2 text-xs leading-5 text-neutral-500">
              {dobLocked ? "Your date of birth can no longer be changed." : `You can update your date of birth up to 2 times. Changes used: ${dobUpdateCount}/2.`}
            </p>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-neutral-700">Email</label>
            <input type="email" autoComplete="email" {...register("email")} placeholder="Enter your email address" className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-neutral-800 outline-none transition focus:border-[#C8A44D] focus:bg-white" />
            <p className="mt-1 text-xs text-red-500">{errors.email?.message}</p>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-neutral-700">Phone Number</label>
            <input value={customer?.phone || ""} readOnly className="w-full rounded-xl border border-neutral-200 bg-neutral-100 px-4 py-3 text-sm text-neutral-500 outline-none" />
          </div>
        </form>

        {(isDirty || avatar !== initialAvatar) && (
          <div className="shrink-0 border-t border-neutral-200 bg-white p-6 pt-4">
            <button type="submit" form="edit-profile-form" disabled={updateMutation.isPending || !customer?.id} className="w-full rounded-xl bg-[#C8A44D] py-3.5 font-semibold text-black transition hover:bg-[#b8943f] disabled:cursor-not-allowed disabled:opacity-70">
              {updateMutation.isPending ? "Saving..." : "Save Changes"}
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
