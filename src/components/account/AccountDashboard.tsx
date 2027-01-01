import ProfileCard from "./ProfileCard";
import RecentOrders from "./RecentOrders";
import RecentNotifications from "./RecentNotifications";

import EditProfileDialog from "@/components/account/EditProfileDialog";
import SavedAddressesDialog from "./SavedAddressesDialog";
import ContactSupportDialog from "./ContactSupportDialog";
import LogoutConfirmDialog from "./LogoutConfirmDialog";

import {
  useAuth,
} from "@/features/Auth/context/AuthContext";

import {
  useEffect,
  useState,
} from "react";

import {
  Link,
} from "react-router-dom";

import {
  ArrowLeft,
  Bell,
  ChevronRight,
  Gift,
  Headphones,
  Heart,
  LogOut,
  MapPin,
  Package,
  UserRound,
  Wallet,
  Gamepad2,
  Sun,
  Moon,
  Users,
} from "lucide-react";

import {
  supabase,
} from "@/shared/lib/supabase";





export default function AccountDashboard() {


  const {
    customer,
    logout,
  } = useAuth();

  /*
   * =========================================================
   * ACCOUNT THEME
   * =========================================================
   *
   * Keep a single source of truth for the account theme.
   * RecentOrders and the rest of the dashboard must use
   * the same theme state.
   */

  const [
    isDarkTheme,
    setIsDarkTheme,
  ] = useState<boolean>(() => {
    try {
      const savedTheme =
        localStorage.getItem("tnm-account-theme");

      if (savedTheme === "light") {
        return false;
      }

      if (savedTheme === "dark") {
        return true;
      }

      return true;
    } catch {
      return true;
    }
  });


  /*
   * Single theme value shared with child components.
   */
  const theme: "light" | "dark" =
    isDarkTheme
      ? "dark"
      : "light";


  useEffect(() => {
    try {
      localStorage.setItem(
        "tnm-account-theme",
        isDarkTheme ? "dark" : "light"
      );
    } catch {
      // Ignore localStorage failures.
    }
  }, [isDarkTheme]);


  const accountTheme = isDarkTheme
    ? {
        page: "#000000",
        surface: "#0D0D0D",
        surfaceHover: "#111111",
        border: "#262626",
        text: "#FFFFFF",
        secondary: "#A3A3A3",
        muted: "#737373",
        highlight: "#15120D",
        reviewHighlight: "#17130B",
      }
    : {
        page: "#F7F5F0",
        surface: "#FFFFFF",
        surfaceHover: "#FAF8F3",
        border: "#E5E0D5",
        text: "#171717",
        secondary: "#525252",
        muted: "#737373",
        highlight: "#FFFCF4",
        reviewHighlight: "#FFF9E9",
      };


  const toggleAccountTheme = () => {
    setIsDarkTheme((current) => !current);
  };


  const [
    showAddresses,
    setShowAddresses,
  ] = useState(false);


  const [
    showEditProfile,
    setShowEditProfile,
  ] = useState(false);


  const [
    showSupport,
    setShowSupport,
  ] = useState(false);


  const [
    showLogout,
    setShowLogout,
  ] = useState(false);


  const [
    loggingOut,
    setLoggingOut,
  ] = useState(false);


  // =========================================================
  // T&M WALLET
  // =========================================================

  const [
    walletBalance,
    setWalletBalance,
  ] = useState<number | null>(null);


  const [
    walletLoading,
    setWalletLoading,
  ] = useState(true);

  // =========================================================
  // REVIEW & EARN REWARD SETTINGS
  // =========================================================

  const [
    reviewRewardSettings,
    setReviewRewardSettings,
  ] = useState<{
    enabled: boolean;
    text_reward_paise: number;
    image_reward_paise: number;
    video_reward_paise: number;
  } | null>(null);

  const [
    reviewRewardLoading,
    setReviewRewardLoading,
  ] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function loadReviewRewardSettings() {
      try {
        const { data, error } = await supabase.rpc(
          "customer_get_review_wallet_reward_settings"
        );

        if (error) {
          throw error;
        }

        if (!mounted) return;

        setReviewRewardSettings(
          data
            ? {
                enabled: Boolean(data.enabled),
                text_reward_paise: Number(data.text_reward_paise || 0),
                image_reward_paise: Number(data.image_reward_paise || 0),
                video_reward_paise: Number(data.video_reward_paise || 0),
              }
            : null
        );
      } catch (error) {
        console.error("Failed to load review reward settings:", error);
        if (mounted) {
          setReviewRewardSettings(null);
        }
      } finally {
        if (mounted) {
          setReviewRewardLoading(false);
        }
      }
    }

    loadReviewRewardSettings();

    return () => {
      mounted = false;
    };
  }, []);

  const maximumReviewRewardPaise =
    reviewRewardSettings
      ? Math.max(
          reviewRewardSettings.text_reward_paise,
          reviewRewardSettings.image_reward_paise,
          reviewRewardSettings.video_reward_paise
        )
      : 0;

  const reviewRewardHint = reviewRewardLoading
    ? "Loading review rewards..."
    : !reviewRewardSettings?.enabled
      ? "Review rewards currently unavailable"
      : maximumReviewRewardPaise > 0
        ? `Earn up to ${new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            minimumFractionDigits: 0,
            maximumFractionDigits: 2,
          }).format(maximumReviewRewardPaise / 100)} per review`
        : "Earn wallet rewards on approved reviews";


  useEffect(() => {

    let mounted = true;


    async function loadWallet() {

      if (!customer?.id) {

        if (mounted) {

          setWalletBalance(null);
          setWalletLoading(false);

        }

        return;

      }


      try {

        setWalletLoading(true);


        /*
         * This securely finds the logged-in customer's
         * wallet and creates it if it doesn't exist.
         */
        const {
          data,
          error,
        } = await supabase.rpc(
          "get_or_create_my_wallet"
        );


        if (error) {

          console.error(
            "T&M Wallet error:",
            error
          );

          return;

        }


        if (!mounted) return;


        const wallet =
          Array.isArray(data)
            ? data[0]
            : data;


        if (wallet) {

          setWalletBalance(
            Number(
              wallet.balance_paise || 0
            )
          );

        }

      }

      catch (error) {

        console.error(
          "Failed to load T&M Wallet:",
          error
        );

      }

      finally {

        if (mounted) {

          setWalletLoading(false);

        }

      }

    }


    loadWallet();


    return () => {

      mounted = false;

    };

  }, [customer?.id]);





  async function handleLogout() {

    try {

      setLoggingOut(true);

      await logout();

      setShowLogout(false);

    }

    finally {

      setLoggingOut(false);

    }

  }





  function formatWalletBalance(
    balancePaise: number | null
  ) {

    if (
      balancePaise === null
    ) {

      return "—";

    }


    return new Intl.NumberFormat(
      "en-IN",
      {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2,
      }
    ).format(
      balancePaise / 100
    );

  }





  return (

    <div
      className="
        min-h-screen
        bg-[var(--account-bg)]
        px-4
        pb-8
        pt-5
        text-[var(--account-text)]
        transition-colors
        duration-300
        sm:px-6
        lg:px-8
      "
      style={{
        "--account-bg": accountTheme.page,
        "--account-surface": accountTheme.surface,
        "--account-surface-hover": accountTheme.surfaceHover,
        "--account-border": accountTheme.border,
        "--account-text": accountTheme.text,
        "--account-secondary": accountTheme.secondary,
        "--account-muted": accountTheme.muted,
        "--account-highlight": accountTheme.highlight,
        "--account-review-highlight": accountTheme.reviewHighlight,
      } as React.CSSProperties}
    >


      <div
        className="
          mx-auto
          max-w-5xl
          space-y-6
        "
      >



        {/* =================================================
            BACK TO HOME
        ================================================== */}

        <div
          className="
            flex
            items-center
            justify-between
            gap-4
          "
        >

          <Link
            to="/"
            className="
              inline-flex
              items-center
              gap-2
              text-sm
              text-[var(--account-secondary)]
              transition-colors
              hover:text-[#C8A44D]
            "
          >
            <ArrowLeft
              size={17}
              strokeWidth={1.8}
            />

            <span>
              Back to T&M Jewels
            </span>
          </Link>


          {/* =================================================
              LIGHT / DARK THEME TOGGLE
          ================================================== */}

          <button
            type="button"
            onClick={toggleAccountTheme}
            aria-label={
              isDarkTheme
                ? "Switch to light theme"
                : "Switch to dark theme"
            }
            title={
              isDarkTheme
                ? "Switch to light theme"
                : "Switch to dark theme"
            }
            className="
              inline-flex
              h-10
              items-center
              gap-2
              rounded-full
              border
              border-[var(--account-border)]
              bg-[var(--account-surface)]
              px-3
              text-xs
              font-medium
              text-[var(--account-secondary)]
              shadow-sm
              transition-all
              duration-200
              hover:border-[#C8A44D]/60
              hover:text-[#C8A44D]
              active:scale-95
            "
          >
            {isDarkTheme ? (
              <Sun size={16} />
            ) : (
              <Moon size={16} />
            )}

            <span className="hidden sm:inline">
              {isDarkTheme ? "Light" : "Dark"}
            </span>
          </button>

        </div>





        {/* =================================================
            ACCOUNT HEADER
        ================================================== */}

        <div
          className="
            space-y-1
          "
        >

          <h1
            className="
              text-2xl
              font-semibold
              tracking-tight
              text-[#C8A44D]
              sm:text-3xl
            "
          >
            My Account
          </h1>


          <p
            className="
              text-sm
              text-[var(--account-secondary)]
            "
          >
            Welcome back, {customer?.first_name}
          </p>

        </div>





        {/* =================================================
            PROFILE
        ================================================== */}

        <ProfileCard
          onEditProfile={() =>
            setShowEditProfile(true)
          }
          theme={theme}
        />

        {/* =================================================
            PROFILE COMPLETION BONUS
        ================================================== */}

        {customer?.customer_type === "member" &&
          (!customer?.email?.trim() || !customer?.date_of_birth) && (
            <section
              className="
                relative overflow-hidden rounded-2xl border
                border-[#C8A44D]/50 bg-[var(--account-highlight)]
                p-4 shadow-[0_0_20px_rgba(200,164,77,0.08)]
                sm:p-5
              "
            >
              <div
                className="
                  pointer-events-none absolute -right-8 -top-8
                  h-28 w-28 rounded-full bg-[#C8A44D]/10 blur-2xl
                "
              />

              <div className="relative flex items-center gap-3">
                <div
                  className="
                    flex h-11 w-11 shrink-0 items-center justify-center
                    rounded-xl bg-[#C8A44D]/15 text-[#C8A44D]
                  "
                >
                  <Gift size={21} />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[var(--account-text)]">
                    Complete Your Profile &amp; Earn ₹5
                  </p>

                  <p className="mt-1 text-xs leading-5 text-[var(--account-secondary)]">
                    {!customer?.email?.trim()
                      ? !customer?.date_of_birth
                        ? "Add your email address and date of birth to unlock ₹5 in your T&M Wallet."
                        : "Add your email address to complete your profile and unlock ₹5 in your T&M Wallet."
                      : "Your email is saved! Add your date of birth to unlock ₹5 in your T&M Wallet."}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowEditProfile(true)}
                className="
                  relative mt-4 w-full rounded-xl bg-[#C8A44D]
                  px-4 py-3 text-sm font-semibold text-black
                  transition hover:bg-[#b8943f] active:scale-[0.99]
                  sm:w-auto
                "
              >
                {!customer?.email?.trim()
                  ? "Complete Profile & Earn ₹5"
                  : "Add Date of Birth & Earn ₹5"}
              </button>
            </section>
          )}


        {/* =================================================
            YOUR T&M
        ================================================= */}

        <section
          className="
            space-y-3
          "
        >

          <div
            className="
              flex
              items-end
              justify-between
              gap-3
            "
          >

            <div>

              <p
                className="
                  text-[11px]
                  font-medium
                  uppercase
                  tracking-[0.18em]
                  text-[#C8A44D]
                "
              >
                Your T&M
              </p>

              <h2
                className="
                  mt-1
                  text-lg
                  font-semibold
                  text-[var(--account-text)]
                "
              >
                Quick access
              </h2>

            </div>

            <span
              className="
                text-[11px]
                text-[var(--account-muted)]
              "
            >
              Everything in one place
            </span>

          </div>




          <div
            className="
              grid
              grid-cols-2
              gap-3
              lg:grid-cols-4
            "
          >


            {/* =================================================
                ORDERS
            ================================================== */}

            <Link
              to="/account/orders"
              className="
                group
                rounded-2xl
                border
                border-[var(--account-border)]
                bg-[var(--account-surface)]
                p-4
                transition-all
                duration-200
                hover:border-[#C8A44D]/50
                hover:bg-[var(--account-surface-hover)]
                active:scale-[0.98]
              "
            >

              <div
                className="
                  flex
                  items-start
                  justify-between
                  gap-2
                "
              >

                <div
                  className="
                    flex
                    h-10
                    w-10
                    items-center
                    justify-center
                    rounded-xl
                    bg-[#C8A44D]/10
                    text-[#C8A44D]
                  "
                >

                  <Package
                    size={19}
                  />

                </div>


                <ChevronRight
                  size={17}
                  className="
                    text-[var(--account-muted)]
                    transition-colors
                    group-hover:text-[#C8A44D]
                  "
                />

              </div>


              <p
                className="
                  mt-4
                  text-sm
                  font-semibold
                  text-[var(--account-text)]
                "
              >
                My Orders
              </p>


              <p
                className="
                  mt-1
                  text-[11px]
                  leading-4
                  text-[var(--account-muted)]
                "
              >
                Track and manage orders
              </p>

            </Link>




            {/* =================================================
                REVIEW & EARN — HIGHLIGHTED
            ================================================== */}

            <Link
              to="/account/review-earn"
              className="
                group
                relative
                overflow-hidden
                rounded-2xl
                border
                border-[#C8A44D]/70
                bg-[var(--account-review-highlight)]
                p-4
                shadow-[0_0_20px_rgba(200,164,77,0.12)]
                transition-all
                duration-300
                hover:border-[#C8A44D]
                hover:shadow-[0_0_28px_rgba(200,164,77,0.22)]
                active:scale-[0.98]
              "
            >

              {/* Highlight glow */}

              <div
                className="
                  pointer-events-none
                  absolute
                  -right-8
                  -top-8
                  h-24
                  w-24
                  rounded-full
                  bg-[#C8A44D]/20
                  blur-2xl
                  transition-all
                  duration-300
                  group-hover:bg-[#C8A44D]/30
                "
              />


              {/* Earn rewards badge */}

              <div
                className="
                  absolute
                  right-3
                  top-3
                  rounded-full
                  border
                  border-[#C8A44D]/40
                  bg-[#C8A44D]/10
                  px-2
                  py-1
                  text-[9px]
                  font-semibold
                  uppercase
                  tracking-wider
                  text-[#C8A44D]
                "
              >
                Earn Rewards
              </div>


              <div
                className="
                  relative
                  flex
                  items-start
                  justify-between
                  gap-2
                "
              >

                <div
                  className="
                    flex
                    h-10
                    w-10
                    items-center
                    justify-center
                    rounded-xl
                    bg-[#C8A44D]/15
                    text-[#C8A44D]
                    ring-1
                    ring-[#C8A44D]/20
                  "
                >

                  <Gift
                    size={19}
                  />

                </div>


                <ChevronRight
                  size={17}
                  className="
                    mt-1
                    text-[#C8A44D]/70
                    transition-all
                    duration-200
                    group-hover:translate-x-0.5
                    group-hover:text-[#C8A44D]
                  "
                />

              </div>


              <p
                className="
                  relative
                  mt-4
                  text-sm
                  font-semibold
                  text-[var(--account-text)]
                "
              >
                Review & Earn
              </p>


              <p
                className="
                  relative
                  mt-1
                  text-[11px]
                  leading-4
                  text-[var(--account-secondary)]
                "
              >
                Review your purchases & earn wallet rewards
              </p>


              {/* Reward hint */}

              <p
                className="
                  relative
                  mt-2
                  text-[10px]
                  font-medium
                  text-[#C8A44D]
                "
              >
                {reviewRewardHint}
              </p>

            </Link>


{/* =================================================
    REFER & EARN
================================================== */}

<Link
  to="/account/referrals"
  className="
    group
    relative
    overflow-hidden
    rounded-2xl
    border
    border-[#C8A44D]/40
    bg-[var(--account-surface)]
    p-4
    transition-all
    duration-300
    hover:border-[#C8A44D]/70
    hover:bg-[var(--account-surface-hover)]
    active:scale-[0.98]
  "
>
  <div
    className="
      pointer-events-none
      absolute
      -right-8
      -top-8
      h-24
      w-24
      rounded-full
      bg-[#C8A44D]/10
      blur-2xl
    "
  />

  <div
    className="
      relative
      flex
      items-start
      justify-between
      gap-2
    "
  >
    <div
      className="
        flex
        h-10
        w-10
        items-center
        justify-center
        rounded-xl
        bg-[#C8A44D]/10
        text-[#C8A44D]
      "
    >
      <Users size={19} />
    </div>

    <ChevronRight
      size={17}
      className="
        text-[var(--account-muted)]
        transition-colors
        group-hover:text-[#C8A44D]
      "
    />
  </div>

  <p
    className="
      relative
      mt-4
      text-sm
      font-semibold
      text-[var(--account-text)]
    "
  >
    Refer & Earn
  </p>

  <p
    className="
      relative
      mt-1
      text-[11px]
      leading-4
      text-[var(--account-muted)]
    "
  >
    Invite friends and earn rewards together
  </p>

  <p
    className="
      relative
      mt-2
      text-[10px]
      font-medium
      text-[#C8A44D]
    "
  >
    Share the love ✨
  </p>
</Link>

            {/* =================================================
                WISHLIST
            ================================================== */}

            <Link
              to="/wishlist"
              className="
                group
                rounded-2xl
                border
                border-[var(--account-border)]
                bg-[var(--account-surface)]
                p-4
                transition-all
                duration-200
                hover:border-[#C8A44D]/50
                hover:bg-[var(--account-surface-hover)]
                active:scale-[0.98]
              "
            >

              <div
                className="
                  flex
                  items-start
                  justify-between
                  gap-2
                "
              >

                <div
                  className="
                    flex
                    h-10
                    w-10
                    items-center
                    justify-center
                    rounded-xl
                    bg-[#C8A44D]/10
                    text-[#C8A44D]
                  "
                >

                  <Heart
                    size={19}
                  />

                </div>


                <ChevronRight
                  size={17}
                  className="
                    text-[var(--account-muted)]
                    transition-colors
                    group-hover:text-[#C8A44D]
                  "
                />

              </div>


              <p
                className="
                  mt-4
                  text-sm
                  font-semibold
                  text-[var(--account-text)]
                "
              >
                Wishlist
              </p>


              <p
                className="
                  mt-1
                  text-[11px]
                  leading-4
                  text-[var(--account-muted)]
                "
              >
                Your saved favourites
              </p>

            </Link>




            {/* =================================================
                ADDRESSES
            ================================================== */}

            <button
              type="button"
              onClick={() =>
                setShowAddresses(true)
              }
              className="
                group
                rounded-2xl
                border
                border-[var(--account-border)]
                bg-[var(--account-surface)]
                p-4
                text-left
                transition-all
                duration-200
                hover:border-[#C8A44D]/50
                hover:bg-[var(--account-surface-hover)]
                active:scale-[0.98]
              "
            >

              <div
                className="
                  flex
                  items-start
                  justify-between
                  gap-2
                "
              >

                <div
                  className="
                    flex
                    h-10
                    w-10
                    items-center
                    justify-center
                    rounded-xl
                    bg-[#C8A44D]/10
                    text-[#C8A44D]
                  "
                >

                  <MapPin
                    size={19}
                  />

                </div>


                <ChevronRight
                  size={17}
                  className="
                    text-[var(--account-muted)]
                    transition-colors
                    group-hover:text-[#C8A44D]
                  "
                />

              </div>


              <p
                className="
                  mt-4
                  text-sm
                  font-semibold
                  text-[var(--account-text)]
                "
              >
                Addresses
              </p>


              <p
                className="
                  mt-1
                  text-[11px]
                  leading-4
                  text-[var(--account-muted)]
                "
              >
                Manage delivery addresses
              </p>

            </button>




            {/* =================================================
                PLAY & EARN
            ================================================== */}

            <Link
              to="/play-and-earn"
              className="
                group
                relative
                overflow-hidden
                rounded-2xl
                border
                border-purple-300/40
                bg-gradient-to-br
                from-purple-50
                to-pink-50
                p-4
                transition-all
                duration-300
                hover:border-purple-400/70
                hover:shadow-[0_0_24px_rgba(139,92,246,0.14)]
                active:scale-[0.98]
                dark:from-purple-950/20
                dark:to-pink-950/10
              "
            >

              <div
                className="
                  pointer-events-none
                  absolute
                  -right-8
                  -top-8
                  h-20
                  w-20
                  rounded-full
                  bg-purple-400/10
                  blur-2xl
                  transition-opacity
                  duration-300
                  group-hover:bg-purple-400/20
                "
              />

              <div
                className="
                  relative
                  flex
                  items-start
                  justify-between
                  gap-2
                "
              >

                <div
                  className="
                    flex
                    h-10
                    w-10
                    items-center
                    justify-center
                    rounded-xl
                    bg-purple-100
                    text-purple-700
                    ring-1
                    ring-purple-200
                    dark:bg-purple-500/10
                    dark:text-purple-300
                    dark:ring-purple-400/20
                  "
                >
                  <Gamepad2 size={19} />
                </div>

                <span
                  className="
                    rounded-full
                    border
                    border-purple-200
                    bg-white/70
                    px-2
                    py-1
                    text-[9px]
                    font-semibold
                    uppercase
                    tracking-wider
                    text-purple-700
                    dark:border-purple-400/20
                    dark:bg-purple-500/10
                    dark:text-purple-300
                  "
                >
                  Member
                </span>

              </div>

              <p
                className="
                  relative
                  mt-4
                  text-sm
                  font-semibold
                  text-[var(--account-text)]
                "
              >
                Play & Earn
              </p>

              <p
                className="
                  relative
                  mt-1
                  text-[11px]
                  leading-4
                  text-[var(--account-secondary)]
                "
              >
                Play games & earn wallet rewards
              </p>

              <p
                className="
                  relative
                  mt-2
                  text-[10px]
                  font-medium
                  text-purple-600
                  dark:text-purple-300
                "
              >
                Play now →
              </p>

            </Link>


            {/* =================================================
                T&M WALLET
            ================================================== */}

            <Link
              to="/account/wallet"
              className="
                group
                relative
                overflow-hidden
                rounded-2xl
                border
                border-[#C8A44D]/30
                bg-[var(--account-highlight)]
                p-4
                transition-all
                duration-300
                hover:border-[#C8A44D]/70
                hover:bg-[#15120D]
                active:scale-[0.98]
              "
            >

              {/* Subtle gold glow */}

              <div
                className="
                  pointer-events-none
                  absolute
                  -right-8
                  -top-8
                  h-20
                  w-20
                  rounded-full
                  bg-[#C8A44D]/10
                  blur-2xl
                  transition-opacity
                  duration-300
                  group-hover:bg-[#C8A44D]/15
                "
              />


              <div
                className="
                  relative
                  flex
                  items-start
                  justify-between
                  gap-2
                "
              >

                <div
                  className="
                    flex
                    h-10
                    w-10
                    items-center
                    justify-center
                    rounded-xl
                    bg-[#C8A44D]/10
                    text-[#C8A44D]
                  "
                >

                  <Wallet
                    size={19}
                  />

                </div>


                <ChevronRight
                  size={17}
                  className="
                    text-[var(--account-muted)]
                    transition-colors
                    group-hover:text-[#C8A44D]
                  "
                />

              </div>


              <p
                className="
                  relative
                  mt-4
                  text-sm
                  font-semibold
                  text-[var(--account-text)]
                "
              >
                T&M Wallet
              </p>


              <p
                className="
                  relative
                  mt-1
                  text-[11px]
                  leading-4
                  text-[var(--account-muted)]
                "
              >
                {walletLoading
                  ? "Loading balance..."
                  : `${formatWalletBalance(walletBalance)} available`
                }
              </p>

            </Link>

          </div>

        </section>





        {/* =================================================
            RECENT ORDERS
        ================================================== */}

        <section
          className="
            overflow-hidden
            rounded-2xl
            border
            border-[var(--account-border)]
            bg-[var(--account-surface)]
          "
        >

          <div
            className="
              border-b
              border-[var(--account-border)]
              px-4
              py-4
              sm:px-5
            "
          >

            <div
              className="
                flex
                items-center
                justify-between
                gap-3
              "
            >

              <div>

                <p
                  className="
                    text-[11px]
                    font-medium
                    uppercase
                    tracking-[0.18em]
                    text-[#C8A44D]
                  "
                >
                  Your purchases
                </p>

                <h2
                  className="
                    mt-1
                    text-lg
                    font-semibold
                    text-[var(--account-text)]
                  "
                >
                  Recent Orders
                </h2>

              </div>


              <Link
                to="/account/orders"
                className="
                  inline-flex
                  items-center
                  gap-1
                  text-xs
                  font-medium
                  text-[#C8A44D]
                  transition-colors
                  hover:text-[var(--account-text)]
                "
              >

                View all

                <ChevronRight
                  size={14}
                />

              </Link>

            </div>

          </div>


          <div
            className="
              p-0
            "
          >

            <RecentOrders theme={theme} />

          </div>

        </section>





        {/* =================================================
            RECENT ACTIVITY
        ================================================== */}

        <section
          className="
            overflow-hidden
            rounded-2xl
            border
            border-[var(--account-border)]
            bg-[var(--account-surface)]
          "
        >

          <div
            className="
              border-b
              border-[var(--account-border)]
              px-4
              py-4
              sm:px-5
            "
          >

            <div
              className="
                flex
                items-center
                justify-between
                gap-3
              "
            >

              <div>

                <p
                  className="
                    text-[11px]
                    font-medium
                    uppercase
                    tracking-[0.18em]
                    text-[#C8A44D]
                  "
                >
                  Stay updated
                </p>

                <h2
                  className="
                    mt-1
                    text-lg
                    font-semibold
                    text-[var(--account-text)]
                  "
                >
                  Recent Activity
                </h2>

              </div>


              <Link
                to="/account/notifications"
                className="
                  inline-flex
                  items-center
                  gap-1
                  text-xs
                  font-medium
                  text-[#C8A44D]
                  transition-colors
                  hover:text-[var(--account-text)]
                "
              >

                View all

                <ChevronRight
                  size={14}
                />

              </Link>

            </div>

          </div>


          <div
            className="
              p-0
            "
          >

            <RecentNotifications theme={theme} />

          </div>

        </section>





        {/* =================================================
            ACCOUNT & SUPPORT
        ================================================== */}

        <section
          className="
            space-y-3
          "
        >

          <div>

            <p
              className="
                text-[11px]
                font-medium
                uppercase
                tracking-[0.18em]
                text-[#C8A44D]
              "
            >
              Account & Support
            </p>

            <h2
              className="
                mt-1
                text-lg
                font-semibold
                text-[var(--account-text)]
              "
            >
              Manage your account
            </h2>

          </div>


          <div
            className="
              overflow-hidden
              rounded-2xl
              border
              border-[var(--account-border)]
              bg-[var(--account-surface)]
            "
          >


            {/* Profile */}

            <button
              type="button"
              onClick={() =>
                setShowEditProfile(true)
              }
              className="
                group
                flex
                w-full
                items-center
                gap-3
                border-b
                border-[var(--account-border)]
                px-4
                py-4
                text-left
                transition-colors
                hover:bg-[var(--account-surface-hover)]
              "
            >

              <div
                className="
                  flex
                  h-10
                  w-10
                  shrink-0
                  items-center
                  justify-center
                  rounded-xl
                  bg-[#C8A44D]/10
                  text-[#C8A44D]
                "
              >

                <UserRound
                  size={18}
                />

              </div>


              <div
                className="
                  min-w-0
                  flex-1
                "
              >

                <p
                  className="
                    text-sm
                    font-medium
                    text-[var(--account-text)]
                  "
                >
                  Personal Information
                </p>

                <p
                  className="
                    mt-0.5
                    text-[11px]
                    text-[var(--account-muted)]
                  "
                >
                  Edit your profile details
                </p>

              </div>


              <ChevronRight
                size={17}
                className="
                  shrink-0
                  text-[var(--account-muted)]
                  transition-colors
                  group-hover:text-[#C8A44D]
                "
              />

            </button>




            {/* Notifications */}

            <Link
              to="/account/notifications"
              className="
                group
                flex
                w-full
                items-center
                gap-3
                border-b
                border-[var(--account-border)]
                px-4
                py-4
                text-left
                transition-colors
                hover:bg-[var(--account-surface-hover)]
              "
            >

              <div
                className="
                  flex
                  h-10
                  w-10
                  shrink-0
                  items-center
                  justify-center
                  rounded-xl
                  bg-[#C8A44D]/10
                  text-[#C8A44D]
                "
              >

                <Bell
                  size={18}
                />

              </div>


              <div
                className="
                  min-w-0
                  flex-1
                "
              >

                <p
                  className="
                    text-sm
                    font-medium
                    text-[var(--account-text)]
                  "
                >
                  Notifications
                </p>

                <p
                  className="
                    mt-0.5
                    text-[11px]
                    text-[var(--account-muted)]
                  "
                >
                  View all your updates
                </p>

              </div>


              <ChevronRight
                size={17}
                className="
                  shrink-0
                  text-[var(--account-muted)]
                  transition-colors
                  group-hover:text-[#C8A44D]
                "
              />

            </Link>




            {/* Support */}

            <button
              type="button"
              onClick={() =>
                setShowSupport(true)
              }
              className="
                group
                flex
                w-full
                items-center
                gap-3
                border-b
                border-[var(--account-border)]
                px-4
                py-4
                text-left
                transition-colors
                hover:bg-[var(--account-surface-hover)]
              "
            >

              <div
                className="
                  flex
                  h-10
                  w-10
                  shrink-0
                  items-center
                  justify-center
                  rounded-xl
                  bg-[#C8A44D]/10
                  text-[#C8A44D]
                "
              >

                <Headphones
                  size={18}
                />

              </div>


              <div
                className="
                  min-w-0
                  flex-1
                "
              >

                <p
                  className="
                    text-sm
                    font-medium
                    text-[var(--account-text)]
                  "
                >
                  Contact Support
                </p>

                <p
                  className="
                    mt-0.5
                    text-[11px]
                    text-[var(--account-muted)]
                  "
                >
                  Need help? We're here for you
                </p>

              </div>


              <ChevronRight
                size={17}
                className="
                  shrink-0
                  text-[var(--account-muted)]
                  transition-colors
                  group-hover:text-[#C8A44D]
                "
              />

            </button>




            {/* Logout */}

            <button
              type="button"
              onClick={() =>
                setShowLogout(true)
              }
              className="
                group
                flex
                w-full
                items-center
                gap-3
                px-4
                py-4
                text-left
                transition-colors
                hover:bg-red-500/5
              "
            >

              <div
                className="
                  flex
                  h-10
                  w-10
                  shrink-0
                  items-center
                  justify-center
                  rounded-xl
                  bg-red-500/10
                  text-red-400
                "
              >

                <LogOut
                  size={18}
                />

              </div>


              <div
                className="
                  min-w-0
                  flex-1
                "
              >

                <p
                  className="
                    text-sm
                    font-medium
                    text-red-400
                  "
                >
                  Logout
                </p>

                <p
                  className="
                    mt-0.5
                    text-[11px]
                    text-[var(--account-muted)]
                  "
                >
                  Sign out of your T&M account
                </p>

              </div>


              <ChevronRight
                size={17}
                className="
                  shrink-0
                  text-[var(--account-secondary)]
                  transition-colors
                  group-hover:text-red-400
                "
              />

            </button>


          </div>

        </section>





        {/* =================================================
            DIALOGS
        ================================================== */}

        <SavedAddressesDialog
          open={showAddresses}
          onClose={() =>
            setShowAddresses(false)
          }
        />


        <EditProfileDialog
          open={showEditProfile}
          onClose={() =>
            setShowEditProfile(false)
          }
        />


        <ContactSupportDialog
          open={showSupport}
          onClose={() =>
            setShowSupport(false)
          }
        />


        <LogoutConfirmDialog
          open={showLogout}
          loading={loggingOut}
          onClose={() =>
            setShowLogout(false)
          }
          onConfirm={handleLogout}
        />


      </div>

    </div>

  );

}