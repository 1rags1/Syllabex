import { NextRequest } from "next/server";
import { auth, currentUser } from "@clerk/nextjs/server";
import { completeOnboarding } from "@/lib/authSync";
import { parsedCoursesToDashboard } from "@/lib/onboarding-courses";
import type { ParsedScheduleCourse } from "@/lib/gemini/schedule-parse";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return Response.json({ error: "Sign in required" }, { status: 401 });
    }

    const user = await currentUser();
    const email =
      user?.primaryEmailAddress?.emailAddress ??
      user?.emailAddresses[0]?.emailAddress;

    const body = (await req.json()) as {
      courses?: ParsedScheduleCourse[];
      university?: string;
      major?: string;
    };

    if (!Array.isArray(body.courses) || body.courses.length === 0) {
      return Response.json(
        { error: "Add at least one course before launching the dashboard." },
        { status: 400 }
      );
    }

    const courses = parsedCoursesToDashboard(body.courses);
    await completeOnboarding({
      userId,
      email,
      courses,
      university: body.university?.trim(),
      major: body.major?.trim(),
    });

    return Response.json({ ok: true, courses });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to save onboarding";
    console.error("[api/onboarding/complete]", message);
    return Response.json({ error: message }, { status: 500 });
  }
}
