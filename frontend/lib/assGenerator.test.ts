import test from "node:test";
import assert from "node:assert/strict";
import { assGenerator, stamp } from "./assGenerator";
const make = (endTime = 15) =>
  assGenerator(
    [
      { text: "before", start: 0, end: 4 },
      { text: "దేవుడు{\\b1}", start: 10.5, end: 12 },
      { text: "last", start: 14, end: 20 },
    ],
    {
      startTime: 10,
      endTime,
      hookText: "Faith",
      watermarkLogo: true,
      style: "telugu_display",
    },
  );
test("shift timestamps and clip boundaries", () => {
  assert.match(make(), /0:00:00.50,0:00:02.00,Caption/);
  assert.match(make(), /0:00:04.00,0:00:05.00,Caption/);
  assert.doesNotMatch(make(), /before/);
  assert.equal(stamp(59.999), "0:01:00.00");
});
test("Telugu UTF-8 and inert override syntax", () =>
  assert.ok(Buffer.from(make()).toString().includes("దేవుడు｛＼b1｝")));
test("3 second fade capped by duration", () => {
  assert.ok(make().includes("0:00:03.00,Hook,,0,0,0,,{\\fad(150,300)}Faith"));
  assert.ok(make(11).includes("0:00:01.00,Hook"));
});
