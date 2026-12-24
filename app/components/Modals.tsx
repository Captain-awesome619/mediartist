"use client";

import { useEffect, useRef, useState } from "react";
import Modal from "react-modal";
import { AnimatePresence, motion } from "framer-motion";
import {
  FiArrowLeft,
  FiArrowRight,
  FiCheck,
  FiRefreshCw,
  FiShield,
  FiX,
} from "react-icons/fi";
import { surveySections } from "./data";
import {
  getCurrentUser,
  upsertWrapDetails,
  upsertWrapFeedback,
  type WrapFeedbackResponseItem,
} from "../lib/appwrite";
import { useGlobalContext } from "../context/globalprovider";
import { Oval } from "react-loader-spinner";
import { FiAlertCircle, FiCheckCircle } from "react-icons/fi";


export interface WrapProfileData {
  anonymous: boolean;
  role: string;
  city: string;
  state: string;
  gender: string;
  initials: string;
}

export interface SelectedSurveyQuestion {
  id: string;
  sectionId: string;
  sectionTitle: string;
  text: string;
}

export interface WrapSubmissionData {
  profile: WrapProfileData;
  questions: SelectedSurveyQuestion[];
  answers: Record<string, string>;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSubmit?: (data: WrapSubmissionData) => void;
  onNext?: (data: WrapProfileData) => void;
}

const KEYS = {
  questions: "wrapped_2026_selected_questions_v1",
  answers: "wrapped_2026_survey_answers_v1",
  profile: "wrapped_2026_profile_v1",
} as const;

const QUESTION_COUNT = 7;
const MAX_ANSWER_LENGTH = 20;
const EMPTY_PROFILE: WrapProfileData = {
  anonymous: false,
  role: "",
  city: "",
  state: "",
  gender: "",
  initials: "",
};

const roles = [
  "Doctor",
  "Nurse",
  "Medical Student",
  "Pharmacist",
  "Dentist",
  "Physiotherapist",
  "Laboratory Scientist",
  "Other",
];

const inputClass =
  "w-full rounded-xl border border-[#E2EBE4] bg-[#F7F9F5] px-4 py-3.5 text-sm text-[#183D35] outline-none transition focus:border-[#299B79] focus:ring-4 focus:ring-[#299B79]/10";
const labelClass = "mb-2 block text-xs font-bold text-[#183D35]";

const storage = {
  get: <T,>(key: string, fallback: T): T => {
    if (typeof window === "undefined") return fallback;
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  },
  set: (key: string, value: unknown) => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  },
  clearAll: () =>
    Object.values(KEYS).forEach((k) => {
      try {
        window.localStorage.removeItem(k);
      } catch {}
    }),
};

const pickBalancedQuestions = (
  count = QUESTION_COUNT
): SelectedSurveyQuestion[] => {
  const pool = [...surveySections.filter((s) => s.questions?.length)];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(count, pool.length)).map((section) => {
    const q =
      section.questions[Math.floor(Math.random() * section.questions.length)];
    return {
      id: q.id,
      sectionId: section.id,
      sectionTitle: section.title,
      text: q.text,
    };
  });
};

const readValidQuestions = (): SelectedSurveyQuestion[] | null => {
  const parsed = storage.get<unknown>(KEYS.questions, null);
  if (!Array.isArray(parsed) || parsed.length !== QUESTION_COUNT) return null;
  const sections = new Set<string>();
  for (const item of parsed) {
    if (!item || typeof item !== "object") return null;
    const q = item as SelectedSurveyQuestion;
    if (
      !q.id ||
      !q.sectionId ||
      !q.text ||
      typeof q.sectionTitle !== "string"
    ) {
      return null;
    }
    sections.add(q.sectionId);
  }
  return sections.size === QUESTION_COUNT
    ? (parsed as SelectedSurveyQuestion[])
    : null;
};

export default function WrapStepperModal({
  isOpen,
  onClose,
  onSubmit,
  onNext,
}: Props) {
  const { user, isLogged, loading: authLoading } = useGlobalContext();
  const [step, setStep] = useState<1 | 2>(1);
  const [form, setForm] = useState<WrapProfileData>(EMPTY_PROFILE);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [questions, setQuestions] = useState<SelectedSurveyQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [questionErrors, setQuestionErrors] = useState<Record<string, string>>(
    {}
  );
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isShuffling, setIsShuffling] = useState(false);
  const shuffleTimerRef = useRef<number | null>(null);

const [statusAlert, setStatusAlert] = useState<{
  type: "success" | "error";
  message: string;
} | null>(null);
const [isSuccessLoader, setIsSuccessLoader] = useState(false);





  useEffect(() => {
    const savedProfile = storage.get<Partial<WrapProfileData> | null>(
      KEYS.profile,
      null
    );
    if (savedProfile) setForm({ ...EMPTY_PROFILE, ...savedProfile });

    const savedQuestions = readValidQuestions();
    if (savedQuestions) setQuestions(savedQuestions);

    const savedAnswers = storage.get<Record<string, unknown>>(KEYS.answers, {});
    const capped: Record<string, string> = {};
    for (const [k, v] of Object.entries(savedAnswers)) {
      if (typeof v === "string") capped[k] = v.slice(0, MAX_ANSWER_LENGTH);
    }
    setAnswers(capped);

    return () => {
      if (shuffleTimerRef.current !== null)
        window.clearTimeout(shuffleTimerRef.current);
    };
  }, []);

  const persistQuestions = (next: SelectedSurveyQuestion[]) => {
    setQuestions(next);
    storage.set(KEYS.questions, next);
  };

  const updateProfile = (field: keyof WrapProfileData, value: string | boolean) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      storage.set(KEYS.profile, next);
      return next;
    });
    setErrors((prev) => ({ ...prev, [field]: "" }));
  };

  const updateAnswer = (id: string, value: string) => {
    const capped = value.slice(0, MAX_ANSWER_LENGTH);
    setSubmitError("");
    setQuestionErrors(({ [id]: _, ...rest }) => rest);
    setAnswers((prev) => {
      const next = { ...prev, [id]: capped };
      storage.set(KEYS.answers, next);
      return next;
    });
  };

  const handleShuffle = () => {
    setIsShuffling(true);
    setSubmitError("");
    setQuestionErrors({});
    persistQuestions(pickBalancedQuestions());
    if (shuffleTimerRef.current !== null)
      window.clearTimeout(shuffleTimerRef.current);
    shuffleTimerRef.current = window.setTimeout(
      () => setIsShuffling(false),
      350
    );
  };

  const normalizedProfile = (): WrapProfileData => ({
    ...form,
    city: form.city.trim(),
    state: form.state.trim(),
    initials: form.anonymous ? "" : form.initials.trim().toUpperCase(),
  });

  const handleNext = () => {
    const nextErrors: Record<string, string> = {};
    for (const field of ["role", "city", "state", "gender"] as const) {
      if (!form[field].trim()) nextErrors[field] = "This field is required.";
    }
    if (!form.anonymous && !form.initials.trim()) {
      nextErrors.initials = "Please enter your initials.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    const profile = normalizedProfile();
    storage.set(KEYS.profile, profile);

    const existing = readValidQuestions();
    if (existing) setQuestions(existing);
    else if (questions.length !== QUESTION_COUNT)
      persistQuestions(pickBalancedQuestions());

    onNext?.(profile);
    setStep(2);
  };

  const resolveUserDocId = async (): Promise<string | null> => {
    // GlobalContext can hold either the user-collection doc (has `accountid`)
    // or the fallback Appwrite Auth account object.
    if (user?.$id && (user.accountid || (user.email && !user.prefs))) {
      return user.$id;
    }
    const profileDoc = await getCurrentUser();
    return profileDoc?.$id ?? null;
  };

const handleSubmit = async () => {
    if (isSubmitting || authLoading) return;

    const activeQuestions =
      questions.length === QUESTION_COUNT
        ? questions
        : readValidQuestions() ?? pickBalancedQuestions();
    if (questions.length !== QUESTION_COUNT) persistQuestions(activeQuestions);

    const filteredAnswers = Object.fromEntries(
      activeQuestions.map((q) => [
        q.id,
        (answers[q.id] ?? "").slice(0, MAX_ANSWER_LENGTH).trim(),
      ])
    );

    const nextErrors: Record<string, string> = {};
    for (const q of activeQuestions) {
      if (!filteredAnswers[q.id])
        nextErrors[q.id] = "This question is required.";
    }
    setQuestionErrors(nextErrors);

    const missing = Object.keys(nextErrors).length;
    if (missing) {
      setSubmitError(
        missing === activeQuestions.length
          ? `Answer all ${activeQuestions.length} prompts before submitting.`
          : `Answer all ${activeQuestions.length} prompts before submitting (${missing} left).`
      );
      const firstMissing = activeQuestions.find((q) => nextErrors[q.id]);
      if (firstMissing) {
        document
          .getElementById(`q-card-${firstMissing.id}`)
          ?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }

    if (!isLogged && !user?.$id) {
      setSubmitError("Please sign in before submitting your Wrapped.");
      return;
    }

    const userDocId = await resolveUserDocId();
    if (!userDocId) {
      setSubmitError("Unable to find your user profile. Please sign in again.");
      return;
    }

    const profile = normalizedProfile();
    const responses: WrapFeedbackResponseItem[] = activeQuestions.map((q) => ({
      questionId: q.id,
      sectionId: q.sectionId,
      sectionTitle: q.sectionTitle,
      question: q.text,
      answer: filteredAnswers[q.id],
    }));

    setIsSubmitting(true);
    setSubmitError("");
    setStatusAlert(null);

    try {
      await upsertWrapDetails({
        userId: userDocId,
        anonymous: profile.anonymous,
        role: profile.role,
        city: profile.city,
        state: profile.state,
        gender: profile.gender,
        initials: profile.initials,
      });

      await upsertWrapFeedback({
        userId: userDocId,
        responses,
      });

      storage.set(KEYS.answers, filteredAnswers);
      setStatusAlert({
        type: "success",
        message: "Saved! Loading your 2026 Wrapped...",
      });
      setIsSuccessLoader(true);

      onSubmit?.({
        profile,
        questions: activeQuestions,
        answers: filteredAnswers,
      });

      storage.clearAll();
      window.setTimeout(() => {
        setIsSuccessLoader(false);
        setStatusAlert(null);
        onClose();
      }, 900);
    } catch (err) {
      console.error("Failed to save Wrapped submission:", err);
      const message = "Could not save your submission. Please try again.";
      setSubmitError(message);
      setStatusAlert({ type: "error", message });
    } finally {
      setIsSubmitting(false);
    }
  };
  const answeredCount = questions.filter((q) =>
    (answers[q.id] ?? "").trim()
  ).length;

  return (
    <Modal
      isOpen={isOpen}
      onRequestClose={onClose}
      ariaHideApp={false}
      bodyOpenClassName="modal-open"
      htmlOpenClassName="modal-open"
      overlayClassName="fixed inset-0 z-[100] flex items-center justify-center bg-[#0B241F]/70 backdrop-blur-sm p-4"
      className="max-h-[90vh] w-full max-w-xl overflow-y-auto outline-none scrollbar-none [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
    >
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="overflow-hidden rounded-4xl bg-white shadow-2xl"
      >
        <header className="relative bg-[#174E43] px-6 py-8 text-white sm:px-10">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="absolute right-6 top-6 rounded-full p-1.5 text-white/80 transition hover:bg-white/10 hover:text-white"
          >
            <FiX size={20} />
          </button>

          <p className="mb-4 text-[10px] font-bold tracking-[3px] text-[#A8E7C9]">
            YOUR 2026 WRAPPED · STEP 0{step}
          </p>

          {step === 1 ? (
            <>
              <h2 className="text-3xl font-extrabold">
                Let&apos;s get to know you
                <span className="text-[#A8E7C9]">.</span>
              </h2>
              <p className="mt-3 text-sm leading-6 text-white/60">
                A few details to make your healthcare year more personal.
              </p>
            </>
          ) : (
            <>
              <h2 className="text-3xl font-extrabold">
                Spill your 2026<span className="text-[#A8E7C9]">.</span>
              </h2>
              <p className="mt-3 text-sm leading-6 text-white/60">
                Answer honestly, no judgement — {answeredCount} of{" "}
                {questions.length || QUESTION_COUNT} done.
              </p>
            </>
          )}

          <div className="mt-7 flex gap-2">
            {[1, 2].map((barStep) => (
              <div
                key={barStep}
                className={`h-1.5 flex-1 rounded-full transition-colors ${
                  barStep <= step ? "bg-[#A8E7C9]" : "bg-white/20"
                }`}
              />
            ))}
          </div>
        </header>

        {step === 1 ? (
          <div className="space-y-6 px-6 py-8 sm:px-10">
            <div className="flex items-center justify-between rounded-2xl border border-[#DCEFE3] bg-[#F0F8F3] p-4">
              <div className="flex items-center gap-3">
                <FiShield className="text-[#299B79]" size={22} />
                <div>
                  <h3 className="text-sm font-bold text-[#183D35]">
                    Keep me anonymous
                  </h3>
                  <p className="mt-1 text-xs text-[#84938A]">
                    Hide my Details from my wrapped.
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={form.anonymous}
                onClick={() => updateProfile("anonymous", !form.anonymous)}
                className={`h-7 w-12 rounded-full p-1 transition cursor-pointer ${
                  form.anonymous ? "bg-[#299B79]" : "bg-gray-300"
                }`}
              >
                <span
                  className={`block h-5 w-5 rounded-full bg-white transition ${
                    form.anonymous ? "translate-x-5" : ""
                  }`}
                />
              </button>
            </div>

            <div>
              <label className={labelClass}>
                What&apos;s your professional role?
              </label>
              <select
                className={inputClass}
                value={form.role}
                onChange={(e) => updateProfile("role", e.target.value)}
              >
                <option value="">Select your role</option>
                {roles.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
              {errors.role && (
                <p className="mt-1 text-xs text-red-500">{errors.role}</p>
              )}
            </div>

            <div>
              <label className={labelClass}>Where are you based?</label>
              <div className="grid gap-3 sm:grid-cols-2">
                {(["city", "state"] as const).map((name) => (
                  <div key={name}>
                    <input
                      placeholder={name === "city" ? "City" : "State"}
                      className={inputClass}
                      value={form[name]}
                      onChange={(e) => updateProfile(name, e.target.value)}
                    />
                    {errors[name] && (
                      <p className="mt-1 text-xs text-red-500">
                        {errors[name]}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label className={labelClass}>How do you identify?</label>
              <select
                className={inputClass}
                value={form.gender}
                onChange={(e) => updateProfile("gender", e.target.value)}
              >
                <option value="">Select gender</option>
                {["Male", "Female", "Prefer not to say"].map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
              {errors.gender && (
                <p className="mt-1 text-xs text-red-500">{errors.gender}</p>
              )}
            </div>

            <AnimatePresence>
              {!form.anonymous && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <label className={labelClass}>Your initials</label>
                  <input
                    maxLength={4}
                    placeholder="e.g. TO"
                    value={form.initials}
                    onChange={(e) =>
                      updateProfile(
                        "initials",
                        e.target.value.replace(/[^a-z]/gi, "").toUpperCase()
                      )
                    }
                    className={`${inputClass} uppercase tracking-widest`}
                  />
                  {errors.initials && (
                    <p className="mt-1 text-xs text-red-500">
                      {errors.initials}
                    </p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex items-center justify-between border-t border-[#EDF1ED] pt-6">
              <p className="max-w-42.5 text-[10px] leading-5 text-[#A0AAA3]">
                Your information helps personalize your experience.
              </p>
              <button
                type="button"
                onClick={handleNext}
                className="group flex items-center gap-3 rounded-xl bg-[#174E43] px-6 py-4 text-sm font-bold text-white transition hover:-translate-y-1 hover:bg-[#216B59] cursor-pointer"
              >
                Next
                <FiArrowRight className="transition-transform group-hover:translate-x-1" />
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5 px-6 py-8 sm:px-10">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleShuffle}
                disabled={isSubmitting}
                title="Shuffle 7 questions (1 per section)"
                aria-label="Shuffle 7 questions"
                className="flex items-center gap-1.5 rounded-full border border-[#DCEFE3] bg-[#174E43] px-3.5 py-2 text-xs font-bold text-[#F0F8F3] transition hover:bg-[#DCEFE3] hover:text-[#174E43] cursor-pointer disabled:opacity-50"
              >
                <FiRefreshCw
                  size={13}
                  className={isShuffling ? "animate-spin" : ""}
                />
                Shuffle questions
              </button>
            </div>

            {questions.map((q, index) => {
              const hasError = Boolean(questionErrors[q.id]);
              const value = answers[q.id] ?? "";
              return (
                <div
                  key={q.id}
                  id={`q-card-${q.id}`}
                  className={`rounded-2xl border p-4 transition focus-within:border-[#299B79] focus-within:bg-[#F0F8F3] ${
                    hasError
                      ? "border-red-300 bg-red-50/40"
                      : "border-[#E2EBE4] bg-[#F7F9F5]"
                  }`}
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded-full bg-[#DCEFE3] px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-[#174E43]">
                      · {q.sectionTitle}
                    </span>
                    <span className="text-[11px] font-semibold text-[#84938A]">
                      #{index + 1}
                    </span>
                  </div>

                  <label htmlFor={`q-${q.id}`} className={labelClass}>
                    {q.text}
                  </label>
                  <textarea
                    id={`q-${q.id}`}
                    rows={2}
                    maxLength={MAX_ANSWER_LENGTH}
                    placeholder="Type your answer..."
                    aria-invalid={hasError}
                    value={value}
                    onChange={(e) => updateAnswer(q.id, e.target.value)}
                    className={`w-full resize-none rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#183D35] outline-none transition focus:border-[#299B79] focus:ring-4 focus:ring-[#299B79]/10 ${
                      hasError ? "border-red-400" : "border-[#E2EBE4]"
                    }`}
                  />
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    {hasError ? (
                      <p className="text-xs font-medium text-red-500">
                        {questionErrors[q.id]}
                      </p>
                    ) : (
                      <span className="text-[11px] text-[#84938A]">
                        Max {MAX_ANSWER_LENGTH} characters
                      </span>
                    )}
                    <span
                      className={`text-[11px] font-medium tabular-nums ${
                        value.length >= MAX_ANSWER_LENGTH
                          ? "text-[#174E43]"
                          : "text-[#84938A]"
                      }`}
                    >
                      {value.length}/{MAX_ANSWER_LENGTH}
                    </span>
                  </div>
                </div>
              );
            })}

            {submitError && (
              <p className="text-xs font-semibold text-red-500">
                {submitError}
              </p>
            )}

            <div className="flex items-center justify-between gap-3 border-t border-[#EDF1ED] pt-6">
              <button
                type="button"
                disabled={isSubmitting || authLoading}
                onClick={() => setStep(1)}
                className="flex items-center gap-2 rounded-xl border border-[#DCEFE3] bg-[#F0F8F3] px-5 py-3.5 text-sm font-bold text-[#174E43] transition hover:bg-[#DCEFE3] cursor-pointer disabled:opacity-50"
              >
                <FiArrowLeft />
                Back
              </button>
              <button
                type="button"
                disabled={isSubmitting || authLoading}
                onClick={handleSubmit}
                className="group flex items-center gap-2.5 rounded-xl bg-[#174E43] px-6 py-4 text-sm font-bold text-white transition hover:-translate-y-1 hover:bg-[#216B59] cursor-pointer disabled:opacity-60"
              >
                {authLoading ? "Loading..." : isSubmitting ? "Saving..." : "Submit"}
                <FiCheck className="transition-transform group-hover:scale-110" />
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </Modal>
  );
}