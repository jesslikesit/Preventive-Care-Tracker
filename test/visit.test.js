import { test } from "node:test";
import assert from "node:assert/strict";
import { careTiming, recordEvent, summarySections } from "../src/visit.js";

const today = "2026-06-15";
const item = {id:"crc", title:"Colorectal screening", intervals:[{label:"Colonoscopy", years:10}]};

test("an order alone leaves completion unverified", () => {
  const record = recordEvent({}, "Ordered", today, today);
  assert.equal(careTiming(item, record, today, 90).status, "Needs verification");
});

test("reconciled care uses its original completion date and computes follow-up from completion", () => {
  const record = recordEvent({}, "Reconciled", "2023-04-15", today);
  assert.equal(careTiming(item, record, today, 90).due, "2033-04-15");
  const sections = Object.fromEntries(summarySections([item], {crc:record}, today, 90));
  assert.equal(sections["Today's visit"], undefined);
  assert.match(sections["Past history"][0].text, /Completed on Apr 15, 2023/);
});

test("each deferral uses its own date and an order does not replace earlier history", () => {
  let record = recordEvent({}, "Deferred", "2024-03-07", today);
  record = recordEvent(record, "Deferred", today, today);
  record = recordEvent(record, "Ordered", today, today);
  const sections = Object.fromEntries(summarySections([item], {crc:record}, today, 90));
  assert.match(sections["Past history"][0].text, /Deferred on Mar 7, 2024/);
  assert.equal(sections["Today's visit"].length, 2);
});

test("month-based follow-up clamps to the end of the target month", () => {
  const lab={title:"Lab", intervals:[{label:"1 month", months:1}]};
  const record=recordEvent({}, "Completed", "2026-01-31", "2026-02-01");
  assert.equal(careTiming(lab, record, "2026-02-01", 90).due, "2026-02-28");
});

test("a missing start date cannot produce a made-up lab date", () => {
  const tsh={title:"TSH",intervals:[{label:"4 weeks",days:28,event:"Dose change"}]};
  const record=recordEvent({}, "Completed", "2026-04-15", today);
  assert.equal(careTiming(tsh, record, today, 90).status, "Needs verification");
  assert.equal(careTiming(tsh, {...record,startDate:"2026-06-01"}, today, 90).due,"2026-06-29");
});
