import { NextRequest } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { parseScheduleWithGemini } from "@/lib/gemini/parse-schedule";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return Response.json({ error: "Sign in required" }, { status: 401 });
    }

    if (!process.env.GEMINI_API_KEY) {
      return Response.json(
        { error: "GEMINI_API_KEY is not configured." },
        { status: 500 }
      );
    }

    const body = (await req.json()) as {
      text?: string;
      imageBase64?: string;
      university?: string;
      major?: string;
    };

    if (!body.text?.trim() && !body.imageBase64?.trim()) {
      return Response.json(
        { error: "Provide pasted schedule text or an image." },
        { status: 400 }
      );
    }

    const result = await parseScheduleWithGemini(body);
    return Response.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to parse schedule";
    console.error("[api/schedule/parse]", message);
    return Response.json({ error: message }, { status: 500 });
  }
}
