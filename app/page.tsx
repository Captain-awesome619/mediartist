"use client";

import { Suspense, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FcGoogle } from "react-icons/fc";
import {
  FiActivity,
  FiArrowRight,
  FiHeart,
  FiLock,
  FiMail,
  FiShield,
  FiUser,
} from "react-icons/fi";
import { Plus_Jakarta_Sans } from "next/font/google";
import { useRouter, useSearchParams } from "next/navigation";
import {
  getCurrentUser,
  createUser,
  signIn,
  signInWithGoogle,
} from "./lib/appwrite";
import { useGlobalContext } from "./context/globalprovider";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
});

type AuthMode = "login" | "signup";

interface FormErrors {
  username?: string;
  email?: string;
  password?: string;
}

function HomeContent() {
  const [mode, setMode] = useState<AuthMode>("signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [oauthError, setOauthError] = useState<string | null>(null);

  const { setUser, setIsLogged } = useGlobalContext();
  const navigate = useRouter();
  const searchParams = useSearchParams();

  const isSignup = mode === "signup";

  useEffect(() => {
    const error = searchParams.get("error");
    const code = searchParams.get("code");

    if (!error) return;

    if (error === "google-cancelled") {
      setOauthError("Google sign-in was cancelled.");
    } else if (error === "google-session") {
      setOauthError(
        `Session wasn't saved after Google redirect (${code ?? "unknown"}). If you're on iPhone inside Instagram, TikTok, or WhatsApp, open this page in Safari.`
      );
    } else if (error === "google-profile") {
      setOauthError(
        `Signed in with Google, but we couldn't finish your profile (${code ?? "unknown"}). Please try again.`
      );
    }
  }, [searchParams]);

  const switchMode = (newMode: AuthMode) => {
    setMode(newMode);
    setErrors({});
    setOauthError(null);
    setName("");
    setEmail("");
    setPassword("");
  };

  const validateForm = () => {
    const newErrors: FormErrors = {};

    if (isSignup && name.trim().length < 2) {
      newErrors.username = "Username must contain at least 2 characters.";
    }

    if (!email.trim()) {
      newErrors.email = "Email address is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      newErrors.email = "Please enter a valid email address.";
    }

    if (!password) {
      newErrors.password = "Password is required.";
    } else if (password.length < 8) {
      newErrors.password = "Password must contain at least 8 characters.";
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    if (isSignup) {
      handleSignup(e);
    } else {
      handleLogin(e);
    }
  };

  const handleSignup = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setLoading(true);

    try {
      const result = await createUser(email, password, name);

      console.log("User created:", result);

      setUser(result);
      setIsLogged(true);

      navigate.push("/dashboard");
    } catch (error: any) {
      console.error("Signup error:", error);
      alert(error.message || "There was an error signing up");
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setLoading(true);

    try {
      const result = await signIn(email, password);

      console.log("Login successful:", result);

      const currentUser = await getCurrentUser();

      if (!currentUser) {
        throw new Error("Unable to retrieve user information");
      }

      setUser(currentUser);
      setIsLogged(true);

      navigate.push("/dashboard");
    } catch (error: any) {
      console.error("Login error:", error);
      alert(error.message || "Invalid email or password");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    setOauthError(null);
    setLoading(true);

    try {
      await signInWithGoogle();
    } catch (error: any) {
      console.error("Google sign-in error:", error);
      setOauthError(
        error?.message || "Google sign-in failed. Try opening this link in Safari."
      );
      setLoading(false);
    }
  };

  const inputClass = (hasError: boolean) =>
    `w-full bg-[#F7F9F7] border ${
      hasError ? "border-red-400" : "border-[#E7ECE8]"
    } rounded-xl py-3.5 pl-12 pr-4 text-sm text-[#183D35] placeholder:text-[#A0AAA4] outline-none transition-all duration-300 focus:border-[#299B79] focus:bg-white focus:ring-4 focus:ring-[#299B79]/10`;

  return (
    <main
      className={`${jakarta.className} min-h-screen bg-[#F7F9F5] text-[#183D35] selection:bg-[#B9E9D5] selection:text-[#183D35]`}
    >
      <div className="min-h-screen flex items-center justify-center p-4 sm:p-6 lg:p-10">
        <div className="w-full max-w-300 min-h-180 grid grid-cols-1 lg:grid-cols-2 bg-white rounded-4xl overflow-hidden shadow-[0_25px_100px_rgba(24,61,53,0.08)] border border-[#E9EFE9]">
          {/* LEFT SIDE - BRANDING */}

          <section className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-[#174E43] p-12 xl:p-16 text-white">
            {/* Background decorations */}

            <div className="absolute -top-32 -left-32 w-112.5 h-112.5 rounded-full border border-white/10" />
            <div className="absolute -top-20 -left-20 w-[320px] h-80 rounded-full border border-white/10" />
            <div className="absolute -bottom-40 -right-32 w-125 h-125 rounded-full bg-[#247562]/50 blur-sm" />

            <div className="absolute top-40 right-10 w-20 h-20 rounded-full bg-[#B9E9D5]/10 blur-xl" />

            {/* Logo */}

            <div className="relative z-10 flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#B9E9D5] flex items-center justify-center text-[#174E43]">
                <FiActivity size={24} />
              </div>

              <div>
                <h1 className="text-xl font-extrabold tracking-tight">
                  DocWrapped<span className="text-[#A8E7C9]">.</span>
                </h1>
                <p className="text-[10px] uppercase tracking-[3px] text-white/50 font-semibold">
                  Your year in healthcare
                </p>
              </div>
            </div>

            {/* Main content */}

            <div className="relative z-10 max-w-112.5">
              <div className="inline-flex items-center gap-2 bg-white/10 border border-white/10 rounded-full px-4 py-2 mb-8">
                <span className="w-2 h-2 rounded-full bg-[#A8E7C9] animate-pulse" />
                <span className="text-xs font-medium text-white/80">
                  Your personal healthcare recap
                </span>
              </div>

              <h2 className="text-5xl xl:text-[58px] leading-[1.15] font-extrabold tracking-tight">
                Your year.
                <br />
                Your vibe.
                <br />
                <span className="text-[#A8E7C9]">Your story.</span>
              </h2>

              <p className="mt-7 text-white/65 text-base leading-8 max-w-97.5">
                Every patient cared for, every challenge overcome, every life touched.
                Let&apos;s turn your year in medicine into a story worth remembering.
              </p>

              {/* Floating stats card */}

              <motion.div
                animate={{ y: [0, -8, 0] }}
                transition={{
                  duration: 4,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
                className="mt-12 bg-white/10 backdrop-blur-xl border border-white/15 rounded-2xl p-5 max-w-85"
              >
                <div className="flex items-center justify-between mb-5">
                  <div>
                    <p className="text-xs text-white/50">
                      YOUR HEALTHWORKER SNAPSHOT
                    </p>
                    <p className="text-lg font-bold mt-1">2026 Wrapped</p>
                  </div>

                  <div className="w-10 h-10 rounded-xl bg-[#B9E9D5] text-[#174E43] flex items-center justify-center">
                    <FiHeart size={20} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-white/10 rounded-xl p-3">
                    <FiActivity className="text-[#A8E7C9] mb-3" size={19} />
                    <p className="text-xl font-extrabold">365</p>
                    <p className="text-[10px] text-white/50 mt-1">
                      Days of possibilities
                    </p>
                  </div>

                  <div className="bg-white/10 rounded-xl p-3">
                    <FiHeart className="text-[#FFB7A5] mb-3" size={19} />
                    <p className="text-xl font-extrabold">1 YOU</p>
                    <p className="text-[10px] text-white/50 mt-1">
                      Worth celebrating
                    </p>
                  </div>
                </div>
              </motion.div>
            </div>

            {/* Footer */}

            <div className="relative z-10 flex items-center justify-between text-xs text-white/40">
              <p>Made for your healthcare journey.</p>
              <div className="flex items-center gap-2">
                <FiShield />
                <span>Your career, your story.</span>
              </div>
            </div>
          </section>

          {/* RIGHT SIDE - AUTHENTICATION */}

          <section className="flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-14 xl:px-20">
            {/* Mobile logo */}

            <div className="flex lg:hidden items-center gap-3 mb-10">
              <div className="w-11 h-11 rounded-2xl bg-[#174E43] flex items-center justify-center text-[#B9E9D5]">
                <FiActivity size={24} />
              </div>

              <div>
                <h1 className="text-xl font-extrabold tracking-tight">
                  DocWrapped<span className="text-[#299B79]">.</span>
                </h1>
                <p className="text-[10px] uppercase tracking-[3px] text-[#8C9A91] font-semibold">
                  Your year in healthcare
                </p>
              </div>
            </div>

            {/* Heading */}

            <AnimatePresence mode="wait">
              <motion.div
                key={mode}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.3 }}
              >
                <div className="inline-flex items-center gap-2 bg-[#EAF6EF] text-[#299B79] px-3 py-1.5 rounded-full text-[11px] font-bold mb-5">
                  <FiHeart size={13} />
                  {isSignup ? "LET'S GET STARTED" : "WELCOME BACK"}
                </div>

                <h2 className="text-[32px] sm:text-[38px] font-extrabold tracking-tight text-[#183D35]">
                  {isSignup ? "Your story starts here." : "Good to see you again."}
                </h2>

                <p className="mt-3 text-sm text-[#89968D] leading-6">
                  {isSignup
                    ? "Create your account and get ready to discover your year in healthcare."
                    : "Sign in to continue your journey and uncover your healthcare story."}
                </p>
              </motion.div>
            </AnimatePresence>

            {/* OAuth Error Banner */}

            {oauthError && (
              <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                {oauthError}
              </div>
            )}

            {/* Auth switch */}

            <div className="mt-8 bg-[#F3F6F2] p-1.5 rounded-xl flex relative">
              <motion.div
                className="absolute top-1.5 bottom-1.5 w-[calc(50%-6px)] bg-white rounded-lg shadow-sm"
                animate={{
                  x: isSignup ? "100%" : "0%",
                }}
                transition={{
                  type: "spring",
                  stiffness: 350,
                  damping: 30,
                }}
              />

              <button
                type="button"
                onClick={() => switchMode("login")}
                className={`relative z-10 flex-1 py-3 text-sm font-bold transition-colors cursor-pointer ${
                  !isSignup ? "text-[#174E43]" : "text-[#96A198]"
                }`}
              >
                Sign In
              </button>

              <button
                type="button"
                onClick={() => switchMode("signup")}
                className={`relative z-10 flex-1 py-3 text-sm font-bold transition-colors cursor-pointer ${
                  isSignup ? "text-[#174E43]" : "text-[#96A198]"
                }`}
              >
                Create Account
              </button>
            </div>

            {/* Form */}

            <AnimatePresence mode="wait">
              <motion.form
                key={mode}
                initial={{ opacity: 0, x: 15 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -15 }}
                transition={{ duration: 0.3 }}
                onSubmit={handleSubmit}
                noValidate
                className="mt-8 space-y-5"
              >
                {/* Username */}

                {isSignup && (
                  <div>
                    <label className="block text-xs font-bold text-[#36584D] mb-2">
                      Name
                    </label>

                    <div className="relative">
                      <FiUser
                        className="absolute left-4 top-1/2 -translate-y-1/2 text-[#9BAAA0]"
                        size={18}
                      />

                      <input
                        type="text"
                        placeholder="Enter your name"
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          setErrors((prev) => ({ ...prev, username: undefined }));
                        }}
                        className={inputClass(!!errors.username)}
                        autoComplete="name"
                      />
                    </div>

                    {errors.username && (
                      <p className="text-red-500 text-xs mt-2">
                        {errors.username}
                      </p>
                    )}
                  </div>
                )}

                {/* Email */}

                <div>
                  <label className="block text-xs font-bold text-[#36584D] mb-2">
                    Email Address
                  </label>

                  <div className="relative">
                    <FiMail
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-[#9BAAA0]"
                      size={18}
                    />

                    <input
                      type="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setErrors((prev) => ({ ...prev, email: undefined }));
                      }}
                      className={inputClass(!!errors.email)}
                      autoComplete="email"
                    />
                  </div>

                  {errors.email && (
                    <p className="text-red-500 text-xs mt-2">
                      {errors.email}
                    </p>
                  )}
                </div>

                {/* Password */}

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold text-[#36584D]">
                      Password
                    </label>

                    {!isSignup && (
                      <button
                        type="button"
                        onClick={() => navigate.push("/forgot-password")}
                        className="text-xs font-semibold text-[#299B79] transition-colors hover:text-[#174E43] cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>

                  <div className="relative">
                    <FiLock
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-[#9BAAA0]"
                      size={18}
                    />

                    <input
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setErrors((prev) => ({ ...prev, password: undefined }));
                      }}
                      className={inputClass(!!errors.password)}
                      autoComplete={isSignup ? "new-password" : "current-password"}
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#89968D] hover:text-[#174E43] cursor-pointer"
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>

                  {errors.password && (
                    <p className="text-red-500 text-xs mt-2">
                      {errors.password}
                    </p>
                  )}

                  {isSignup && (
                    <p className="text-[11px] text-[#9BAAA0] mt-2">
                      Use at least 8 characters for your password.
                    </p>
                  )}
                </div>

                {/* Submit */}

                <button
                  type="submit"
                  disabled={loading}
                  className="cursor-pointer group w-full flex items-center justify-center gap-3 bg-[#174E43] hover:bg-[#216B59] disabled:opacity-60 disabled:cursor-not-allowed text-white py-4 rounded-xl text-sm font-bold transition-all duration-300 hover:shadow-[0_10px_25px_rgba(23,78,67,0.2)] hover:-translate-y-1 active:scale-[0.98]"
                >
                  {loading
                    ? "Please wait..."
                    : isSignup
                    ? "Create My Account"
                    : "Sign In"}

                  {!loading && (
                    <FiArrowRight className="group-hover:translate-x-1 transition-transform duration-300" />
                  )}
                </button>
              </motion.form>
            </AnimatePresence>

            {/* Divider */}

            <div className="flex items-center gap-4 my-7">
              <div className="flex-1 h-px bg-[#EAEFEB]" />
              <span className="text-[10px] uppercase tracking-[2px] text-[#A4AEA7] font-semibold">
                OR
              </span>
              <div className="flex-1 h-px bg-[#EAEFEB]" />
            </div>

            {/* Google */}

            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleAuth}
              className="cursor-pointer group w-full flex items-center justify-center gap-3 border border-[#E5EBE6] hover:border-[#299B79] hover:bg-[#F7FBF8] disabled:opacity-60 disabled:cursor-not-allowed py-3.5 rounded-xl text-sm font-bold text-[#36584D] transition-all duration-300 hover:-translate-y-1 hover:shadow-lg active:scale-[0.98]"
            >
              <FcGoogle size={21} />
              {loading ? "Redirecting to Google..." : "Continue with Google"}
            </button>

            {/* Bottom text */}

            <p className="text-center text-xs text-[#96A198] mt-8">
              {isSignup ? "Already have an account?" : "New to DocWrapped?"}

              <button
                type="button"
                onClick={() => switchMode(isSignup ? "login" : "signup")}
                className="ml-1.5 text-[#299B79] font-bold hover:text-[#174E43] transition-colors cursor-pointer"
              >
                {isSignup ? "Sign in" : "Create an account"}
              </button>
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}

export default function Home() {
  return (
    <Suspense fallback={null}>
      <HomeContent />
    </Suspense>
  );
}