import test from "node:test";
import assert from "node:assert/strict";
import { assGenerator, stamp, captionText } from "./assGenerator";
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

test("explicit script fonts in mixed hooks and captions keep joined letters intact", () => {
  for (const [text, font] of [
    ["దేవుడు", "Ramabhadra"],
    ["प्रेम", "Noto Sans Devanagari"],
    ["அன்பு", "Noto Sans Tamil"],
    ["ദൈവം", "Noto Sans Malayalam"],
  ]) {
    const token = "{\\fn" + font + "}" + text + "{\\fnMontserrat}";
    assert.equal(
      captionText("Faith " + text + " today", "Montserrat"),
      "Faith " + token + " today",
    );
    const ass = assGenerator([{ start: 1, end: 2, text }], {
      startTime: 0,
      endTime: 4,
      hookText: text,
      style: "clean_box",
      watermarkLogo: false,
    });
    assert.equal(ass.split(token).length, 3);
  }
});
