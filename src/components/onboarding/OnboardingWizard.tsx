"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  ImagePlus,
  Loader2,
  Plus,
  Sparkles,
  Table2,
  Trash2,
  Upload,
} from "lucide-react";
import { useAcademicStore } from "@/context/AcademicContext";
import { emptyParsedCourse } from "@/lib/onboarding-courses";
import type { ParsedScheduleCourse } from "@/lib/gemini/schedule-parse";
import type { Course } from "@/types/academic";

const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

type InputTab = "image" | "text";
type WizardStep = "input" | "review";

const PROGRESS_STEPS = [
  "Reading your schedule…",
  "Extracting courses with Gemini…",
  "Building your preview…",
];

export function OnboardingWizard() {
  const router = useRouter();
  const { setCourses } = useAcademicStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<InputTab>("image");
  const [step, setStep] = useState<WizardStep>("input");
  const [university, setUniversity] = useState("The University of Texas at Dallas");
  const [major, setMajor] = useState("");
  const [text, setText] = useState("");
  const [imageName, setImageName] = useState("");
  const [imageBase64, setImageBase64] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [progressIndex, setProgressIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [courses, setParsedCourses] = useState<ParsedScheduleCourse[]>([]);

  useEffect(() => {
    if (!analyzing) {
      setProgressIndex(0);
      return;
    }
    const id = window.setInterval(() => {
      setProgressIndex((i) => (i + 1) % PROGRESS_STEPS.length);
    }, 1400);
    return () => window.clearInterval(id);
  }, [analyzing]);

  const readFile = useCallback((file: File) => {
    if (!file.type.startsWith("image/")) {
      setError("Please upload a PNG, JPG, or WEBP screenshot.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError("Image must be under 8 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setImageBase64(String(reader.result ?? ""));
      setImageName(file.name);
      setError(null);
    };
    reader.readAsDataURL(file);
  }, []);

  const analyze = async () => {
    if (tab === "text" && !text.trim()) {
      setError("Paste your schedule text first.");
      return;
    }
    if (tab === "image" && !imageBase64) {
      setError("Upload a schedule screenshot first.");
      return;
    }

    setAnalyzing(true);
    setError(null);

    try {
      const response = await fetch("/api/schedule/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: tab === "text" ? text : undefined,
          imageBase64: tab === "image" ? imageBase64 : undefined,
          university,
          major,
        }),
      });
      const data = (await response.json()) as {
        courses?: ParsedScheduleCourse[];
        error?: string;
      };
      if (!response.ok) {
        throw new Error(data.error || "Could not parse schedule");
      }
      const parsed = data.courses ?? [];
      if (parsed.length === 0) {
        throw new Error("No courses were found. Try a clearer screenshot or paste the table text.");
      }
      setParsedCourses(parsed);
      setStep("review");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Parse failed");
    } finally {
      setAnalyzing(false);
    }
  };

  const updateCourse = (index: number, patch: Partial<ParsedScheduleCourse>) => {
    setParsedCourses((prev) =>
      prev.map((course, i) => (i === index ? { ...course, ...patch } : course))
    );
  };

  const toggleDay = (index: number, day: string) => {
    setParsedCourses((prev) =>
      prev.map((course, i) => {
        if (i !== index) return course;
        const has = course.daysOfWeek.includes(day);
        return {
          ...course,
          daysOfWeek: has
            ? course.daysOfWeek.filter((d) => d !== day)
            : [...course.daysOfWeek, day],
        };
      })
    );
  };

  const confirm = async () => {
    if (courses.length === 0) {
      setError("Add at least one course.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/onboarding/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courses, university, major }),
      });
      const data = (await response.json()) as {
        courses?: Course[];
        error?: string;
      };
      if (!response.ok) {
        throw new Error(data.error || "Could not save onboarding");
      }
      if (data.courses) {
        setCourses(data.courses);
      }
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 pb-28 sm:px-6 sm:py-12">
      <div className="glass space-y-8 rounded-2xl p-5 sm:p-8">
        <header className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-zinc-500">
            Onboarding
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">
            Welcome to Syllabex — Let&apos;s build your custom academic dashboard.
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-zinc-400">
            Upload a screenshot or paste your class table. Gemini will extract
            every course so you can verify it, then launch the dashboard.
          </p>
        </header>

        {step === "input" ? (
          <div className="space-y-6">
            <div className="flex gap-1 rounded-xl border border-white/5 bg-white/[0.02] p-1">
              <TabButton
                active={tab === "image"}
                onClick={() => setTab("image")}
                icon={<ImagePlus className="size-4" />}
                label="Upload Screenshot"
              />
              <TabButton
                active={tab === "text"}
                onClick={() => setTab("text")}
                icon={<Table2 className="size-4" />}
                label="Paste Text / Table"
              />
            </div>

            {tab === "image" ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  const file = e.dataTransfer.files[0];
                  if (file) readFile(file);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`flex min-h-48 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-10 text-center transition-colors ${
                  dragOver
                    ? "border-violet-400/50 bg-violet-500/10"
                    : "border-white/10 bg-black/20 hover:border-white/20"
                }`}
              >
                <Upload className="size-8 text-zinc-500" />
                <p className="mt-3 text-sm font-medium text-zinc-200">
                  Drag and drop a schedule screenshot
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  PNG, JPG, or WEBP · up to 8 MB
                </p>
                {imageName && (
                  <p className="mt-3 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-xs text-emerald-300">
                    {imageName}
                  </p>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) readFile(file);
                  }}
                />
              </div>
            ) : (
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Paste your class registration table or schedule text here…"
                rows={10}
                className="focus-ring w-full resize-y rounded-2xl border border-white/10 bg-black/20 px-4 py-3 font-mono text-sm leading-relaxed text-zinc-200 placeholder:text-zinc-600"
              />
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label="University (optional)"
                value={university}
                onChange={setUniversity}
                placeholder="University name"
              />
              <Field
                label="Major (optional)"
                value={major}
                onChange={setMajor}
                placeholder="e.g. Electrical Engineering"
              />
            </div>

            <button
              type="button"
              onClick={analyze}
              disabled={analyzing}
              className="focus-ring inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-white/10 px-5 py-3 text-sm font-medium text-zinc-100 transition-colors hover:bg-white/15 disabled:opacity-50 sm:w-auto"
            >
              {analyzing ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  {PROGRESS_STEPS[progressIndex]}
                </>
              ) : (
                <>
                  <Sparkles className="size-4 text-violet-300" />
                  Analyze &amp; Build Schedule
                </>
              )}
            </button>
            {analyzing && (
              <div className="h-1 overflow-hidden rounded-full bg-white/5">
                <div className="h-full w-1/3 animate-pulse rounded-full bg-violet-400/70" />
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-medium text-zinc-100">
                  Verify your courses
                </h2>
                <p className="text-xs text-zinc-500">
                  Edit anything that looks off before launching the dashboard.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStep("input")}
                className="focus-ring text-sm text-zinc-500 hover:text-zinc-300"
              >
                Back to input
              </button>
            </div>

            <div className="space-y-3">
              {courses.map((course, index) => (
                <article
                  key={index}
                  className="rounded-xl border border-white/5 bg-white/[0.02] p-4"
                >
                  <div className="grid gap-3 sm:grid-cols-2">
                    <MiniField
                      label="Code"
                      value={course.code}
                      onChange={(v) => updateCourse(index, { code: v })}
                    />
                    <MiniField
                      label="Title"
                      value={course.title}
                      onChange={(v) => updateCourse(index, { title: v })}
                    />
                    <MiniField
                      label="Building"
                      value={course.building}
                      onChange={(v) => updateCourse(index, { building: v })}
                    />
                    <MiniField
                      label="Room"
                      value={course.room}
                      onChange={(v) => updateCourse(index, { room: v })}
                    />
                    <MiniField
                      label="Start"
                      value={course.startTime}
                      onChange={(v) => updateCourse(index, { startTime: v })}
                    />
                    <MiniField
                      label="End"
                      value={course.endTime}
                      onChange={(v) => updateCourse(index, { endTime: v })}
                    />
                  </div>
                  <div className="mt-3">
                    <p className="mb-2 text-[11px] uppercase tracking-wider text-zinc-500">
                      Days
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {DAYS.map((day) => {
                        const active = course.daysOfWeek.includes(day);
                        return (
                          <button
                            key={day}
                            type="button"
                            onClick={() => toggleDay(index, day)}
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-medium ${
                              active
                                ? "bg-white/15 text-zinc-100"
                                : "bg-white/5 text-zinc-500"
                            }`}
                          >
                            {day.slice(0, 3)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="mt-3 flex items-end gap-3">
                    <div className="min-w-0 flex-1">
                      <MiniField
                        label="Notes"
                        value={course.routeNotes ?? ""}
                        onChange={(v) => updateCourse(index, { routeNotes: v })}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setParsedCourses((prev) =>
                          prev.filter((_, i) => i !== index)
                        )
                      }
                      className="focus-ring mb-0.5 rounded-lg p-2 text-zinc-500 hover:bg-rose-500/10 hover:text-rose-400"
                      aria-label="Delete course"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </article>
              ))}
            </div>

            <button
              type="button"
              onClick={() =>
                setParsedCourses((prev) => [...prev, emptyParsedCourse()])
              }
              className="focus-ring inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-zinc-200"
            >
              <Plus className="size-4" />
              Add a missing course
            </button>

            <button
              type="button"
              onClick={confirm}
              disabled={saving}
              className="focus-ring inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500/15 px-5 py-3 text-sm font-medium text-emerald-200 transition-colors hover:bg-emerald-500/20 disabled:opacity-50 sm:w-auto"
            >
              {saving ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Saving…
                </>
              ) : (
                <>
                  <Check className="size-4" />
                  Confirm &amp; Launch Dashboard
                </>
              )}
            </button>
          </div>
        )}

        {error && <p className="text-sm text-rose-400">{error}</p>}
      </div>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`focus-ring flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${
        active ? "bg-white/10 text-zinc-100" : "text-zinc-500 hover:text-zinc-300"
      }`}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
      <span className="sm:hidden">{label.split(" ")[0]}</span>
    </button>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-medium uppercase tracking-wider text-zinc-500">
        {label}
      </span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="focus-ring w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-600"
      />
    </label>
  );
}

function MiniField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] uppercase tracking-wider text-zinc-500">
        {label}
      </span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="focus-ring w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm text-zinc-200"
      />
    </label>
  );
}
