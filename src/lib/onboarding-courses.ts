import type { Course, DayOfWeek } from "@/types/academic";
import type { ParsedScheduleCourse } from "@/lib/gemini/schedule-parse";

const DAY_NAME_TO_CODE: Record<string, DayOfWeek> = {
  monday: "M",
  tuesday: "T",
  wednesday: "W",
  thursday: "R",
  friday: "F",
  saturday: "S",
  sunday: "U",
  m: "M",
  t: "T",
  w: "W",
  r: "R",
  f: "F",
  s: "S",
  u: "U",
};

const COURSE_COLORS = [
  "#38bdf8",
  "#a78bfa",
  "#22d3ee",
  "#34d399",
  "#fbbf24",
  "#f87171",
  "#fb7185",
  "#c4b5fd",
];

export function toDayCodes(days: string[]): DayOfWeek[] {
  const codes = days
    .map((day) => DAY_NAME_TO_CODE[day.trim().toLowerCase()])
    .filter((day): day is DayOfWeek => Boolean(day));
  return [...new Set(codes)];
}

export function parseDisplayTimeTo24h(value: string): string {
  const trimmed = value.trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) {
    if (/^\d{1,2}:\d{2}$/.test(trimmed)) {
      const [h, m] = trimmed.split(":");
      return `${h.padStart(2, "0")}:${m}`;
    }
    return "12:00";
  }
  let hour = Number(match[1]);
  const minute = match[2];
  const period = match[3].toUpperCase();
  if (period === "AM") {
    if (hour === 12) hour = 0;
  } else if (hour !== 12) {
    hour += 12;
  }
  return `${String(hour).padStart(2, "0")}:${minute}`;
}

export function parsedCoursesToDashboard(
  courses: ParsedScheduleCourse[]
): Course[] {
  return courses.map((course, index) => ({
    id: `course-${index + 1}-${course.code.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    code: course.code.trim() || "TBA",
    title: course.title.trim() || "Untitled course",
    building: course.building.trim() || "TBA",
    room: course.room.trim() || "TBA",
    daysOfWeek: toDayCodes(course.daysOfWeek),
    startTime: parseDisplayTimeTo24h(course.startTime),
    endTime: parseDisplayTimeTo24h(course.endTime),
    routeNotes: course.routeNotes?.trim() || "",
    color: COURSE_COLORS[index % COURSE_COLORS.length],
  }));
}

export function emptyParsedCourse(): ParsedScheduleCourse {
  return {
    code: "",
    title: "",
    building: "",
    room: "",
    daysOfWeek: ["Monday"],
    startTime: "12:00 PM",
    endTime: "12:50 PM",
    routeNotes: "",
  };
}
