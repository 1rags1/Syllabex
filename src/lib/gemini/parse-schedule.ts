import { GoogleGenAI } from "@google/genai";
import { GEMINI_MODEL } from "@/lib/gemini/prompts";
import {
  SCHEDULE_PARSE_PROMPT,
  SCHEDULE_PARSE_SCHEMA,
  type ParsedScheduleCourse,
} from "@/lib/gemini/schedule-parse";

const PARSE_MODELS = ["gemini-2.5-flash", GEMINI_MODEL];

function getClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }
  return new GoogleGenAI({ apiKey });
}

function stripDataUrl(imageBase64: string): { mimeType: string; data: string } {
  const match = imageBase64.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (match) {
    return { mimeType: match[1], data: match[2] };
  }
  return { mimeType: "image/png", data: imageBase64 };
}

export async function parseScheduleWithGemini(input: {
  text?: string;
  imageBase64?: string;
  university?: string;
  major?: string;
}): Promise<{ courses: ParsedScheduleCourse[] }> {
  const ai = getClient();
  const context = [
    input.university ? `University: ${input.university}` : "",
    input.major ? `Major: ${input.major}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const parts: Array<
    { text: string } | { inlineData: { mimeType: string; data: string } }
  > = [
    {
      text: `${SCHEDULE_PARSE_PROMPT}${context ? `\n\n${context}` : ""}`,
    },
  ];

  if (input.text?.trim()) {
    parts.push({
      text: `Pasted schedule text/table:\n---\n${input.text.trim()}\n---`,
    });
  }

  if (input.imageBase64?.trim()) {
    const image = stripDataUrl(input.imageBase64.trim());
    parts.push({ inlineData: image });
    parts.push({
      text: "The attached image is a screenshot or photo of the student's class schedule. Extract every class from it.",
    });
  }

  let lastError: unknown;
  let raw = "";

  for (const model of PARSE_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts }],
        config: {
          responseMimeType: "application/json",
          responseSchema: SCHEDULE_PARSE_SCHEMA,
        },
      });
      raw = response.text ?? "";
      if (raw) break;
    } catch (err) {
      lastError = err;
    }
  }

  if (!raw) {
    throw lastError instanceof Error
      ? lastError
      : new Error("Empty schedule parse response");
  }

  const parsed = JSON.parse(raw) as { courses?: ParsedScheduleCourse[] };
  const courses = Array.isArray(parsed.courses) ? parsed.courses : [];
  return {
    courses: courses.map((course) => ({
      code: course.code?.trim() || "TBA",
      title: course.title?.trim() || "Untitled course",
      building: course.building?.trim() || "TBA",
      room: course.room?.trim() || "TBA",
      daysOfWeek: Array.isArray(course.daysOfWeek) ? course.daysOfWeek : [],
      startTime: course.startTime?.trim() || "12:00 PM",
      endTime: course.endTime?.trim() || "12:50 PM",
      routeNotes: course.routeNotes?.trim() || "",
    })),
  };
}
