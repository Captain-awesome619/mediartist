"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import {
  FiArrowLeft,
  FiArrowRight,
  FiCheckCircle,
  FiLock,
  FiMail,
  FiShield,
  FiAlertCircle,
  FiEye,
  FiEyeOff,
} from "react-icons/fi";
import { ClipLoader } from "react-spinners";
import { accountt } from "../lib/appwrite";

type RecoveryStep = "email" | "sent" | "reset" | "success";

export default function ForgotPasswordPage() {
  const router = useRouter();

  const [step, setStep] = useState<RecoveryStep>("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [userId, setUserId] = useState("");
  const [secret, setSecret] = useState("");

  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);

    const recoveryUserId = params.get("userId");
    const recoverySecret = params.get("secret");

    if (recoveryUserId && recoverySecret) {
      setUserId(recoveryUserId);
      setSecret(recoverySecret);
      setStep("reset");
    }
  }, []);

  const handleRecoveryRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(email)) {
      setError("Please enter a valid email address.");
      return;
    }

    try {
      setLoading(true);

      await accountt.createRecovery(
        email,
        `${window.location.origin}/forgot-password`
      );

      setStep("sent");
    } catch (err: any) {
      setError(
        err?.message || "Unable to send recovery email. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!password || !confirmPassword) {
      setError("Please fill in both password fields.");
      return;
    }

    if (password.length < 8) {
      setError("Your password must be at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);

      await accountt.updateRecovery(
        userId,
        secret,
        password
      );

      window.history.replaceState(
        {},
        document.title,
        window.location.pathname
      );

      setStep("success");
    } catch (err: any) {
      setError(
        err?.message ||
          "Unable to reset your password. Your recovery link may have expired."
      );
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "w-full rounded-2xl border border-[#E9EFE9] bg-[#F7F9F7] px-4 py-4 text-sm text-[#183D35] outline-none transition-all placeholder:text-[#A0AAA2] focus:border-[#299B79] focus:ring-4 focus:ring-[#299B79]/10";

  const buttonClass =
    "flex w-full items-center justify-center gap-3 rounded-2xl bg-[#174E43] px-6 py-4 text-sm font-bold text-white shadow-lg shadow-[#174E43]/15 transition-all duration-300 hover:-translate-y-1 hover:bg-[#216555] hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0";

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F7F9F5] px-4 py-8 font-sans">
      <div className="grid w-full max-w-6xl overflow-hidden rounded-[2rem] border border-[#E9EFE9] bg-white shadow-2xl shadow-[#174E43]/5 lg:min-h-[680px] lg:grid-cols-2">
        {/* Branding Panel */}
        <section className="relative hidden flex-col justify-between overflow-hidden bg-[#174E43] p-12 text-white lg:flex">
          <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full border border-white/10" />
          <div className="absolute -bottom-40 -left-32 h-[500px] w-[500px] rounded-full border border-white/10" />
          <div className="absolute right-20 top-1/3 h-40 w-40 rounded-full bg-[#299B79]/20 blur-3xl" />

          <div className="relative z-10 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#B9E9D5] text-[#174E43]">
              <FiShield size={23} />
            </div>
            <span className="text-xl font-extrabold tracking-tight">
              MedWrapped
            </span>
          </div>

          <div className="relative z-10 max-w-md">
            <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-3xl bg-white/10 text-[#B9E9D5]">
              <FiLock size={30} />
            </div>

            <h1 className="text-5xl font-extrabold leading-tight tracking-tight">
              Your health story deserves to stay yours.
            </h1>

            <p className="mt-6 text-base leading-8 text-white/65">
              We take your privacy seriously. Secure your account and get back
              to exploring your health journey.
            </p>
          </div>

          <div className="relative z-10 flex items-center gap-3 text-sm text-white/50">
            <FiShield className="text-[#B9E9D5]" />
            Your account security matters.
          </div>
        </section>

        {/* Form Panel */}
        <section className="flex items-center justify-center px-6 py-12 sm:px-12 lg:px-16">
          <div className="w-full max-w-md">
            <div className="mb-10 flex items-center gap-3 lg:hidden">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#174E43] text-[#B9E9D5]">
                <FiShield size={23} />
              </div>
              <span className="text-xl font-extrabold text-[#174E43]">
                MedWrapped
              </span>
            </div>

            <AnimatePresence mode="wait">
              {/* EMAIL STEP */}
              {step === "email" && (
                <motion.div
                  key="email"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.3 }}
                >
                  <div className="mb-8">
                    <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E8F5EF] text-[#299B79]">
                      <FiMail size={25} />
                    </div>

                    <h2 className="text-3xl font-extrabold tracking-tight text-[#183D35]">
                      Forgot your password?
                    </h2>

                    <p className="mt-3 text-sm leading-7 text-[#89968D]">
                      No worries. Enter the email address associated with your
                      account and we&apos;ll send you a password reset link.
                    </p>
                  </div>

                  <form onSubmit={handleRecoveryRequest} className="space-y-5">
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-[#183D35]">
                        Email address
                      </label>

                      <div className="relative">
                        <FiMail className="absolute left-4 top-1/2 -translate-y-1/2 text-[#89968D]" />

                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          className={`${inputClass} pl-12`}
                        />
                      </div>
                    </div>

                    {error && (
                      <p className="flex items-center gap-2 text-xs font-medium text-red-500">
                        <FiAlertCircle />
                        {error}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={loading}
                      className={buttonClass}
                    >
                      {loading ? (
                        <ClipLoader size={18} color="#FFFFFF" />
                      ) : (
                        <>
                          Send recovery link
                          <FiArrowRight size={17} />
                        </>
                      )}
                    </button>
                  </form>
                </motion.div>
              )}

              {/* EMAIL SENT STEP */}
              {step === "sent" && (
                <motion.div
                  key="sent"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.3 }}
                  className="text-center"
                >
                  <div className="mx-auto mb-7 flex h-20 w-20 items-center justify-center rounded-full bg-[#E8F5EF] text-[#299B79]">
                    <FiMail size={35} />
                  </div>

                  <h2 className="text-3xl font-extrabold text-[#183D35]">
                    Check your inbox
                  </h2>

                  <p className="mt-4 text-sm leading-7 text-[#89968D]">
                    If an account is associated with that email address,
                    you&apos;ll receive a password recovery link shortly.
                  </p>

                  <button
                    onClick={() => {
                      setStep("email");
                      setError("");
                    }}
                    className={`${buttonClass} mt-8`}
                  >
                    Back to email
                    <FiArrowLeft />
                  </button>
                </motion.div>
              )}

              {/* RESET PASSWORD STEP */}
              {step === "reset" && (
                <motion.div
                  key="reset"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.3 }}
                >
                  <div className="mb-8">
                    <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E8F5EF] text-[#299B79]">
                      <FiLock size={25} />
                    </div>

                    <h2 className="text-3xl font-extrabold text-[#183D35]">
                      Create a new password
                    </h2>

                    <p className="mt-3 text-sm leading-7 text-[#89968D]">
                      Choose a new password for your MedWrapped account.
                    </p>
                  </div>

                  <form onSubmit={handlePasswordReset} className="space-y-5">
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-[#183D35]">
                        New password
                      </label>

                      <div className="relative">
                        <FiLock className="absolute left-4 top-1/2 -translate-y-1/2 text-[#89968D]" />

                        <input
                          type={showPassword ? "text" : "password"}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="At least 8 characters"
                          className={`${inputClass} pl-12 pr-12`}
                        />

                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-4 top-1/2 -translate-y-1/2 text-[#89968D]"
                        >
                          {showPassword ? <FiEyeOff /> : <FiEye />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="mb-2 block text-sm font-semibold text-[#183D35]">
                        Confirm new password
                      </label>

                      <div className="relative">
                        <FiLock className="absolute left-4 top-1/2 -translate-y-1/2 text-[#89968D]" />

                        <input
                          type={showConfirmPassword ? "text" : "password"}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter your password"
                          className={`${inputClass} pl-12 pr-12`}
                        />

                        <button
                          type="button"
                          onClick={() =>
                            setShowConfirmPassword(!showConfirmPassword)
                          }
                          className="absolute right-4 top-1/2 -translate-y-1/2 text-[#89968D]"
                        >
                          {showConfirmPassword ? <FiEyeOff /> : <FiEye />}
                        </button>
                      </div>
                    </div>

                    {error && (
                      <p className="flex items-center gap-2 text-xs font-medium text-red-500">
                        <FiAlertCircle />
                        {error}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={loading}
                      className={buttonClass}
                    >
                      {loading ? (
                        <ClipLoader size={18} color="#FFFFFF" />
                      ) : (
                        <>
                          Reset password
                          <FiArrowRight size={17} />
                        </>
                      )}
                    </button>
                  </form>
                </motion.div>
              )}

              {/* SUCCESS STEP */}
              {step === "success" && (
                <motion.div
                  key="success"
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.3 }}
                  className="text-center"
                >
                  <div className="mx-auto mb-7 flex h-20 w-20 items-center justify-center rounded-full bg-[#E8F5EF] text-[#299B79]">
                    <FiCheckCircle size={40} />
                  </div>

                  <h2 className="text-3xl font-extrabold text-[#183D35]">
                    Password updated!
                  </h2>

                  <p className="mt-4 text-sm leading-7 text-[#89968D]">
                    Your password has been successfully changed. You can now
                    sign in using your new password.
                  </p>

                  <button
                    onClick={() => router.push("/")}
                    className={`${buttonClass} mt-8`}
                  >
                    Back to sign in
                    <FiArrowRight />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {step !== "success" && (
              <button
                onClick={() => router.push("/")}
                className="mt-9 flex w-full items-center justify-center gap-2 text-sm font-semibold text-[#89968D] transition-colors hover:text-[#174E43]"
              >
                <FiArrowLeft size={16} />
                Back to sign in
              </button>
            )}

            <p className="mt-12 text-center text-xs text-[#A0AAA2]">
              © 2026 MedWrapped. Your health journey, beautifully told.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}