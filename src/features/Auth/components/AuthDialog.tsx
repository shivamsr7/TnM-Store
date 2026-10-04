import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";

import {
  applyReferralCode,
} from "@/features/customers/services/customerReferral.service";

import {
  useState,
  useEffect,
  useRef,
} from "react";

import {
  Phone,
  ArrowLeft,
  Crown,
  Loader2,
} from "lucide-react";

import {
  AnimatePresence,
  motion,
} from "framer-motion";

import {
  toast,
} from "sonner";

import logo from "@/assets/logo/mainLogo.png";

import {
  supabase,
} from "@/shared/lib/supabase";

import {
  createCustomer,
  upgradeGuestToMember,
} from "@/features/customers/services/customer.service";

import {
  useAuth,
} from "@/features/Auth/context/AuthContext";


interface Props {

  open: boolean;

  onOpenChange: (
    open: boolean
  ) => void;

  onAuthSuccess?: (
    customer: any
  ) => void;

}


type Step =
  | "phone"
  | "otp"
  | "profile";


/*
 * =========================================================
 * COMPONENT
 * =========================================================
 */

export default function AuthDialog({

  open,

  onOpenChange,

  onAuthSuccess,

}: Props) {


  /*
   * =========================================================
   * AUTH
   * =========================================================
   */

  const {
    loginWithPhone,
    refreshCustomer,
  } = useAuth();


  /*
   * =========================================================
   * STATE
   * =========================================================
   */

  const [
    step,
    setStep,
  ] = useState<Step>(
    "phone"
  );


  const [
    phone,
    setPhone,
  ] = useState("");


  const [
    otp,
    setOtp,
  ] = useState([
    "",
    "",
    "",
    "",
    "",
    "",
  ]);


  const [
    timer,
    setTimer,
  ] = useState(30);


  const [
    sendingOtp,
    setSendingOtp,
  ] = useState(false);


  const [
    verifyingOtp,
    setVerifyingOtp,
  ] = useState(false);


  const [
    creatingAccount,
    setCreatingAccount,
  ] = useState(false);


  const [
    fullName,
    setFullName,
  ] = useState("");


  const [
    email,
    setEmail,
  ] = useState("");


  const [
    referralCode,
    setReferralCode,
  ] = useState("");


  const [
    authSuccess,
    setAuthSuccess,
  ] = useState(false);


  const [
    successMessage,
    setSuccessMessage,
  ] = useState("");


  /*
   * =========================================================
   * OTP REFS
   * =========================================================
   */

  const otpRefs =
    useRef<
      (HTMLInputElement | null)[]
    >([]);


  /*
   * =========================================================
   * VALIDATION
   * =========================================================
   */

  const isPhoneValid =
    phone.length === 10;


  const isOtpValid =
    otp.join("").length === 6;


  const isProfileValid =
    fullName.trim().length >= 2 &&
    (
      email === "" ||
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        email
      )
    );


  /*
   * =========================================================
   * TIMER
   * =========================================================
   */

  useEffect(() => {

    if (
      step !== "otp"
    ) {

      return;

    }


    if (
      timer === 0
    ) {

      return;

    }


    const interval =
      setInterval(() => {

        setTimer(
          (prev) =>
            prev - 1
        );

      }, 1000);


    return () =>
      clearInterval(
        interval
      );

  }, [
    step,
    timer,
  ]);


  /*
   * =========================================================
   * CLOSE DIALOG
   * =========================================================
   */

  function closeDialog() {

    setStep(
      "phone"
    );


    setPhone(
      ""
    );


    setOtp([
      "",
      "",
      "",
      "",
      "",
      "",
    ]);


    setFullName(
      ""
    );


    setEmail(
      ""
    );


    setReferralCode(
      ""
    );


    setTimer(
      30
    );


    setSendingOtp(
      false
    );


    setVerifyingOtp(
      false
    );


    setCreatingAccount(
      false
    );


    setAuthSuccess(
      false
    );


    setSuccessMessage(
      ""
    );


    onOpenChange(
      false
    );

  }


  /*
   * =========================================================
   * CHANGE PHONE
   * =========================================================
   */

  function changePhone() {

    setStep(
      "phone"
    );


    setTimer(
      30
    );


    setSendingOtp(
      false
    );


    setVerifyingOtp(
      false
    );


    setCreatingAccount(
      false
    );


    setOtp([
      "",
      "",
      "",
      "",
      "",
      "",
    ]);

  }


  /*
   * =========================================================
   * VERIFY OTP
   * =========================================================
   */

  async function handleVerifyOtp() {

    if (
      verifyingOtp ||
      !isOtpValid
    ) {
      return;
    }

    try {

      setVerifyingOtp(
        true
      );

      const normalizedPhone =
        phone
          .replace(
            /\D/g,
            ""
          )
          .slice(-10);


      /*
       * =====================================================
       * VERIFY REAL SUPABASE OTP
       * =====================================================
       */

      const {
        data: verifyData,
        error: verifyError,
      } =
        await supabase.auth.verifyOtp({

          phone:
            `+91${normalizedPhone}`,

          token:
            otp.join(""),

          type:
            "sms",

        });


      /*
       * =====================================================
       * DIAGNOSTIC RESULT
       * =====================================================
       *
       * We intentionally inspect the returned user/session
       * before calling AuthContext.
       * =====================================================
       */

      console.log(
        "[T&M AUTH] OTP verification result:",
        {
          hasUser:
            !!verifyData?.user,

          hasSession:
            !!verifyData?.session,

          userId:
            verifyData?.user?.id ?? null,

          userPhone:
            verifyData?.user?.phone ?? null,

          sessionAccessToken:
            !!verifyData?.session?.access_token,

          error:
            verifyError
              ? {
                  message:
                    verifyError.message,

                  status:
                    verifyError.status,

                  code:
                    verifyError.code,
                }
              : null,
        }
      );


      /*
       * =====================================================
       * OTP VERIFICATION FAILED
       * =====================================================
       */

      if (
        verifyError
      ) {

        console.error(
          "[T&M AUTH] OTP verification failed:",
          {
            message:
              verifyError.message,

            status:
              verifyError.status,

            code:
              verifyError.code,

          }
        );

        throw verifyError;

      }


      /*
       * =====================================================
       * VERIFY SESSION WAS CREATED
       * =====================================================
       */

      if (
        !verifyData?.session ||
        !verifyData?.user
      ) {

        console.error(
          "[T&M AUTH] OTP verified but Supabase session was not created.",
          {
            hasUser:
              !!verifyData?.user,

            hasSession:
              !!verifyData?.session,

            userId:
              verifyData?.user?.id ?? null,

          }
        );

        throw new Error(
          "OTP verified but Supabase session was not created."
        );

      }


      /*
       * =====================================================
       * VERIFY SESSION IS AVAILABLE FROM THE CLIENT
       * =====================================================
       *
       * This second check helps distinguish a successful
       * OTP response from a client-side session persistence
       * problem.
       * =====================================================
       */

      const {
        data: sessionData,
        error: sessionError,
      } =
        await supabase.auth.getSession();


      console.log(
        "[T&M AUTH] Session immediately after OTP:",
        {
          hasSession:
            !!sessionData?.session,

          userId:
            sessionData?.session?.user?.id ?? null,

          error:
            sessionError
              ? {
                  message:
                    sessionError.message,

                  status:
                    sessionError.status,

                  name:
                    sessionError.name,
                }
              : null,
        }
      );


      if (
        sessionError
      ) {

        console.error(
          "[T&M AUTH] Failed to read session after OTP:",
          sessionError
        );

        throw sessionError;

      }


      if (
        !sessionData?.session
      ) {

        throw new Error(
          "OTP verification succeeded, but the client session is missing."
        );

      }


      /*
       * =====================================================
       * OTP VERIFIED SUCCESS MESSAGE
       * =====================================================
       *
       * Show a clear confirmation immediately after the OTP
       * and Supabase session have been successfully verified.
       * This appears before the existing customer/profile
       * resolution continues.
       * =====================================================
       */

      toast.success(
        "Mobile number verified successfully ✨"
      );


      /*
       * =====================================================
       * RESOLVE T&M CUSTOMER
       * =====================================================
       */

      const customer =
        await loginWithPhone(
          normalizedPhone
        );


      /*
       * =====================================================
       * EXISTING CUSTOMER
       * =====================================================
       *
       * AuthContext now resolves customers by the authenticated
       * Supabase user. Therefore a Guest customer can have a
       * populated auth_user_id and still be a Guest.
       *
       * IMPORTANT:
       * Do NOT use "!customer.auth_user_id" to decide whether
       * Guest → Member is required.
       *
       * The authoritative membership field is customer_type.
       * =====================================================
       */

      if (
        customer
      ) {

        /*
         * -----------------------------------------------------
         * EXISTING GUEST → MEMBER
         * -----------------------------------------------------
         */

        if (
          customer.customer_type === "guest"
        ) {

          try {

            console.log(
              "[T&M AUTH] Authenticated Guest detected. Upgrading to Member:",
              {
                customerId:
                  customer.id,
                authUserId:
                  customer.auth_user_id,
                customerType:
                  customer.customer_type,
              }
            );

            const memberCustomer =
              await upgradeGuestToMember(
                normalizedPhone
              );

            /*
             * The RPC changes the customer row in Supabase.
             * Refresh AuthContext so every protected route,
             * including Play & Earn, sees the new Member state.
             */
            let upgradedCustomer =
              await refreshCustomer(
                normalizedPhone
              );

            /*
             * If the database update succeeded but the immediate
             * AuthContext refresh has not resolved yet, use the
             * RPC result as the local fallback.
             */
            if (
              !upgradedCustomer
            ) {

              upgradedCustomer = {
                ...customer,
                id:
                  memberCustomer.customer_id ||
                  customer.id,
                auth_user_id:
                  memberCustomer.auth_user_id ||
                  customer.auth_user_id ||
                  null,
                customer_type:
                  memberCustomer.customer_type ||
                  "member",
                phone_verified:
                  Boolean(
                    memberCustomer.phone_verified ??
                    customer.phone_verified
                  ),
              };

            }

            console.log(
              "[T&M AUTH] Guest → Member upgrade complete:",
              {
                customerId:
                  upgradedCustomer?.id,
                customerType:
                  upgradedCustomer?.customer_type,
                authUserId:
                  upgradedCustomer?.auth_user_id,
              }
            );

            /*
             * Never allow the UI to continue with a Guest object
             * after the upgrade RPC has succeeded.
             */
            if (
              upgradedCustomer?.customer_type !==
              "member"
            ) {

              throw new Error(
                "Member upgrade completed, but the customer is still not marked as a Member. Please try again."
              );

            }

            setSuccessMessage(
              "Welcome to T&M Family ✨"
            );

            setAuthSuccess(
              true
            );

            onAuthSuccess?.(
              upgradedCustomer
            );

            return;

          } catch (
            guestUpgradeError: any
          ) {

            console.error(
              "[T&M AUTH] Authenticated Guest → Member upgrade failed:",
              guestUpgradeError
            );

            const guestUpgradeMessage =
              guestUpgradeError instanceof Error
                ? guestUpgradeError.message
                : String(
                    guestUpgradeError?.message ??
                    guestUpgradeError ??
                    ""
                  );

            /*
             * This is an authenticated existing customer.
             * Never fall through to createCustomer(), because that
             * can create a duplicate customer/auth_user_id.
             */
            toast.error(
              guestUpgradeMessage ||
              "Unable to activate your T&M Member account. Please try again."
            );

            return;

          }

        }

        /*
         * -----------------------------------------------------
         * EXISTING MEMBER
         * -----------------------------------------------------
         */

        setSuccessMessage(
          "Welcome back to T&M Family ✨"
        );

        setAuthSuccess(
          true
        );

        onAuthSuccess?.(
          customer
        );

        return;

      }


      /*
       * =====================================================
       * NO EXISTING CUSTOMER
       * =====================================================
       *
       * The Supabase Auth session is valid, but no customer row
       * is linked to it yet. Continue to the normal profile flow.
       * =====================================================
       */

      setTimeout(() => {

        setStep(
          "profile"
        );

      }, 300);

    } catch (
      error
    ) {

      console.error(
        "[T&M AUTH] OTP verification error:",
        error
      );


      const message =
        error instanceof Error
          ? error.message
          : "Unable to verify OTP";


      if (
        message.toLowerCase().includes("invalid") ||
        message.toLowerCase().includes("expired") ||
        message.toLowerCase().includes("otp")
      ) {

        toast.error(
          "Invalid or expired OTP. Please check and try again."
        );

      } else {

        toast.error(
          "Unable to complete login. Please try again."
        );

      }

    } finally {

      setVerifyingOtp(
        false
      );

    }

  }


  /*
   * =========================================================
   * CREATE CUSTOMER
   * =========================================================
   */

  async function handleCreateAccount() {

    if (
      creatingAccount ||
      !isProfileValid
    ) {
      return;
    }

    setCreatingAccount(
      true
    );

    try {

      const normalizedPhone =
        phone
          .replace(/\D/g, "")
          .slice(-10);


      /*
       * =====================================================
       * NEW MEMBER ONLY
       * =====================================================
       *
       * Guest customers are upgraded immediately after OTP
       * verification in handleVerifyOtp().
       *
       * Therefore reaching this function means the Guest upgrade
       * explicitly reported that no Guest customer exists.
       *
       * Do not call upgradeGuestToMember() here again.
       */

      const nameParts =
        fullName
          .trim()
          .split(/\s+/);


      const firstName =
        nameParts[0];


      const lastName =
        nameParts
          .slice(1)
          .join(" ");


      const createdCustomer =
        await createCustomer({

          first_name:
            firstName,

          last_name:
            lastName,

          email:
            email ||
            undefined,

          phone:
            normalizedPhone,

        });


      /*
       * -----------------------------------------------------
       * REFERRAL
       * -----------------------------------------------------
       */

      if (
        referralCode.trim()
      ) {

        try {

          await applyReferralCode(
            createdCustomer.id,
            referralCode.trim()
          );

        } catch (
          referralError
        ) {

          console.error(
            "Referral code error:",
            referralError
          );


          toast.error(
            "Account created, but referral code could not be applied."
          );

        }

      }


      /*
       * -----------------------------------------------------
       * LOGIN IMMEDIATELY
       * -----------------------------------------------------
       */

      const loggedInCustomer =
        await loginWithPhone(
          normalizedPhone
        );


      if (
        loggedInCustomer
      ) {

        setSuccessMessage(
          "Welcome to T&M Family ✨"
        );


        setAuthSuccess(
          true
        );


        onAuthSuccess?.(
          loggedInCustomer
        );


        return;

      }


      /*
       * Fallback
       */

      setSuccessMessage(
        "Welcome to T&M Family ✨"
      );


      setAuthSuccess(
        true
      );


      onAuthSuccess?.(
        createdCustomer
      );

    } catch (
      error
    ) {

      console.error(
        "Create customer error:",
        error
      );


      toast.error(
        "Unable to create account. Please try again."
      );

    } finally {

      setCreatingAccount(
        false
      );

    }

  }

  /*
   * =========================================================
   * UI
   * =========================================================
   */

  return (

    <Dialog
      open={
        open
      }

      onOpenChange={
        closeDialog
      }
    >

      <DialogContent
        className="
          flex
          h-[100dvh]
          w-screen
          max-w-none
          flex-col
          overflow-hidden
          rounded-none
          border-0
          border-[#C8A44D]/30
          bg-black
          p-0
          text-white
          shadow-2xl
          [&>button]:right-4
          [&>button]:top-4
          [&>button]:h-10
          [&>button]:w-10
          [&>button]:rounded-full
          [&>button]:border
          [&>button]:border-white/10
          [&>button]:bg-white/[0.03]
          [&>button]:p-2
          [&>button]:opacity-80
          [&>button]:transition
          md:[&>button]:right-5
          md:[&>button]:top-5
          md:[&>button]:h-9
          md:[&>button]:w-9
          md:[&>button]:rounded-full
          md:[&>button]:border-0
          md:[&>button]:bg-transparent
          md:h-auto
          md:w-full
          md:max-w-md
          md:rounded-3xl
          md:border
        "
      >

        {/* =================================================
            BRAND HEADER
        ================================================== */}

        <div
          className="
            shrink-0
            bg-gradient-to-b
            from-black
            via-[#111111]
            to-black
            border-b
            border-white/10
            px-5
            pb-5
            pt-5
            md:border-b-0
            md:px-6
            md:pb-5
            md:pt-8
          "
        >

          <div
            className="
              flex
              flex-col
              items-center
              text-center
            "
          >

            <img
              src={
                logo
              }

              alt="T&M Jewels"

              className="
                h-10
                w-auto
                object-contain
                md:h-20
              "
            />


            <h2
              className="
                mt-2
                text-xl
                font-semibold
                tracking-wide
                text-[#C8A44D]
                md:mt-3
                md:text-2xl
              "
            >

              T&M Jewels

            </h2>


            <p
              className="
                mt-1.5
                text-xs
                text-neutral-300
                md:mt-1
                md:text-sm
              "
            >

              Your luxury jewellery experience

            </p>

          </div>


          <div
            className="
              mt-5
              grid
              grid-cols-3
              gap-2.5
              md:mt-4
            "
          >

            <div
              className="
                flex
                h-20
                flex-col
                items-center
                justify-center
                rounded-2xl
                border
                border-white/10
                bg-white/[0.06]
                px-2
                text-center
                shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]
                md:h-auto
                md:rounded-xl
                md:border-[#C8A44D]/30
                md:bg-white/10
                md:py-2
              "
            >

              ♡

              <p
                className="
                  text-xs
                  text-neutral-300
                "
              >

                Wishlist

              </p>

            </div>


            <div
              className="
                flex
                h-20
                flex-col
                items-center
                justify-center
                rounded-2xl
                border
                border-white/10
                bg-white/[0.06]
                px-2
                text-center
                shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]
                md:h-auto
                md:rounded-xl
                md:border-[#C8A44D]/30
                md:bg-white/10
                md:py-2
              "
            >

              🎁

              <p
                className="
                  text-xs
                  text-neutral-300
                "
              >

                Rewards

              </p>

            </div>


            <div
              className="
                flex
                h-20
                flex-col
                items-center
                justify-center
                rounded-2xl
                border
                border-white/10
                bg-white/[0.06]
                px-2
                text-center
                shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]
                md:h-auto
                md:rounded-xl
                md:border-[#C8A44D]/30
                md:bg-white/10
                md:py-2
              "
            >

              💎

              <p
                className="
                  text-xs
                  text-neutral-300
                "
              >

                Offers

              </p>

            </div>

          </div>

        </div>


        {/* =================================================
            CONTENT
        ================================================== */}

        <div
          className="
            min-h-0
            flex-1
            overflow-y-auto
            px-5
            pb-[calc(1.25rem+env(safe-area-inset-bottom))]
            pt-6
            md:flex-none
            md:max-h-[75vh]
            md:px-6
            md:pb-6
            md:pt-3
          "
        >

          <AnimatePresence
            mode="wait"
          >

            {/* =================================================
                PHONE
            ================================================== */}

            {!authSuccess &&
              step === "phone" && (

                <motion.div
                  key="phone"

                  className="
                    mx-auto
                    w-full
                    max-w-2xl
                  "

                  initial={{
                    opacity: 0,
                    x: 20,
                  }}

                  animate={{
                    opacity: 1,
                    x: 0,
                  }}
                >

                  <h3
                    className="
                      text-lg
                      font-semibold
                    "
                  >

                    Welcome to T&M Family ✨

                  </h3>


                  <p
                    className="
                      mt-2
                      text-sm
                      text-neutral-300
                    "
                  >

                    Login to access your wishlist,
                    rewards & exclusive offers

                  </p>


                  <div
                    className="
                      mt-5
                      flex
                      items-center
                      rounded-2xl
                      border
                      border-white/10
                      bg-white
                      px-4
                      md:mt-5
                    "
                  >

                    <Phone
                      size={18}
                      className="
                        text-[#C8A44D]
                      "
                    />


                    <span
                      className="
                        ml-3
                        text-black
                      "
                    >

                      +91

                    </span>


                    <input
                      type="tel"

                      inputMode="numeric"

                      maxLength={10}

                      value={
                        phone
                      }

                      onChange={(e) =>
                        setPhone(
                          e.target.value
                            .replace(
                              /\D/g,
                              ""
                            )
                            .slice(
                              0,
                              10
                            )
                        )
                      }

                      placeholder="Mobile number"

                      className="
                        ml-3
                        w-full
                        bg-transparent
                        py-4
                        text-sm
                        text-black
                        outline-none
                      "
                    />

                  </div>


                  <button
                    disabled={
                      !isPhoneValid ||
                      sendingOtp
                    }

                    onClick={async () => {

                      if (
                        !isPhoneValid ||
                        sendingOtp
                      ) {
                        return;
                      }

                      try {

                        setSendingOtp(
                          true
                        );

                        await supabase.auth.signInWithOtp({
                          phone: `+91${phone}`,
                        });


                        setOtp([
                          "",
                          "",
                          "",
                          "",
                          "",
                          "",
                        ]);


                        setTimer(
                          30
                        );


                        setStep(
                          "otp"
                        );


                        setTimeout(() => {

                          otpRefs
                            .current[0]
                            ?.focus();

                        }, 100);

                      } catch (
                        error
                      ) {

                        console.error(
                          "Send OTP error:",
                          error
                        );


                        toast.error(
                          "Unable to send OTP"
                        );

                      } finally {

                        setSendingOtp(
                          false
                        );

                      }

                    }}

                    className={`
                      mt-5
                      w-full
                      rounded-xl
                      py-3.5
                      text-sm
                      font-medium

                      ${
                        isPhoneValid
                          ? "bg-white text-black hover:bg-[#C8A44D]"
                          : "bg-neutral-500 text-neutral-300"
                      }
                    `}
                  >

                    {sendingOtp ? (
                      <span className="flex items-center justify-center gap-2">
                        <Loader2
                          size={16}
                          className="animate-spin"
                        />
                        Sending OTP...
                      </span>
                    ) : (
                      "Continue"
                    )}

                  </button>

                </motion.div>

              )}


            {/* =================================================
                OTP
            ================================================== */}

            {!authSuccess &&
              step === "otp" && (

                <motion.div
                  key="otp"

                  initial={{
                    opacity: 0,
                    x: 20,
                  }}

                  animate={{
                    opacity: 1,
                    x: 0,
                  }}
                >

                  <button
                    type="button"

                    onClick={
                      changePhone
                    }

                    disabled={
                      verifyingOtp
                    }

                    className="
                      flex
                      items-center
                      gap-2
                      text-sm
                      text-neutral-300
                      hover:text-[#C8A44D]
                    "
                  >

                    <ArrowLeft
                      size={16}
                    />

                    Change Number

                  </button>


                  <h3
                    className="
                      mt-5
                      text-lg
                      font-semibold
                    "
                  >

                    Verify your number ✨

                  </h3>


                  <p
                    className="
                      mt-2
                      text-sm
                      text-neutral-300
                    "
                  >

                    Enter the 6-digit OTP sent to

                  </p>


                  <p
                    className="
                      mt-1
                      text-sm
                      font-medium
                    "
                  >

                    +91 {phone}

                  </p>


                  <div
                    className="
                      mt-6
                      flex
                      justify-between
                      gap-2
                    "
                  >

                    {otp.map(
                      (
                        digit,
                        index
                      ) => (

                        <input
                          key={
                            index
                          }

                          ref={(el) => {

                            otpRefs.current[
                              index
                            ] = el;

                          }}

                          value={
                            digit
                          }

                          maxLength={1}

                          inputMode="numeric"

                          onChange={(e) => {

                            const value =
                              e.target.value
                                .replace(
                                  /\D/g,
                                  ""
                                )
                                .slice(
                                  0,
                                  1
                                );


                            const updated =
                              [...otp];


                            updated[
                              index
                            ] = value;


                            setOtp(
                              updated
                            );


                            if (
                              value &&
                              index < 5
                            ) {

                              otpRefs
                                .current[
                                  index + 1
                                ]
                                ?.focus();

                            }

                          }}

                          onKeyDown={(e) => {

                            if (
                              e.key ===
                                "Backspace" &&
                              !otp[index] &&
                              index > 0
                            ) {

                              otpRefs
                                .current[
                                  index - 1
                                ]
                                ?.focus();

                            }

                          }}

                          className="
                            h-12
                            w-10
                            rounded-xl
                            border
                            border-white/40
                            bg-white
                            text-center
                            text-lg
                            font-semibold
                            text-black
                            outline-none
                            focus:border-[#C8A44D]
                          "
                        />

                      )
                    )}

                  </div>


                  <div
                    className="
                      mt-5
                      text-center
                      text-sm
                      text-neutral-300
                    "
                  >

                    {timer > 0 ? (

                      `Resend OTP in 00:${
                        timer
                          .toString()
                          .padStart(
                            2,
                            "0"
                          )
                      }`

                    ) : (

                      <button
                        type="button"

                        onClick={async () => {

                          try {

                            await supabase.auth.signInWithOtp({
                              phone: `+91${phone}`,
                            });


                            setTimer(
                              30
                            );


                            toast.success(
                              "OTP sent again"
                            );

                          } catch (
                            error
                          ) {

                            console.error(
                              error
                            );


                            toast.error(
                              "Unable to resend OTP"
                            );

                          }

                        }}

                        className="
                          text-[#C8A44D]
                        "
                      >

                        Resend OTP

                      </button>

                    )}

                  </div>


                  <button
                    type="button"

                    disabled={
                      !isOtpValid ||
                      verifyingOtp
                    }

                    onClick={
                      handleVerifyOtp
                    }

                    className={`
                      mt-5
                      w-full
                      rounded-xl
                      py-3.5
                      text-sm
                      font-medium
                      transition-all

                      ${
                        isOtpValid
                          ? "bg-[#C8A44D] text-black hover:bg-white"
                          : "cursor-not-allowed bg-neutral-500 text-neutral-300"
                      }
                    `}
                  >

                    {verifyingOtp ? (
                      <span className="flex items-center justify-center gap-2">
                        <Loader2
                          size={16}
                          className="animate-spin"
                        />
                        Verifying...
                      </span>
                    ) : (
                      "Verify & Continue"
                    )}

                  </button>

                </motion.div>

              )}


            {/* =================================================
                PROFILE
            ================================================== */}

            {!authSuccess &&
              step === "profile" && (

                <motion.div
                  key="profile"

                  initial={{
                    opacity: 0,
                    x: 20,
                  }}

                  animate={{
                    opacity: 1,
                    x: 0,
                  }}
                >

                  <div
                    className="
                      flex
                      flex-col
                      items-center
                      text-center
                    "
                  >

                    <div
                      className="
                        flex
                        h-10
                        w-10
                        items-center
                        justify-center
                        rounded-full
                        border
                        border-[#C8A44D]/40
                        bg-[#C8A44D]/10
                      "
                    >

                      <Crown
                        size={22}
                        className="
                          text-[#C8A44D]
                        "
                      />

                    </div>


                    <h3
                      className="
                        mt-3
                        text-lg
                        font-semibold
                      "
                    >

                      Welcome to T&M Family ✨

                    </h3>


                    <p
                      className="
                        mt-1
                        text-xs
                        text-neutral-300
                      "
                    >

                      Complete your profile to continue

                    </p>

                  </div>


                  <div
                    className="
                      mt-4
                      space-y-3
                    "
                  >

                    <input
                      value={
                        fullName
                      }

                      onChange={(e) =>
                        setFullName(
                          e.target.value
                        )
                      }

                      placeholder="Full Name"

                      className="
                        w-full
                        rounded-xl
                        border
                        border-white/20
                        bg-white
                        px-4
                        py-3
                        text-sm
                        text-black
                        outline-none
                        focus:border-[#C8A44D]
                      "
                    />


                    <input
                      value={
                        email
                      }

                      onChange={(e) =>
                        setEmail(
                          e.target.value
                        )
                      }

                      placeholder="Email"

                      type="email"

                      className="
                        w-full
                        rounded-xl
                        border
                        border-white/20
                        bg-white
                        px-4
                        py-3
                        text-sm
                        text-black
                        outline-none
                        focus:border-[#C8A44D]
                      "
                    />


                    <input
                      value={
                        referralCode
                      }

                      onChange={(e) =>
                        setReferralCode(
                          e.target.value.toUpperCase()
                        )
                      }

                      placeholder="Referral Code (optional)"

                      className="
                        w-full
                        rounded-xl
                        border
                        border-white/20
                        bg-white
                        px-4
                        py-3.5
                        text-sm
                        text-black
                        outline-none
                        focus:border-[#C8A44D]
                      "
                    />

                  </div>


                  <button
                    type="button"

                    disabled={
                      !isProfileValid ||
                      creatingAccount
                    }

                    onClick={
                      handleCreateAccount
                    }

                    className={`
                      mt-5
                      w-full
                      rounded-xl
                      py-3.5
                      text-sm
                      font-medium
                      transition-all

                      ${
                        isProfileValid
                          ? "bg-[#C8A44D] text-black hover:bg-white"
                          : "cursor-not-allowed bg-neutral-500 text-neutral-300"
                      }
                    `}
                  >

                    {creatingAccount ? (
                      <span className="flex items-center justify-center gap-2">
                        <Loader2
                          size={16}
                          className="animate-spin"
                        />
                        Creating Account...
                      </span>
                    ) : (
                      "Create Account"
                    )}

                  </button>

                </motion.div>

              )}


            {/* =================================================
                SUCCESS
            ================================================== */}

            {authSuccess && (

              <motion.div
                key="success"

                initial={{
                  opacity: 0,
                  scale: 0.95,
                }}

                animate={{
                  opacity: 1,
                  scale: 1,
                }}

                className="
                  flex
                  flex-col
                  items-center
                  py-8
                  text-center
                "
              >

                <div
                  className="
                    flex
                    h-16
                    w-16
                    items-center
                    justify-center
                    rounded-full
                    border
                    border-[#C8A44D]/40
                    bg-[#C8A44D]/10
                  "
                >

                  <span
                    className="
                      text-3xl
                      text-[#C8A44D]
                    "
                  >

                    ✓

                  </span>

                </div>


                <h3
                  className="
                    mt-5
                    text-xl
                    font-semibold
                  "
                >

                  {
                    successMessage
                  }

                </h3>


                <p
                  className="
                    mt-2
                    text-sm
                    text-neutral-300
                  "
                >

                  Your T&M account is ready.

                </p>


                <button
                  type="button"

                  onClick={
                    closeDialog
                  }

                  className="
                    mt-6
                    w-full
                    rounded-xl
                    bg-[#C8A44D]
                    py-3.5
                    text-sm
                    font-medium
                    text-black
                    transition
                    hover:bg-white
                  "
                >

                  Continue Shopping

                </button>

              </motion.div>

            )}

          </AnimatePresence>

        </div>

      </DialogContent>

    </Dialog>

  );

}