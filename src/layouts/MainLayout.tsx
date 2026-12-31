
import {
  Outlet,
  useLocation,
} from "react-router-dom";

import Header
  from "@/features/header/components/Header";

import Footer
  from "@/shared/components/footer/Footer";

import ScrollToTopButton
  from "@/shared/components/ScrollToTopButton";

import CartDrawer
  from "@/features/cart/components/CartDrawer";

import MobileBottomNav
  from "@/features/header/components/MobileBottomNav";

import PageTransition
  from "@/shared/components/animations/PageTransition";

import GuestSignupPrompt
  from "@/features/Auth/components/GuestSignupPrompt";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  useAuth,
} from "@/features/Auth/context/AuthContext";

import ProfileCompletionModal, {
  shouldShowProfileCompletionPrompt,
  type BirthdayCouponForModal,
} from "@/features/profile/components/ProfileCompletionModal";

import {
  getOrCreateBirthdayCoupon,
} from "@/features/coupons/services/birthdayCoupon.service";

import {
  notificationService,
} from "@/features/notifications/services/notification.service";

import {
  analyticsService,
} from "@/features/analytics/services/analytics.service";


const BIRTHDAY_PROMPT_KEY =
  "tnm_birthday_coupon_prompt_date";

const DAILY_PROMPT_KEY =
  "tnm_profile_completion_prompt_date";


function getTodayKey() {
  const now = new Date();

  const year = now.getFullYear();

  const month = String(
    now.getMonth() + 1
  ).padStart(2, "0");

  const day = String(
    now.getDate()
  ).padStart(2, "0");

  return `${year}-${month}-${day}`;
}


export default function MainLayout() {

  const {
    customer,
    loading: authLoading,
  } = useAuth();


  /*
   * =========================================================
   * ROUTER LOCATION
   * =========================================================
   */

  const location = useLocation();


  const [
    profilePromptOpen,
    setProfilePromptOpen,
  ] = useState(false);


  // Keep the automatic profile/birthday prompts behind the OTP
  // success dialog. AuthDialog broadcasts when that dialog opens/closes.
  const [
    authSuccessDialogOpen,
    setAuthSuccessDialogOpen,
  ] = useState(false);


  useEffect(() => {
    function handleAuthSuccessDialogOpen() {
      setAuthSuccessDialogOpen(true);
    }

    function handleAuthSuccessDialogClose() {
      setAuthSuccessDialogOpen(false);
    }

    window.addEventListener(
      "tnm:auth-success-dialog-open",
      handleAuthSuccessDialogOpen
    );

    window.addEventListener(
      "tnm:auth-success-dialog-close",
      handleAuthSuccessDialogClose
    );

    return () => {
      window.removeEventListener(
        "tnm:auth-success-dialog-open",
        handleAuthSuccessDialogOpen
      );

      window.removeEventListener(
        "tnm:auth-success-dialog-close",
        handleAuthSuccessDialogClose
      );
    };
  }, []);


  const [
    birthdayCoupon,
    setBirthdayCoupon,
  ] =
    useState<BirthdayCouponForModal | null>(
      null
    );


  /*
   * =========================================================
   * WEBSITE ANALYTICS
   * =========================================================
   */

  useEffect(() => {

    const pagePath =
      `${location.pathname}${location.search}`;


    /*
     * Historical page-view event.
     */

    void analyticsService.trackPageView(
      pagePath
    );


    /*
     * Mark visitor active immediately on navigation.
     */

    void analyticsService.trackBrowsing(
      pagePath
    );


    /*
     * Keep visitor alive every 30 seconds.
     */

    const heartbeat =
      window.setInterval(() => {

        void analyticsService.refreshPresence(
          pagePath
        );

      }, 30_000);


    return () => {

      window.clearInterval(
        heartbeat
      );

    };

  }, [
    location.pathname,
    location.search,
  ]);


  /*
   * =========================================================
   * BIRTHDAY COUPON GENERATION GUARD
   * =========================================================
   */

  const birthdayCouponAttemptedForCustomer =
    useRef<string | null>(null);


  /*
   * =========================================================
   * PROFILE COMPLETION REMINDER
   * =========================================================
   */

  useEffect(() => {

    if (
      authLoading ||
      !customer
    ) {

      setProfilePromptOpen(false);
      setBirthdayCoupon(null);

      return;

    }

    // The OTP success dialog must be dismissed before profile completion.
    if (authSuccessDialogOpen) {
      return;
    }


    /*
     * Wait 2.5 seconds after customer becomes available.
     */

    const timer =
      window.setTimeout(() => {

        const alreadyPromptedToday =
          localStorage.getItem(
            DAILY_PROMPT_KEY
          ) === getTodayKey();

        if (
          !alreadyPromptedToday &&
          shouldShowProfileCompletionPrompt(
            customer
          )
        ) {

          setProfilePromptOpen(true);

        }

      }, 2500);


    return () => {

      window.clearTimeout(
        timer
      );

    };

  }, [
    customer,
    authLoading,
    authSuccessDialogOpen,
  ]);


  /*
   * =========================================================
   * BIRTHDAY COUPON GENERATION
   * =========================================================
   */

  useEffect(() => {

    if (
      authLoading ||
      !customer
    ) {

      setBirthdayCoupon(null);

      return;

    }

    if (authSuccessDialogOpen) {
      return;
    }


    const currentCustomer =
      customer;


    /*
     * Check birthday month.
     */

    const dateOfBirth =
      currentCustomer.date_of_birth ?? "";

    const dobMonth =
      /^\d{4}-(\d{2})-\d{2}$/.exec(dateOfBirth)?.[1];

    const currentMonth =
      String(
        new Date().getMonth() + 1
      ).padStart(2, "0");

    const isBirthdayMonth =
      !!dobMonth &&
      dobMonth === currentMonth;


    /*
     * Do not call RPC if birthday is not this month.
     */

    if (!isBirthdayMonth) {
      return;
    }


    // Birthday rewards are a separate flow and must never compete
    // with the profile-completion reminder. Complete the profile first.
    const profileComplete =
      !!currentCustomer.email?.trim() &&
      !!currentCustomer.date_of_birth;

    if (!profileComplete) {
      return;
    }


    if (
      birthdayCouponAttemptedForCustomer.current ===
      currentCustomer.id
    ) {

      return;

    }


    birthdayCouponAttemptedForCustomer.current =
      currentCustomer.id;


    let cancelled = false;


    async function generateBirthdayCoupon() {

      try {

        const coupon =
          await getOrCreateBirthdayCoupon(
            currentCustomer.id
          );


        if (
          cancelled ||
          !coupon
        ) {

          return;

        }


        /*
         * =====================================================
         * DAILY BIRTHDAY EMAIL
         * =====================================================
         */

        if (
          currentCustomer.email?.trim()
        ) {

          void notificationService
            .sendBirthdayCouponEmailOnceDaily({
              customerId:
                currentCustomer.id,

              coupon,

              email:
                currentCustomer.email.trim(),

              customerName:
                [
                  currentCustomer.first_name,
                  currentCustomer.last_name,
                ]
                  .filter(Boolean)
                  .join(" ")
                  .trim() || null,
            })
            .catch((error) => {

              console.error(
                "Birthday coupon email trigger failed:",
                error
              );

            });

        }


        /*
         * Show birthday reward at most once per local day.
         */

        if (
          localStorage.getItem(
            BIRTHDAY_PROMPT_KEY
          ) === getTodayKey()
        ) {

          return;

        }


        setBirthdayCoupon(
          coupon as BirthdayCouponForModal
        );


        setProfilePromptOpen(
          true
        );


        localStorage.setItem(
          BIRTHDAY_PROMPT_KEY,
          getTodayKey()
        );

      } catch (error) {

        console.error(
          "Birthday coupon generation failed:",
          error
        );

      }

    }


    void generateBirthdayCoupon();


    return () => {

      cancelled = true;

    };

  }, [
    customer,
    authLoading,
    authSuccessDialogOpen,
  ]);


  /*
   * =========================================================
   * RESET BIRTHDAY ATTEMPT WHEN CUSTOMER LOGS OUT
   * =========================================================
   */

  useEffect(() => {

    if (
      !customer
    ) {

      birthdayCouponAttemptedForCustomer.current =
        null;

    }

  }, [
    customer,
  ]);


  /*
   * =========================================================
   * RENDER
   * =========================================================
   */

  return (

    <>

      <style>{`
        @keyframes tnmGuestPromptUp {
          from {
            opacity: 0;
            transform: translateY(28px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>


      {/* =====================================================
          PROFILE COMPLETION REMINDER
      ====================================================== */}

      <ProfileCompletionModal
        open={
          profilePromptOpen
        }

        birthdayCoupon={
          birthdayCoupon
        }

        onClose={() => {

          setProfilePromptOpen(
            false
          );

          setBirthdayCoupon(
            null
          );

        }}
      />


      {/* =====================================================
          GUEST SIGN-UP / LOGIN PROMPT
      ====================================================== */}

      <GuestSignupPrompt />


      {/* =====================================================
          CART DRAWER
      ====================================================== */}

      <CartDrawer />


      {/* =====================================================
          HEADER
      ====================================================== */}

      <Header />


      {/* =====================================================
          MAIN CONTENT
      ====================================================== */}

      <div
        className="
          pb-20
          lg:pb-0
        "
      >

        <PageTransition>

          <Outlet />

        </PageTransition>


        <Footer />

      </div>


      {/* =====================================================
          SCROLL TO TOP
      ====================================================== */}

      <ScrollToTopButton />


      {/* =====================================================
          MOBILE BOTTOM NAVIGATION
      ====================================================== */}

      <MobileBottomNav />

    </>

  );

}
