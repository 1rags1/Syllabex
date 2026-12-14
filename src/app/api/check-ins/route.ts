import { NextRequest } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { upsertUserCheckIn } from "@/lib/user-schedule";

export const runtime = "nodejs";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function POST(req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return Response.json({ error: "Sign in required" }, { status: 401 });
    }

    const body = (await req.json()) as {
      courseId?: string;
      sessionDate?: string;
      attended?: boolean;
      quickNotes?: string;
    };

    if (!body.courseId?.trim()) {
      return Response.json({ error: "courseId is required" }, { status: 400 });
    }
    if (!body.sessionDate || !DATE_RE.test(body.sessionDate)) {
      return Response.json(
        { error: "sessionDate must be YYYY-MM-DD" },
        { status: 400 }
      );
    }
    if (typeof body.attended !== "boolean") {
      return Response.json({ error: "attended must be a boolean" }, { status: 400 });
    }

    const checkIn = await upsertUserCheckIn({
      userId,
      courseId: body.courseId.trim(),
      sessionDate: body.sessionDate,
      attended: body.attended,
      quickNotes: body.quickNotes,
    });

    return Response.json({ ok: true, checkIn });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to save check-in";
    console.error("[api/check-ins]", message);
    return Response.json({ error: message }, { status: 500 });
  }
}
