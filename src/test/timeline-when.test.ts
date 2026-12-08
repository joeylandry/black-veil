import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { compareWhen, normalizeWhen, whenLabel, type When } from "@/lib/timeline-when";

const ev = (title: string, w: Partial<When>, sortOrder: number) => ({
  title,
  sortOrder,
  ...{ datePrecision: "none" as const, date: null, timeOfDay: null, time: null },
  ...w,
});

describe("My Timeline ordering", () => {
  it("places events by date and time, rough periods at their start, undated last", () => {
    const events = [
      ev("undated", {}, 1),
      ev("toast", { datePrecision: "day", date: "1926-11-01", time: "00:00" }, 2),
      ev("evening", { datePrecision: "day", date: "1926-10-31", timeOfDay: "evening" }, 3),
      ev("9:40 pm", { datePrecision: "day", date: "1926-10-31", time: "21:40" }, 4),
      ev("that day", { datePrecision: "day", date: "1926-10-31" }, 5),
      ev("october", { datePrecision: "month", date: "1926-10-01" }, 6),
      ev("1925", { datePrecision: "year", date: "1925-01-01" }, 7),
      ev("undated 2", {}, 8),
    ];
    assert.deepEqual(
      [...events].sort(compareWhen).map((e) => e.title),
      ["1925", "october", "that day", "evening", "9:40 pm", "toast", "undated", "undated 2"],
    );
  });

  it("labels and normalises dates", () => {
    assert.equal(whenLabel({ datePrecision: "day", date: "1926-10-31", timeOfDay: null, time: "21:40" }), "Oct 31, 1926 · 9:40 PM");
    assert.equal(whenLabel({ datePrecision: "day", date: "1926-11-01", timeOfDay: null, time: "00:05" }), "Nov 1, 1926 · 12:05 AM");
    assert.equal(whenLabel({ datePrecision: "day", date: "1926-10-31", timeOfDay: "night", time: null }), "Oct 31, 1926 · Night");
    assert.equal(whenLabel({ datePrecision: "month", date: "1926-10-01", timeOfDay: null, time: null }), "October 1926");
    assert.equal(whenLabel({ datePrecision: "none", date: null, timeOfDay: null, time: null }), "");
    assert.deepEqual(normalizeWhen({ datePrecision: "month", date: "1926-10-17", timeOfDay: "night", time: "10:00" }), {
      datePrecision: "month",
      date: "1926-10-01",
      timeOfDay: null,
      time: null,
    });
  });
});
