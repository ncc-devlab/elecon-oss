/** Compile-only synthetic responses. Each query can be implemented independently. */
import { defineAdapter } from "../index.js";

export default defineAdapter({
  id: "school-commute-example",
  version: "1.0.0",
  schoolId: "commute_example",
  name: "Campus example",
  origins: [],
  capabilities: {
    "attendance.records": {
      credentials: [],
      async run() {
        return {
          scope: { courseId: "C" },
          events: {
            coverage: "partial",
            items: [{ activityId: "A", timeText: "08:01", method: "card", matched: true }],
          },
          results: {
            coverage: "unknown",
            items: [{ activityId: "A", unit: "activity", kind: "attendance", outcomes: ["pending"] }],
          },
        };
      },
    },
    "attendance.summary": {
      credentials: [],
      async run() {
        return {
          scope: { courseId: "C" },
          coverage: "complete",
          items: [
            {
              metrics: [
                { kind: "late", label: "迟到", value: 0, unit: "period", origin: "reported" },
                {
                  kind: "attendanceRate",
                  label: "到课率",
                  value: 85,
                  displayText: "85.0%",
                  unit: "percent",
                  origin: "reported",
                },
              ],
            },
          ],
        };
      },
    },
    "transport.schedule": {
      credentials: [],
      async run() {
        return {
          scope: { dayType: "weekday" },
          coverage: "complete",
          items: [{ fromCampus: "甲", toCampus: "乙", departureTime: "08:10" }],
          windows: [{ directionLabel: "顺时针", description: "每 10 至 15 分钟一班" }],
        };
      },
    },
  },
});
