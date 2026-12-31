import { useMutation } from "@tanstack/react-query";

import { updateCustomerProfile } from "../services/customer-profile.service";
import { useCustomerStore } from "../store/customer.store";
import { useAuth } from "@/features/Auth/context/AuthContext";
import type { Customer } from "@/features/Auth/context/AuthContext";

interface UpdateCustomerProfileData {
  first_name: string;
  last_name?: string;
  avatar?: string | null;
  date_of_birth?: string | null;
  email?: string | null;
}

export function useCustomerProfileMutation(customerId?: string) {
  const setCustomer = useCustomerStore((state) => state.setCustomer);
  const { updateCustomer } = useAuth();

  const updateMutation = useMutation<
    Customer,
    Error,
    UpdateCustomerProfileData
  >({
    mutationFn: (data: UpdateCustomerProfileData) => {
      if (!customerId) {
        throw new Error("Customer ID is required");
      }

      return updateCustomerProfile(customerId, data);
    },
    onSuccess: (updatedCustomer) => {
      setCustomer(updatedCustomer);
      updateCustomer(updatedCustomer);
    },
  });

  return { updateMutation };
}
