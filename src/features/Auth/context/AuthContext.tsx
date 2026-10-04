import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  supabase,
} from "@/shared/lib/supabase";

import {
  getCustomerByPhone,
} from "@/features/customers/services/customer.service";


/*
 * =========================================================
 * CUSTOMER
 * =========================================================
 */

export interface Customer {

  id: string;

  first_name: string;

  last_name?: string | null;

  email?: string | null;

  phone?: string | null;

  date_of_birth?: string | null;

  date_of_birth_update_count?: number;

  avatar?: string | null;

  status?: string;

  email_verified?: boolean;

  phone_verified?: boolean;

  notes?: string | null;

  last_login_at?: string | null;

  created_at?: string;

  updated_at?: string;

  deleted_at?: string | null;

  auth_user_id?: string | null;

  customer_type?: "guest" | "member" | null;

}


/*
 * =========================================================
 * AUTH CONTEXT TYPE
 * =========================================================
 */

interface AuthContextType {

  customer: Customer | null;

  loading: boolean;

  loginWithPhone: (
    phone: string
  ) => Promise<Customer | null>;

  logout: () => Promise<void>;

  updateCustomer: (
    customer: Customer
  ) => void;

  refreshCustomer: (
    phone?: string | null
  ) => Promise<Customer | null>;

}


const AuthContext =
  createContext<
    AuthContextType | undefined
  >(
    undefined
  );


/*
 * =========================================================
 * NORMALIZE PHONE
 * =========================================================
 */

function normalizePhone(
  phone?: string | null
) {

  if (!phone) {

    return "";

  }

  return phone
    .replace(
      /\D/g,
      ""
    )
    .slice(-10);

}


/*
 * =========================================================
 * FETCH CUSTOMER
 * =========================================================
 */

async function fetchCustomer(
  phone: string,
  authUserId?: string | null
): Promise<Customer | null> {

  /*
   * AUTHENTICATED USER = AUTHORITATIVE CUSTOMER
   *
   * Never resolve an authenticated customer by phone first.
   * A phone number can exist on an old Guest row and on the
   * current Member row. auth_user_id uniquely identifies the
   * currently authenticated customer.
   */
  if (authUserId) {

    const {
      data,
      error,
    } = await supabase
      .from("customers")
      .select("*")
      .eq(
        "auth_user_id",
        authUserId
      )
      .is(
        "deleted_at",
        null
      )
      .maybeSingle();

    if (error) {

      console.error(
        "[T&M AUTH] Customer lookup by auth_user_id failed:",
        error
      );

      throw error;

    }

    if (data) {

      return data as Customer;

    }

  }

  /*
   * Legacy fallback only.
   */
  const normalizedPhone =
    normalizePhone(
      phone
    );

  if (!normalizedPhone) {

    return null;

  }

  const customer =
    await getCustomerByPhone(
      normalizedPhone
    );

  return customer as Customer | null;

}


/*
 * =========================================================
 * AUTH PROVIDER
 * =========================================================
 */

export function AuthProvider({

  children,

}: {

  children: React.ReactNode;

}) {


  const [
    customer,
    setCustomer,
  ] = useState<
    Customer | null
  >(null);


  const [
    loading,
    setLoading,
  ] = useState(true);

  /*
   * Prevent an older async customer lookup from overwriting
   * a newer authenticated session/customer state.
   */
  const customerLoadSequence =
    useRef(0);


  /*
   * =======================================================
   * RESTORE CACHED CUSTOMER
   * =======================================================
   *
   * Supabase restores its persisted Auth session asynchronously
   * during page initialization. Hydrate the last known customer
   * immediately so checkout does not briefly fall back to Login
   * while the Auth session is being restored.
   *
   * The cached customer is only a UI hydration fallback. The
   * authenticated Supabase session is still verified below
   * before the customer is treated as authenticated.
   * =======================================================
   */

  function loadCachedCustomer(): Customer | null {

    try {

      const cached =
        localStorage.getItem(
          "tnm_customer"
        );

      if (!cached) {

        return null;

      }

      const parsed =
        JSON.parse(
          cached
        ) as Customer;

      if (!parsed?.id) {

        return null;

      }

      setCustomer(
        parsed
      );

      return parsed;

    } catch (error) {

      console.warn(
        "Failed to restore cached customer:",
        error
      );

      localStorage.removeItem(
        "tnm_customer"
      );

      return null;

    }

  }


  /*
   * =======================================================
   * LOAD CUSTOMER FROM AUTHENTICATED SESSION
   * =======================================================
   */

  async function loadCustomerFromSession(
    session: {
      user: {
        id?: string | null;
        phone?: string | null;
      };
    } | null
  ) {

    if (!session?.user) {

      /*
       * Do not immediately erase the cached customer here.
       * Supabase can briefly report no session while its
       * persisted session is being restored. The initialization
       * flow below performs the authoritative session check.
       */

      return null;

    }


    const phone =
      normalizePhone(
        session.user.phone
      );


    if (!phone) {

      setCustomer(null);

      localStorage.removeItem(
        "tnm_customer"
      );

      return null;

    }


    const requestId =
      ++customerLoadSequence.current;

    try {

      const customerData =
        await fetchCustomer(
          phone,
          session.user.id
        );

      if (
        requestId !==
        customerLoadSequence.current
      ) {

        return null;

      }

      setCustomer(
        customerData
      );


      if (customerData) {

        localStorage.setItem(
          "tnm_customer",
          JSON.stringify(
            customerData
          )
        );

      } else {

        localStorage.removeItem(
          "tnm_customer"
        );

      }


      return customerData;

    } catch (error) {

      console.error(
        "Failed to load authenticated customer:",
        error
      );

      if (
        requestId ===
        customerLoadSequence.current
      ) {

        setCustomer(null);

      }

      return null;

    }

  }


  /*
   * =======================================================
   * LOGIN WITH PHONE
   * =======================================================
   *
   * OTP sending and verification are handled by
   * LoginStep/AuthDialog through Supabase Auth.
   *
   * This function only confirms that a valid Supabase
   * session exists and loads the corresponding T&M
   * customer record.
   * =======================================================
   */

  async function loginWithPhone(
    phone: string
  ): Promise<Customer | null> {

    const normalizedPhone =
      normalizePhone(
        phone
      );


    if (!normalizedPhone) {

      return null;

    }


    try {

      const {
        data,
        error,
      } =
        await supabase.auth.getUser();


      if (
        error ||
        !data.user
      ) {

        console.error(
          "Authenticated Supabase user not found:",
          error
        );

        return null;

      }


      const authenticatedPhone =
        normalizePhone(
          data.user.phone
        );


      if (
        !authenticatedPhone ||
        authenticatedPhone !== normalizedPhone
      ) {

        console.error(
          "Authenticated phone does not match requested phone."
        );

        return null;

      }


      return await loadCustomerFromSession({
        user: {
          id:
            data.user.id,
          phone:
            data.user.phone,
        },
      });

    } catch (error) {

      console.error(
        "Failed to resolve authenticated customer:",
        error
      );

      return null;

    }

  }


  /*
   * =======================================================
   * LOAD SESSION
   * =======================================================
   */

  async function loadSession() {

    /*
     * Hydrate the last known customer first. This prevents a
     * full-page refresh from showing Checkout Login while
     * Supabase is restoring its persisted OTP/Auth session.
     */
    loadCachedCustomer();

    try {

      const {
        data,
        error,
      } =
        await supabase.auth.getSession();


      if (
        error
      ) {

        console.error(
          "Failed to load Supabase session:",
          error
        );

        /*
         * Keep the cached customer visible rather than forcing
         * Checkout back to Login because of a transient session
         * initialization error.
         */
        return;

      }


      if (data.session) {

        await loadCustomerFromSession(
          data.session
        );

      } else {

        /*
         * There is genuinely no persisted Auth session.
         * Only now is it safe to clear the cached customer.
         */
        setCustomer(null);

        localStorage.removeItem(
          "tnm_customer"
        );

      }

    } catch (error) {

      console.error(
        "Auth initialization error:",
        error
      );

      /*
       * Do not wipe the cached customer on a transient
       * initialization exception.
       */

    } finally {

      setLoading(false);

    }

  }


  /*
   * =======================================================
   * AUTH INITIALIZATION
   * =======================================================
   */

  useEffect(() => {

    let mounted = true;


    loadSession();


    const {
      data: {
        subscription,
      },
    } =
      supabase.auth.onAuthStateChange(
        async (
          event,
          session
        ) => {

          if (
            !mounted
          ) {

            return;

          }


          if (
            event === "SIGNED_OUT"
          ) {

            setCustomer(null);

            localStorage.removeItem(
              "tnm_customer"
            );

            return;

          }

          /*
           * Ignore a transient null session callback during
           * initialization. loadSession() performs the
           * authoritative persisted-session check.
           */
          if (!session) {

            return;

          }


          /*
           * SIGNED_IN / TOKEN_REFRESHED / USER_UPDATED
           *
           * All of these should resolve the current
           * authenticated user to the T&M customer.
           */

          try {

            await loadCustomerFromSession(
              session
            );

          } catch (error) {

            console.error(
              "Failed to synchronize authenticated customer:",
              error
            );

            if (mounted) {

              setCustomer(null);

            }

          }

        }
      );


    return () => {

      mounted = false;

      subscription.unsubscribe();

    };

  }, []);


  /*
   * =======================================================
   * LOGOUT
   * =======================================================
   */

  async function logout() {

    try {

      const {
        error,
      } =
        await supabase.auth.signOut();


      if (error) {

        throw error;

      }

    } catch (error) {

      console.error(
        "Supabase logout error:",
        error
      );

      throw error;

    } finally {

      localStorage.removeItem(
        "tnm_customer"
      );

      setCustomer(null);

    }

  }


  /*
   * =========================================================
   * REFRESH CUSTOMER
   * =========================================================
   *
   * Re-reads the customer row from the database while keeping
   * the existing Supabase Auth session intact. This is important
   * when a Guest is upgraded to a Member: the Auth session does
   * not change, so Supabase does not emit a SIGNED_IN event and
   * the existing customer state would otherwise remain Guest.
   * =========================================================
   */

  async function refreshCustomer(
    phone?: string | null
  ): Promise<Customer | null> {

    try {

      const {
        data,
        error,
      } = await supabase.auth.getUser();

      if (error || !data.user) {

        setCustomer(null);
        localStorage.removeItem(
          "tnm_customer"
        );

        return null;

      }

      const authenticatedPhone =
        normalizePhone(
          data.user.phone
        );

      const resolvedPhone =
        normalizePhone(
          phone
        ) ||
        authenticatedPhone;

      const customerData =
        await fetchCustomer(
          resolvedPhone,
          data.user.id
        );

      setCustomer(
        customerData
      );

      if (customerData) {

        localStorage.setItem(
          "tnm_customer",
          JSON.stringify(
            customerData
          )
        );

      } else {

        localStorage.removeItem(
          "tnm_customer"
        );

      }

      return customerData;

    } catch (error) {

      console.error(
        "Failed to refresh customer:",
        error
      );

      return null;

    }

  }



  /*
   * =========================================================
   * UPDATE CUSTOMER
   * =========================================================
   *
   * Keeps AuthContext synchronized immediately after a
   * profile update so the account UI does not require a
   * page refresh.
   * =========================================================
   */

  function updateCustomer(
    updatedCustomer: Customer
  ) {

    setCustomer(
      updatedCustomer
    );

    localStorage.setItem(
      "tnm_customer",
      JSON.stringify(
        updatedCustomer
      )
    );

  }


  /*
   * =========================================================
   * PROVIDER
   * =========================================================
 */

  return (

    <AuthContext.Provider
      value={{

        customer,

        loading,

        loginWithPhone,

        logout,

        updateCustomer,

        refreshCustomer,

      }}
    >

      {children}

    </AuthContext.Provider>

  );

}


/*
 * =========================================================
 * USE AUTH
 * =========================================================
 */

export function useAuth() {

  const context =
    useContext(
      AuthContext
    );


  if (!context) {

    throw new Error(
      "useAuth must be used inside AuthProvider"
    );

  }


  return context;

}
