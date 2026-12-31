
import { Navigate } from "react-router-dom";
import { useAuth } from "@/features/Auth/context/AuthContext";
import AccountDashboard from "@/components/account/AccountDashboard";

export default function AccountPage() {
  const { customer, loading } = useAuth();

  // Wait until authentication has been checked.
  if (loading) {
    return null;
  }

  // Never show My Account without an authenticated customer.
  if (!customer) {
    return <Navigate to="/" replace />;
  }

  return <AccountDashboard />;
}
