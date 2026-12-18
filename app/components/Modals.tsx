"use client";

import { useState } from "react";
import Modal from "react-modal";
import { AnimatePresence, motion } from "framer-motion";
import { FiArrowRight, FiShield, FiX } from "react-icons/fi";

export interface WrapProfileData {
  anonymous: boolean;
  role: string;
  city: string;
  state: string;
  gender: string;
  initials: string;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onNext: (data: WrapProfileData) => void;
}

const roles = [
  "Doctor", "Nurse", "Medical Student", "Pharmacist",
  "Dentist", "Physiotherapist", "Laboratory Scientist", "Other",
];

const fields = [
  { name: "city", placeholder: "City" },
  { name: "state", placeholder: "State" },
] as const;

const inputClass =
  "w-full rounded-xl border border-[#E2EBE4] bg-[#F7F9F5] px-4 py-3.5 text-sm text-[#183D35] outline-none focus:border-[#299B79] focus:ring-4 focus:ring-[#299B79]/10";

export default function WrapStepperModal({ isOpen, onClose, onNext }: Props) {
  const [form, setForm] = useState<WrapProfileData>({
    anonymous: false,
    role: "",
    city: "",
    state: "",
    gender: "",
    initials: "",
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  const update = (field: keyof WrapProfileData, value: string | boolean) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: "" }));
  };

  const handleNext = () => {
    const required = ["role", "city", "state", "gender"];
    const newErrors: Record<string, string> = {};

    required.forEach((field) => {
      if (!form[field as keyof WrapProfileData]) {
        newErrors[field] = "This field is required.";
      }
    });

    if (!form.anonymous && !form.initials.trim()) {
      newErrors.initials = "Please enter your initials.";
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length) return;

    onNext({
      ...form,
      initials: form.anonymous ? "" : form.initials.toUpperCase(),
    });
  };

  const label = "mb-2 block text-xs font-bold text-[#183D35]";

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
          <button onClick={onClose} className="absolute right-6 top-6">
            <FiX size={20} />
          </button>

          <p className="mb-4 text-[10px] font-bold tracking-[3px] text-[#A8E7C9]">
            YOUR 2026 WRAPPED · STEP 01
          </p>

          <h2 className="text-3xl font-extrabold">
            Let's get to know you<span className="text-[#A8E7C9]">.</span>
          </h2>

          <p className="mt-3 text-sm leading-6 text-white/60">
            A few details to make your healthcare year more personal.
          </p>

          <div className="mt-7 flex gap-2">
            {[1, 2, 3].map((step) => (
              <div
                key={step}
                className={`h-1.5 flex-1 rounded-full ${
                  step === 1 ? "bg-[#A8E7C9]" : "bg-white/20"
                }`}
              />
            ))}
          </div>
        </header>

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
              className={`h-7 w-12 rounded-full p-1 transition ${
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
            {errors.role && <p className="mt-1 text-xs text-red-500">{errors.role}</p>}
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
            {errors.gender && <p className="mt-1 text-xs text-red-500">{errors.gender}</p>}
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
                    update("initials", e.target.value.replace(/[^a-z]/gi, "").toUpperCase())
                  }
                  className={`${inputClass} uppercase tracking-widest`}
                />
                {errors.initials && (
                  <p className="mt-1 text-xs text-red-500">{errors.initials}</p>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* NEXT */}
          <div className="flex items-center justify-between border-t border-[#EDF1ED] pt-6">
            <p className="max-w-[170px] text-[10px] leading-5 text-[#A0AAA3]">
              Your information helps personalize your experience.
            </p>

            <button
              onClick={handleNext}
              className="group flex items-center gap-3 rounded-xl bg-[#174E43] px-6 py-4 text-sm font-bold text-white transition hover:-translate-y-1 hover:bg-[#216B59]"
            >
              Next
              <FiArrowRight className="transition-transform group-hover:translate-x-1" />
            </button>
          </div>
        </div>
      </motion.div>
    </Modal>
  );
}