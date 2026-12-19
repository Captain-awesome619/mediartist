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
  /** Called when the user submits Step 02 (or optional onNext for compatibility) */
  onSubmit?: (data: WrapSubmissionData) => void;
  onNext?: (data: WrapProfileData) => void;
}

const QUESTIONS_STORAGE_KEY = "wrapped_2026_selected_questions_v1";
const ANSWERS_STORAGE_KEY = "wrapped_2026_survey_answers_v1";
const PROFILE_STORAGE_KEY = "wrapped_2026_profile_v1";
const QUESTION_COUNT = 7;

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

const fields = [
  { name: "city", placeholder: "City" },
  { name: "state", placeholder: "State" },
] as const;

const inputClass =
  "w-full rounded-xl border border-[#E2EBE4] bg-[#F7F9F5] px-4 py-3.5 text-sm text-[#183D35] outline-none transition focus:border-[#299B79] focus:ring-4 focus:ring-[#299B79]/10";

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function safeSetLocalStorage(key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore QuotaExceededError / SecurityError in private browsing or restricted contexts
  }
}

function safeRemoveLocalStorage(key: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage access errors
  }
}

/**
 * Picks 7 questions across sections A-I with a strict max of 1 per section
 * (so 2 of the 9 sections receive no question).
 */
function pickBalancedQuestions(count = QUESTION_COUNT): SelectedSurveyQuestion[] {
  const nonEmptySections = surveySections.filter(
    (section) => Array.isArray(section.questions) && section.questions.length > 0
  );
  const chosenSections = shuffleArray(nonEmptySections).slice(
    0,
    Math.min(count, nonEmptySections.length)
  );

  return chosenSections.map((section) => {
    const randomQuestion =
      section.questions[Math.floor(Math.random() * section.questions.length)];
    return {
      id: randomQuestion.id,
      sectionId: section.id,
      sectionTitle: section.title,
      text: randomQuestion.text,
    };
  });
}

function isValidStoredQuestion(item: unknown): item is SelectedSurveyQuestion {
  if (!item || typeof item !== "object") return false;
  const candidate = item as Record<string, unknown>;
  return (
    typeof candidate.id === "string" &&
    candidate.id.length > 0 &&
    typeof candidate.sectionId === "string" &&
    candidate.sectionId.length > 0 &&
    typeof candidate.sectionTitle === "string" &&
    typeof candidate.text === "string" &&
    candidate.text.length > 0
  );
}

function readStoredQuestions(): SelectedSurveyQuestion[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(QUESTIONS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length !== QUESTION_COUNT) return null;
    if (!parsed.every(isValidStoredQuestion)) return null;

    // Validate uniqueness of sectionId so stale/corrupt storage can't break the rule
    const uniqueSections = new Set(parsed.map((q) => q.sectionId));
    if (uniqueSections.size !== parsed.length) return null;

    return parsed;
  } catch {
    return null;
  }
}

function readStoredAnswers(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(ANSWERS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }

    const sanitized: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === "string") {
        sanitized[key] = value;
      }
    }
    return sanitized;
  } catch {
    return {};
  }
}

function readStoredProfile(): WrapProfileData | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WrapProfileData>;
    if (!parsed || typeof parsed !== "object") return null;

    return {
      anonymous: Boolean(parsed.anonymous),
      role: typeof parsed.role === "string" ? parsed.role : "",
      city: typeof parsed.city === "string" ? parsed.city : "",
      state: typeof parsed.state === "string" ? parsed.state : "",
      gender: typeof parsed.gender === "string" ? parsed.gender : "",
      initials: typeof parsed.initials === "string" ? parsed.initials : "",
    };
  } catch {
    return null;
  }
}

export default function WrapStepperModal({
  isOpen,
  onClose,
  onSubmit,
  onNext,
}: Props) {
  const [step, setStep] = useState<1 | 2>(1);
  const [form, setForm] = useState<WrapProfileData>({
    anonymous: false,
    role: "",
    city: "",
    state: "",
    gender: "",
    initials: "",
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [questions, setQuestions] = useState<SelectedSurveyQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [questionErrors, setQuestionErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState("");
  const [isShuffling, setIsShuffling] = useState(false);
  const shuffleTimerRef = useRef<number | null>(null);

  // Hydrate saved profile, questions, and answers once on mount
  useEffect(() => {
    setAnswers(readStoredAnswers());
    const savedQuestions = readStoredQuestions();
    if (savedQuestions) {
      setQuestions(savedQuestions);
    }
    const savedProfile = readStoredProfile();
    if (savedProfile) {
      setForm(savedProfile);
    }
  }, []);

  // Clean up shuffle animation timer on unmount
  useEffect(() => {
    return () => {
      if (shuffleTimerRef.current !== null) {
        window.clearTimeout(shuffleTimerRef.current);
      }
    };
  }, []);

  const persistQuestions = (nextQuestions: SelectedSurveyQuestion[]) => {
    setQuestions(nextQuestions);
    safeSetLocalStorage(QUESTIONS_STORAGE_KEY, JSON.stringify(nextQuestions));
  };

  const update = (field: keyof WrapProfileData, value: string | boolean) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      safeSetLocalStorage(PROFILE_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
    setErrors((prev) => ({ ...prev, [field]: "" }));
  };

  const updateAnswer = (questionId: string, value: string) => {
    setSubmitError("");
    setQuestionErrors((prev) => {
      if (!prev[questionId]) return prev;
      const next = { ...prev };
      delete next[questionId];
      return next;
    });
    setAnswers((prev) => {
      const next = { ...prev, [questionId]: value };
      safeSetLocalStorage(ANSWERS_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  };

  const handleShuffle = () => {
    setIsShuffling(true);
    setSubmitError("");
    setQuestionErrors({});
    const nextQuestions = pickBalancedQuestions(QUESTION_COUNT);
    persistQuestions(nextQuestions);

    if (shuffleTimerRef.current !== null) {
      window.clearTimeout(shuffleTimerRef.current);
    }
    shuffleTimerRef.current = window.setTimeout(() => {
      setIsShuffling(false);
      shuffleTimerRef.current = null;
    }, 350);
  };

  const handleNext = () => {
    const required: Array<"role" | "city" | "state" | "gender"> = [
      "role",
      "city",
      "state",
      "gender",
    ];
    const newErrors: Record<string, string> = {};

    required.forEach((field) => {
      if (!form[field].trim()) {
        newErrors[field] = "This field is required.";
      }
    });

    if (!form.anonymous && !form.initials.trim()) {
      newErrors.initials = "Please enter your initials.";
    }

    setErrors(newErrors);
    if (Object.keys(newErrors).length) return;

    const normalizedProfile: WrapProfileData = {
      ...form,
      city: form.city.trim(),
      state: form.state.trim(),
      initials: form.anonymous ? "" : form.initials.trim().toUpperCase(),
    };

    safeSetLocalStorage(PROFILE_STORAGE_KEY, JSON.stringify(normalizedProfile));

    // Reuse existing localStorage set if present; otherwise generate once and persist
    const existing = readStoredQuestions();
    if (existing) {
      setQuestions(existing);
    } else if (questions.length !== QUESTION_COUNT) {
      persistQuestions(pickBalancedQuestions(QUESTION_COUNT));
    }

    onNext?.(normalizedProfile);
    setStep(2);
  };

  const handleSubmit = () => {
    const activeQuestions =
      questions.length === QUESTION_COUNT
        ? questions
        : readStoredQuestions() ?? pickBalancedQuestions(QUESTION_COUNT);

    if (questions.length !== QUESTION_COUNT) {
      persistQuestions(activeQuestions);
    }

    // Filter answers to only active questions so shuffled/orphaned IDs are never sent
    const filteredAnswers = Object.fromEntries(
      activeQuestions.map((q) => [q.id, (answers[q.id] ?? "").trim()])
    );

    const nextQuestionErrors: Record<string, string> = {};
    let firstMissingId: string | null = null;

    for (const q of activeQuestions) {
      if (!filteredAnswers[q.id]) {
        nextQuestionErrors[q.id] = "This question is required.";
        if (!firstMissingId) firstMissingId = q.id;
      }
    }

    setQuestionErrors(nextQuestionErrors);

    const missingCount = Object.keys(nextQuestionErrors).length;
    if (missingCount > 0) {
      setSubmitError(
        missingCount === activeQuestions.length
          ? `Answer all ${activeQuestions.length} prompts before submitting.`
          : `Answer all ${activeQuestions.length} prompts before submitting (${missingCount} left).`
      );
      if (firstMissingId) {
        document
          .getElementById(`q-${firstMissingId}`)
          ?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }

    setSubmitError("");

    const payload: WrapSubmissionData = {
      profile: {
        ...form,
        city: form.city.trim(),
        state: form.state.trim(),
        initials: form.anonymous ? "" : form.initials.trim().toUpperCase(),
      },
      questions: activeQuestions,
      answers: filteredAnswers,
    };

    // Keep persisted answers aligned with the active questions, then clear on submit
    safeSetLocalStorage(ANSWERS_STORAGE_KEY, JSON.stringify(filteredAnswers));
    onSubmit?.(payload);
    safeRemoveLocalStorage(QUESTIONS_STORAGE_KEY);
    safeRemoveLocalStorage(ANSWERS_STORAGE_KEY);
    safeRemoveLocalStorage(PROFILE_STORAGE_KEY);
  };

  const label = "mb-2 block text-xs font-bold text-[#183D35]";
  const answeredCount = questions.filter(
    (q) => (answers[q.id] ?? "").trim().length > 0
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
         

          <p className="mb-4 text-[10px] font-bold tracking-[3px] text-[#A8E7C9]">
            {step === 1
              ? "YOUR 2026 WRAPPED · STEP 01"
              : "YOUR 2026 WRAPPED · STEP 02"}
          </p>

          {step === 1 ? (
            <>
              <h2 className="text-3xl font-extrabold">
                Let's get to know you<span className="text-[#A8E7C9]">.</span>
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
            {[1, 2, 3].map((barStep) => (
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
            {/* ANONYMOUS */}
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
                onClick={() => update("anonymous", !form.anonymous)}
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

            {/* ROLE */}
            <div>
              <label className={label}>What's your professional role?</label>
              <select
                className={inputClass}
                value={form.role}
                onChange={(e) => update("role", e.target.value)}
              >
                <option value="">Select your role</option>
                {roles.map((role) => (
                  <option key={role}>{role}</option>
                ))}
              </select>
              {errors.role && (
                <p className="mt-1 text-xs text-red-500">{errors.role}</p>
              )}
            </div>

            {/* LOCATION */}
            <div>
              <label className={label}>Where are you based?</label>
              <div className="grid gap-3 sm:grid-cols-2">
                {fields.map(({ name, placeholder }) => (
                  <div key={name}>
                    <input
                      placeholder={placeholder}
                      className={inputClass}
                      value={form[name]}
                      onChange={(e) => update(name, e.target.value)}
                    />
                    {errors[name] && (
                      <p className="mt-1 text-xs text-red-500">{errors[name]}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* GENDER */}
            <div>
              <label className={label}>How do you identify?</label>
              <select
                className={inputClass}
                value={form.gender}
                onChange={(e) => update("gender", e.target.value)}
              >
                <option value="">Select gender</option>
                {["Male", "Female", "Prefer not to say"].map((gender) => (
                  <option key={gender}>{gender}</option>
                ))}
              </select>
              {errors.gender && (
                <p className="mt-1 text-xs text-red-500">{errors.gender}</p>
              )}
            </div>

            {/* INITIALS */}
            <AnimatePresence>
              {!form.anonymous && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <label className={label}>Your initials</label>
                  <input
                    maxLength={4}
                    placeholder="e.g. TO"
                    value={form.initials}
                    onChange={(e) =>
                      update(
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

            {/* NEXT */}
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
                title="Shuffle 7 questions (1 per section)"
                aria-label="Shuffle 7 questions"
                className="flex items-center gap-1.5 rounded-full border border-[#DCEFE3]  bg-[#174E43] px-3.5 py-2  text-xs font-bold text-[#F0F8F3] transition hover:bg-[#DCEFE3] cursor-pointer"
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
              return (
                <div
                  key={q.id}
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

                  <label htmlFor={`q-${q.id}`} className={label}>
                    {q.text}
                  </label>

                  <textarea
                    id={`q-${q.id}`}
                    rows={2}
                    placeholder="Type your answer..."
                    aria-invalid={hasError}
                    value={answers[q.id] ?? ""}
                    onChange={(e) => updateAnswer(q.id, e.target.value)}
                    className={`w-full resize-none rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#183D35] outline-none transition focus:border-[#299B79] focus:ring-4 focus:ring-[#299B79]/10 ${
                      hasError ? "border-red-400" : "border-[#E2EBE4]"
                    }`}
                  />
                  {hasError && (
                    <p className="mt-1.5 text-xs font-medium text-red-500">
                      {questionErrors[q.id]}
                    </p>
                  )}
                </div>
              );
            })}

            {submitError && (
              <p className="text-xs font-semibold text-red-500">{submitError}</p>
            )}

            {/* BACK & SUBMIT */}
            <div className="flex items-center justify-between gap-3 border-t border-[#EDF1ED] pt-6">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="flex items-center gap-2 rounded-xl border border-[#DCEFE3] bg-[#F0F8F3] px-5 py-3.5 text-sm font-bold text-[#174E43] transition hover:bg-[#DCEFE3] cursor-pointer"
              >
                <FiArrowLeft />
                Back
              </button>

              <button
                type="button"
                onClick={handleSubmit}
                className="group flex items-center gap-2.5 rounded-xl bg-[#174E43] px-6 py-4 text-sm font-bold text-white transition hover:-translate-y-1 hover:bg-[#216B59] cursor-pointer"
              >
                Submit
                <FiCheck className="transition-transform group-hover:scale-110" />
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </Modal>
  );
}