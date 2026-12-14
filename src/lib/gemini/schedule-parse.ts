export type ParsedScheduleCourse = {
  code: string;
  title: string;
  building: string;
  room: string;
  daysOfWeek: string[];
  startTime: string;
  endTime: string;
  routeNotes?: string;
};

export const SCHEDULE_PARSE_SCHEMA = {
  type: "object",
  properties: {
    courses: {
      type: "array",
      items: {
        type: "object",
        properties: {
          code: { type: "string", description: "e.g. MATH 2413" },
          title: { type: "string", description: "e.g. Calculus I" },
          building: { type: "string", description: "e.g. AD" },
          room: { type: "string", description: "e.g. 2.232" },
          daysOfWeek: {
            type: "array",
            items: {
              type: "string",
              enum: [
                "Monday",
                "Tuesday",
                "Wednesday",
                "Thursday",
                "Friday",
                "Saturday",
                "Sunday",
              ],
            },
          },
          startTime: {
            type: "string",
            description: "12-hour time such as 12:00 PM",
          },
          endTime: {
            type: "string",
            description: "12-hour time such as 12:50 PM",
          },
          routeNotes: { type: "string" },
        },
        required: [
          "code",
          "title",
          "building",
          "room",
          "daysOfWeek",
          "startTime",
          "endTime",
        ],
      },
    },
  },
  required: ["courses"],
};

export const SCHEDULE_PARSE_PROMPT = `You extract university class schedules into structured JSON.

Rules:
- Return every distinct class meeting (lecture, lab, discussion) as its own course.
- code is the catalog number such as MATH 2413 or CHEM 1311.
- title is the human course name. Include Lecture/Laboratory when shown.
- building is the building code or short name (AD, SCI, SLC, CB). Use TBA if unknown.
- room is the room number. Use TBA if unknown.
- daysOfWeek must use full weekday names: Monday, Tuesday, Wednesday, Thursday, Friday, Saturday, Sunday.
- startTime and endTime must be 12-hour times like "12:00 PM" or "2:50 PM".
- routeNotes is optional campus-walking or section notes. Empty string if none.
- Ignore waitlists, dropped classes, and non-course rows.
- If a cell is unreadable, make a best-effort guess rather than omitting the class.`;
