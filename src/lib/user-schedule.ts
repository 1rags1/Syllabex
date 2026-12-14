import { toDayCodes } from "@/lib/onboarding-courses";
import { isSupabaseConfigured, supabase } from "@/lib/supabaseClient";
import type { ClassCheckIn, Course, DayOfWeek } from "@/types/academic";

type CourseRow = {
  id?: string;
  user_id?: string;
  code?: string;
  title?: string;
  building?: string | null;
  room?: string | null;
  days_of_week?: unknown;
  start_time?: string | null;
  end_time?: string | null;
  route_notes?: string | null;
  color?: string | null;
};

type CheckInRow = {
  id?: string;
  user_id?: string;
  course_id?: string;
  session_date?: string;
  attended?: boolean | null;
  mood?: number | null;
  energy_rating?: number | null;
  quick_notes?: string | null;
};

function toHHMM(value: unknown): string {
  const raw = String(value ?? "12:00");
  const match = raw.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return "12:00";
  return `${match[1].padStart(2, "0")}:${match[2]}`;
}

function toDaysOfWeek(value: unknown): DayOfWeek[] {
  if (Array.isArray(value)) {
    return toDayCodes(value.map((day) => String(day)));
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (Array.isArray(parsed)) {
        return toDayCodes(parsed.map((day) => String(day)));
      }
    } catch {
      /* comma / space separated */
    }
    return toDayCodes(trimmed.split(/[,\s]+/).filter(Boolean));
  }
  return [];
}

export function mapCourseRow(row: CourseRow): Course {
  return {
    id: String(row.id ?? ""),
    code: row.code?.trim() || "TBA",
    title: row.title?.trim() || "Untitled course",
    building: row.building?.trim() || "TBA",
    room: row.room?.trim() || "TBA",
    daysOfWeek: toDaysOfWeek(row.days_of_week),
    startTime: toHHMM(row.start_time),
    endTime: toHHMM(row.end_time),
    routeNotes: row.route_notes?.trim() || "",
    color: row.color ?? undefined,
  };
}

export function mapCheckInRow(row: CheckInRow): ClassCheckIn {
  const courseId = String(row.course_id ?? "");
  const date = String(row.session_date ?? "");
  return {
    id: String(row.id ?? `checkin-${courseId}-${date}`),
    courseId,
    date,
    attended: Boolean(row.attended),
    mood: row.mood ?? 3,
    energyRating: row.energy_rating ?? 3,
    quickNotes: row.quick_notes ?? "",
  };
}

export async function getUserCourses(userId: string): Promise<Course[]> {
  if (!isSupabaseConfigured()) return [];

  const { data, error } = await supabase
    .from("courses")
    .select(
      "id, user_id, code, title, building, room, days_of_week, start_time, end_time, route_notes, color"
    )
    .eq("user_id", userId);

  if (error) {
    throw new Error(`Failed to load courses: ${error.message}`);
  }

  return (data ?? [])
    .map((row) => mapCourseRow(row as CourseRow))
    .filter((course) => course.id);
}

export async function getUserCheckIns(userId: string): Promise<ClassCheckIn[]> {
  if (!isSupabaseConfigured()) return [];

  const { data, error } = await supabase
    .from("check_ins")
    .select("id, user_id, course_id, session_date, attended")
    .eq("user_id", userId);

  if (error) {
    console.error("[check_ins]", error.message);
    return [];
  }

  return (data ?? []).map((row) => mapCheckInRow(row as CheckInRow));
}

export async function upsertUserCheckIn(options: {
  userId: string;
  courseId: string;
  sessionDate: string;
  attended: boolean;
  quickNotes?: string;
}): Promise<ClassCheckIn> {
  if (!isSupabaseConfigured()) {
    return {
      id: `checkin-${options.courseId}-${options.sessionDate}`,
      courseId: options.courseId,
      date: options.sessionDate,
      attended: options.attended,
      mood: 3,
      energyRating: 3,
      quickNotes: options.quickNotes ?? "",
    };
  }

  const { data: owned, error: courseError } = await supabase
    .from("courses")
    .select("id")
    .eq("id", options.courseId)
    .eq("user_id", options.userId)
    .maybeSingle();

  if (courseError) {
    throw new Error(`Failed to verify course: ${courseError.message}`);
  }
  if (!owned) {
    throw new Error("Course not found for this account.");
  }

  const { data: existing, error: selectError } = await supabase
    .from("check_ins")
    .select("id, user_id, course_id, session_date, attended")
    .eq("user_id", options.userId)
    .eq("course_id", options.courseId)
    .eq("session_date", options.sessionDate)
    .maybeSingle();

  if (selectError) {
    throw new Error(`Failed to load check-in: ${selectError.message}`);
  }

  const payload = {
    user_id: options.userId,
    course_id: options.courseId,
    session_date: options.sessionDate,
    attended: options.attended,
  };

  if (existing?.id) {
    const { data, error } = await supabase
      .from("check_ins")
      .update(payload)
      .eq("id", existing.id)
      .select("id, user_id, course_id, session_date, attended")
      .single();

    if (error) {
      throw new Error(`Failed to update check-in: ${error.message}`);
    }
    return mapCheckInRow({
      ...(data ?? existing),
      quick_notes: options.quickNotes,
    } as CheckInRow);
  }

  const { data, error } = await supabase
    .from("check_ins")
    .insert(payload)
    .select("id, user_id, course_id, session_date, attended")
    .single();

  if (error) {
    throw new Error(`Failed to save check-in: ${error.message}`);
  }

  return mapCheckInRow({
    ...data,
    quick_notes: options.quickNotes,
  } as CheckInRow);
}
