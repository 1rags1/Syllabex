import { auth, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { OnboardingWizard } from "@/components/onboarding/OnboardingWizard";
import { syncUserProfile } from "@/lib/authSync";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import { getUserCourses } from "@/lib/user-schedule";

export default async function OnboardingPage() {
  const { userId } = await auth();
  if (!userId) {
    redirect("/sign-in");
  }

  const user = await currentUser();
  const email =
    user?.primaryEmailAddress?.emailAddress ??
    user?.emailAddresses[0]?.emailAddress;
  const { onboarding_completed } = await syncUserProfile(userId, email);

  if (onboarding_completed && !isSupabaseConfigured()) {
    redirect("/dashboard");
  }

  if (onboarding_completed && isSupabaseConfigured()) {
    const courses = await getUserCourses(userId);
    if (courses.length > 0) {
      redirect("/dashboard");
    }
  }

  return <OnboardingWizard />;
}
