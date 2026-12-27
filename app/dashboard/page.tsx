"use client";

import { motion } from "framer-motion";
import { Plus_Jakarta_Sans, Playfair_Display } from "next/font/google";
import {
  FiActivity,
  FiArrowDown,
  FiArrowUpRight,
  FiLogOut,
  FiHeart,
  FiRotateCcw,
} from "react-icons/fi";
import { useRouter } from "next/navigation";
import { GiStethoscope } from "react-icons/gi";
import { LuSparkles } from "react-icons/lu";
import { useCallback, useEffect, useState } from "react";
import { Oval } from "react-loader-spinner";
import WrapStepperModal, {
  WrapProfileData,
  WrapSubmissionData,
} from "../components/Modals";
import WrappedCardImage from "../components/WrappedCardImage";
import {
  accountt,
  getCurrentUser,
  getWrapDetailsByUser,
  getWrapFeedbackByUser,
  parseWrapResponses,
  resetUserWrappedData,
  type WrapDetailsDoc,
  type WrapFeedbackResponseItem,
} from "../lib/appwrite"; // adjust path if your appwrite file is elsewhere
import { useGlobalContext } from "../context/globalprovider";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
});

export default function Dashboard() {
  const router = useRouter();
  const { user, loading: authLoading, setUser, setIsLogged } =
    useGlobalContext();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCheckingWrapped, setIsCheckingWrapped] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [detailsDoc, setDetailsDoc] = useState<WrapDetailsDoc | null>(null);
  const [responses, setResponses] = useState<WrapFeedbackResponseItem[]>([]);
  const [hasFeedback, setHasFeedback] = useState(false);
  const [dashboardAlert, setDashboardAlert] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const resolveProfileDoc = useCallback(async () => {
    if (user?.$id && (user.accountid || (user.email && !user.prefs))) {
      return user;
    }
    return await getCurrentUser();
  }, [user]);

  const loadUserWrapped = useCallback(async () => {
    setIsCheckingWrapped(true);
    try {
      const profileDoc = await resolveProfileDoc();

      if (!profileDoc?.$id) {
        setHasFeedback(false);
        setDetailsDoc(null);
        setResponses([]);
        return;
      }

      const [feedbackDoc, userDetails] = await Promise.all([
        getWrapFeedbackByUser(profileDoc.$id),
        getWrapDetailsByUser(profileDoc.$id),
      ]);

      if (feedbackDoc) {
        setHasFeedback(true);
        setDetailsDoc(userDetails);
        setResponses(parseWrapResponses(feedbackDoc.responses));
      } else {
        setHasFeedback(false);
        setDetailsDoc(userDetails);
        setResponses([]);
      }
    } catch (err) {
      console.error("Failed to fetch user wrapped:", err);
      setDashboardAlert({
        type: "error",
        message: "Could not check your existing Wrapped data.",
      });
    } finally {
      setIsCheckingWrapped(false);
    }
  }, [resolveProfileDoc]);

  useEffect(() => {
    if (!authLoading) {
      loadUserWrapped();
    }
  }, [authLoading, loadUserWrapped]);

  const handleStart = () => setIsModalOpen(true);

  const handleStepOneNext = (data: WrapProfileData) => {
    sessionStorage.setItem("medwrapped-profile", JSON.stringify(data));
  };

  const handleSubmit = async (data: WrapSubmissionData) => {
    sessionStorage.setItem("medwrapped-submission", JSON.stringify(data));
    setDashboardAlert({
      type: "success",
      message: "Your 2026 Wrapped has been saved.",
    });
    await loadUserWrapped();
  };

  const handleResetWrapped = async () => {
    if (isResetting) return;

    const confirmed = window.confirm(
      "Reset your 2026 Wrapped? This will permanently delete your saved details and feedback responses."
    );
    if (!confirmed) return;

    setIsResetting(true);
    setDashboardAlert(null);

    try {
      const profileDoc = await resolveProfileDoc();
      if (!profileDoc?.$id) {
        throw new Error("Could not identify your user profile.");
      }

      await resetUserWrappedData(profileDoc.$id);

      sessionStorage.removeItem("medwrapped-profile");
      sessionStorage.removeItem("medwrapped-submission");
      setDetailsDoc(null);
      setResponses([]);
      setHasFeedback(false);
      setDashboardAlert({
        type: "success",
        message:
          "Your Wrapped details and feedback have been deleted. You can start fresh anytime.",
      });
    } catch (err: any) {
      console.error("Failed to reset wrapped:", err);
      setDashboardAlert({
        type: "error",
        message:
          err?.message || "Could not reset your Wrapped data. Please try again.",
      });
    } finally {
      setIsResetting(false);
    }
  };

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await accountt.deleteSession("current");
    } catch (err: any) {
      if (err?.code !== 401) {
        console.error("Logout session error:", err);
      }
    } finally {
      setUser(null);
      setIsLogged(false);
      sessionStorage.removeItem("medwrapped-profile");
      sessionStorage.removeItem("medwrapped-submission");
      router.replace("/");
    }
  };

  return (
    <main
      className={`${jakarta.className} ${playfair.variable} bg-[#F7F9F5] text-[#183D35] overflow-x-clip`}
    >
      {/* HERO SECTION */}
      <section className="sticky top-0 z-0 h-screen min-h-162.5 flex flex-col justify-between overflow-hidden bg-[#174E43] text-white px-6 sm:px-10 lg:px-20 py-8 sm:py-10">
        {/* Background decorations */}
        <div className="absolute -top-40 -right-32 w-125 h-125 rounded-full border border-white/10 pointer-events-none" />
        <div className="absolute top-20 -right-20 w-100 h-100 rounded-full border border-white/10 pointer-events-none" />
        <div className="absolute -bottom-60 -left-40 w-150 h-150 rounded-full bg-[#247562]/30 blur-3xl pointer-events-none" />
        <div className="absolute top-1/2 right-[5%] -translate-y-1/2 opacity-[0.035] pointer-events-none select-none">
          <span className="text-[250px] sm:text-[350px] lg:text-[500px] font-black tracking-tighter">
            26
          </span>
        </div>

        {/* NAVIGATION */}
        <nav className="relative z-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#B9E9D5] flex items-center justify-center text-[#174E43]">
              <FiActivity size={23} />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight">
                DocWrapped<span className="text-[#A8E7C9]">.</span>
              </h1>
              <p className="text-[9px] uppercase tracking-[2.5px] text-white/50 font-bold">
                Your year in healthcare
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="hidden sm:flex items-center gap-2 bg-white/10 border border-white/10 rounded-full px-4 py-2">
              <span className="w-2 h-2 rounded-full bg-purple-100 animate-pulse" />
              <span className="text-[10px] tracking-widest font-bold text-white/70">
                YOUR 2026 WRAPPED
              </span>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              aria-label="Log out"
              className="inline-flex items-center gap-2 rounded-full bg-white/10 hover:bg-[#B9E9D5] border border-white/15 hover:border-[#B9E9D5] px-3.5 sm:px-4 py-2 text-[10px] sm:text-xs font-bold tracking-wider uppercase text-white hover:text-[#174E43] transition-colors disabled:opacity-60 cursor-pointer"
            >
              <FiLogOut size={14} />
              <span className="hidden sm:inline">
                {isLoggingOut ? "Logging out..." : "Log out"}
              </span>
            </button>
          </div>
        </nav>

        {/* HERO CONTENT */}
        <div className="relative z-10 flex-1 flex flex-col justify-center max-w-6xl mx-auto w-full py-12">
          <motion.div
            initial={{ opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
          >
            <div className="inline-flex items-center gap-2 bg-white/10 border border-white/10 rounded-full px-4 py-2 mb-8">
              <LuSparkles className="text-[#A8E7C9]" size={14} />
              <span className="text-[10px] sm:text-xs font-bold tracking-[2px] text-white/80">
                A YEAR WORTH REMEMBERING
              </span>
            </div>

            <h2 className="text-[clamp(3.5rem,10vw,8rem)] font-extrabold tracking-[-0.07em] leading-[0.95]">
              YOUR YEAR.
              <br />
              <span className="text-[#A8E7C9]">YOUR IMPACT.</span>
              <br />
              <span
                className="font-normal italic tracking-[-0.06em]"
                style={{ fontFamily: "var(--font-playfair)" }}
              >
                YOUR STORY.
              </span>
            </h2>

            <p className="mt-8 max-w-xl text-sm sm:text-base lg:text-lg text-white/65 leading-8">
              Every patient, every breakthrough, every long shift, and every
              life you&apos;ve touched.
              <br className="hidden sm:block" />
              It&apos;s time to look back at the moments that made your 2026
              unforgettable.
            </p>
          </motion.div>
        </div>

        {/* SCROLL INDICATOR */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1 }}
          className="relative z-10 flex flex-col items-center gap-3 lg:pb-2 pb-15"
        >
          <motion.div
            animate={{ y: [0, 9, 0] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
            className="w-11 h-11 rounded-full border border-purple-100 flex items-center justify-center text-purple-100"
          >
            <FiArrowDown size={21} />
          </motion.div>
          <span className="text-[9px] sm:text-[10px] tracking-[3px] font-bold text-purple-100">
            SCROLL TO EXPLORE
          </span>
        </motion.div>
      </section>

      {/* CONDITIONAL SECTION: WRAPPED IMAGE vs START WRAPPED */}
      <section className="relative z-20 min-h-screen bg-purple-100 rounded-t-4xl sm:rounded-t-[3rem] shadow-[0_-25px_80px_rgba(0,0,0,0.12)] flex items-center px-6 sm:px-10 lg:px-20 py-24 sm:py-32">
        <div className="absolute top-0 right-0 w-80 h-80 bg-[#B9E9D5]/20 rounded-full blur-[100px] pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-[#A8E7C9]/15 rounded-full blur-[100px] pointer-events-none" />

        <div className="relative z-10 max-w-6xl mx-auto w-full">
          {dashboardAlert && (
            <div
              role="alert"
              className={`mb-6 rounded-2xl border px-5 py-3.5 text-sm font-semibold ${
                dashboardAlert.type === "success"
                  ? "border-[#A8E7C9] bg-[#EAF6EF] text-[#174E43]"
                  : "border-red-200 bg-red-50 text-red-700"
              }`}
            >
              {dashboardAlert.message}
            </div>
          )}

          {isCheckingWrapped ? (
            <div className="flex flex-col items-center justify-center py-24 gap-4">
              <Oval
                height={44}
                width={44}
                color="#174E43"
                secondaryColor="#A8E7C9"
                strokeWidth={4}
                ariaLabel="Checking wrapped status"
              />
              <p className="text-xs font-bold uppercase tracking-[2px] text-[#174E43]">
                Checking your 2026 Wrapped...
              </p>
            </div>
          ) : hasFeedback ? (
            <div className="max-w-2xl mx-auto space-y-5">
              <div className="max-w-xl mx-auto flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DFD5F2] bg-white/80 px-4 py-3">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-[2px] text-[#5B21B6]">
                    2026 Wrapped Ready
                  </p>
                  <p className="text-xs text-[#3E3354]">
                    Want to start over with new answers?
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleResetWrapped}
                  disabled={isResetting}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#174E43]/20 bg-[#F7F9F7] hover:bg-[#174E43] text-[#174E43] hover:text-white px-4 py-2.5 text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isResetting ? (
                    <Oval
                      height={14}
                      width={14}
                      color="currentColor"
                      secondaryColor="#A8E7C9"
                      strokeWidth={4}
                      ariaLabel="Resetting wrapped"
                    />
                  ) : (
                    <FiRotateCcw size={14} />
                  )}
                  <span>{isResetting ? "Resetting..." : "Reset Wrapped"}</span>
                </button>
              </div>

              <WrappedCardImage details={detailsDoc} responses={responses} />
            </div>
          ) : (
            /* ORIGINAL START WRAPPED SECTION */
            <>
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.6 }}
                className="inline-flex items-center gap-2 bg-[#EAF6EF] border border-[#D9EDE1] rounded-full px-4 py-2 mb-8"
              >
                <GiStethoscope className="text-[#299B79]" size={15} />
                <span className="text-[10px] font-extrabold tracking-[2px] text-[#299B79]">
                  YOUR STORY STARTS HERE
                </span>
              </motion.div>

              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-12 lg:gap-16">
                <motion.div
                  initial={{ opacity: 0, x: -35 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: 0.7 }}
                  className="max-w-2xl"
                >
                  <h2 className="text-4xl sm:text-5xl lg:text-7xl font-extrabold tracking-[-0.06em] leading-[1.08]">
                    Ready to relive
                    <br />
                    <span
                      className="text-[#299B79] italic font-normal"
                      style={{ fontFamily: "var(--font-playfair)" }}
                    >
                      your year?
                    </span>
                  </h2>

                  <p className="mt-7 text-sm sm:text-base text-black leading-8 max-w-lg">
                    You&apos;ve spent the year making a difference. Now it&apos;s
                    time to see the bigger picture. Discover your milestones,
                    memorable moments, and everything that made your healthcare
                    journey uniquely yours.
                  </p>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, x: 35 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: 0.7, delay: 0.15 }}
                  className="shrink-0"
                >
                  <button
                    onClick={handleStart}
                    className="group cursor-pointer relative overflow-hidden flex items-center justify-between gap-8 sm:gap-12 bg-[#174E43] hover:bg-[#216B59] text-white rounded-2xl px-7 sm:px-9 py-6 sm:py-7 transition-all duration-300 hover:-translate-y-2 hover:shadow-[0_20px_40px_rgba(23,78,67,0.2)] active:scale-[0.97]"
                  >
                    <div className="text-left">
                      <span className="block text-[9px] uppercase tracking-[2px] text-[#A8E7C9] font-bold mb-2">
                        LET&apos;S GET STARTED
                      </span>
                      <span className="text-base sm:text-lg font-extrabold whitespace-nowrap">
                        Start My Wrapped
                      </span>
                    </div>

                    <div className="w-12 h-12 rounded-xl bg-[#B9E9D5] text-[#174E43] flex items-center justify-center transition-transform duration-300 group-hover:rotate-45">
                      <FiArrowUpRight size={23} />
                    </div>
                  </button>

                  <p className="text-[10px] text-black mt-5 text-center">
                    YOUR YEAR. YOUR MOMENTS. YOUR STORY.
                  </p>
                </motion.div>
              </div>
            </>
          )}

          {/* BOTTOM DECORATION */}
          <div className="mt-24 pt-8 border-t border-[#E5EBE5] flex flex-col sm:flex-row justify-between gap-4">
            <div className="flex items-center gap-2 text-[#89968D]">
              <FiHeart className="text-[#299B79]" size={15} />
              <span className="text-xs text-black font-medium">
                Made for the people who care.
              </span>
            </div>
            <p className="text-[10px] tracking-widest text-black font-bold">
              DiaryofaNaijaMedic © 2026
            </p>
          </div>
        </div>
      </section>

      <WrapStepperModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onNext={handleStepOneNext}
        onSubmit={handleSubmit}
      />
    </main>
  );
}