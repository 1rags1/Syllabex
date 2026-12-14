import { cookies } from "next/headers";
import { isSupabaseConfigured, supabase } from "@/lib/supabaseClient";
import type { Course } from "@/types/academic";

const ONBOARDING_COOKIE = "syllabex_onboarding_completed";

export async function syncUserProfile(
  userId: string,
  email?: string
): Promise<{ onboarding_completed: boolean }> {
  if (!isSupabaseConfigured()) {
    const jar = await cookies();
    return {
      onboarding_completed: jar.get(ONBOARDING_COOKIE)?.value === "true",
    };
  }

  const { data: existing, error: selectError } = await supabase
    .from("profiles")
    .select("onboarding_completed")
    .eq("id", userId)
    .maybeSingle();

  if (selectError) {
    throw new Error(`Failed to load profile: ${selectError.message}`);
  }

  if (existing) {
    return { onboarding_completed: Boolean(existing.onboarding_completed) };
  }

  const { data: created, error: insertError } = await supabase
    .from("profiles")
    .insert({
      id: userId,
      email: email || "",
      onboarding_completed: false,
    })
    .select("onboarding_completed")
    .single();

  if (insertError) {
    throw new Error(`Failed to create profile: ${insertError.message}`);
  }

  return { onboarding_completed: Boolean(created?.onboarding_completed) };
}

export async function completeOnboarding(options: {
  userId: string;
  email?: string;
  courses: Course[];
  university?: string;
  major?: string;
}): Promise<void> {
  const jar = await cookies();
  jar.set(ONBOARDING_COOKIE, "true", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });

  if (!isSupabaseConfigured()) {
    return;
  }

  await syncUserProfile(options.userId, options.email);

  const { error: deleteError } = await supabase
    .from("courses")
    .delete()
    .eq("user_id", options.userId);

  if (deleteError) {
    throw new Error(`Failed to replace courses: ${deleteError.message}`);
  }

  if (options.courses.length > 0) {
    const rows = options.courses.map((course) => ({
      id: course.id,
      user_id: options.userId,
      code: course.code,
      title: course.title,
      building: course.building,
      room: course.room,
      days_of_week: course.daysOfWeek,
      start_time: course.startTime,
      end_time: course.endTime,
      route_notes: course.routeNotes,
      color: course.color ?? null,
    }));

    const { error: insertError } = await supabase.from("courses").insert(rows);
    if (insertError) {
      throw new Error(`Failed to save courses: ${insertError.message}`);
    }
  }

  const profileUpdate: Record<string, unknown> = {
    onboarding_completed: true,
    email: options.email || "",
  };
  if (options.university) profileUpdate.university = options.university;
  if (options.major) profileUpdate.major = options.major;

  const { error: updateError } = await supabase
    .from("profiles")
    .update(profileUpdate)
    .eq("id", options.userId);

  if (updateError) {
    const { error: fallbackError } = await supabase
      .from("profiles")
      .update({ onboarding_completed: true })
      .eq("id", options.userId);
    if (fallbackError) {
      throw new Error(`Failed to complete onboarding: ${fallbackError.message}`);
    }
  }
}
