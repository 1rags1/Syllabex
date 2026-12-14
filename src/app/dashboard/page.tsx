import { auth, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { TodayDashboard } from "@/components/today/TodayDashboard";
import { syncUserProfile } from "@/lib/authSync";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import { getUserCheckIns, getUserCourses } from "@/lib/user-schedule";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { userId } = await auth();
  if (!userId) {
    redirect("/sign-in");
  }

  const user = await currentUser();
  const email =
    user?.primaryEmailAddress?.emailAddress ??
    user?.emailAddresses[0]?.emailAddress;
  const { onboarding_completed } = await syncUserProfile(userId, email);

  if (!onboarding_completed) {
    redirect("/onboarding");
  }

  if (!isSupabaseConfigured()) {
    return <TodayDashboard persistCheckIns={false} />;
  }

  const courses = await getUserCourses(userId);
  if (courses.length === 0) {
    redirect("/onboarding");
  }

  const checkIns = await getUserCheckIns(userId);

  return (
    <TodayDashboard
      initialCourses={courses}
      initialCheckIns={checkIns}
      persistCheckIns
    />
  );
}
