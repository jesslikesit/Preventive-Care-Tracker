import {test} from "node:test";
import assert from "node:assert/strict";
import {parseQuickEntry,noteAdditions} from "../src/quickEntry.js";

const today="2026-07-01";

test("a short patient description fills the review fields",()=>{
  const result=parseQuickEntry("54-year-old woman, BMI 28, former smoker",today);
  assert.deepEqual(result.fields,{age:"54",ageUnit:"years",sex:"female",bmi:"28",smoking:"former"});
  assert.equal(result.sexNeedsConfirmation,true);
  assert.equal(result.unmatched,0);
});

test("conflicts and unsupported facts do not become inputs",()=>{
  const result=parseQuickEntry("age 54, age 56, BMI 999, mother had diabetes, former smoker, never smoked",today);
  assert.deepEqual(result.fields,{});
  assert.equal(result.unmatched,2);
  assert.ok(result.conflicts.includes("smoking"));
});

test("birth dates and pediatric ages are supported without guessing ambiguous dates",()=>{
  assert.deepEqual(parseQuickEntry("DOB 2024-02-29",today).fields,{dob:"2024-02-29"});
  assert.deepEqual(parseQuickEntry("18-month-old boy",today).fields,{age:"18",ageUnit:"months",sex:"male"});
  assert.deepEqual(parseQuickEntry("DOB 03/02/24; DOB 2025-02-29",today).fields,{});
});

test("smoking details and explicit risks do not imply unsupported diagnoses",()=>{
  assert.deepEqual(parseQuickEntry("60 y/o, former smoker, 30 pack-years, quit 8 years ago, no diabetes, family history of colorectal cancer",today).fields,{
    age:"60",ageUnit:"years",smoking:"former",packYears:"30",quitYears:"8",diabetes:"no",familyCrc:"yes",
  });
  assert.deepEqual(parseQuickEntry("54-year-old transgender woman, possible CKD",today).fields,{});
});

test("note details fill gaps without replacing existing or conflicting information",()=>{
  const profile={dob:"1970-03-01",units:"us",bmi:"28",diabetes:"no",smoking:"never"};
  const fields=parseQuickEntry("age 54, female, BMI 26, type 2 diabetes, former smoker, 30 pack-years, quit 5 years ago, 180 lb",today).fields;
  assert.deepEqual(noteAdditions(profile,fields),{sex:"female",weight:"180"});
  assert.deepEqual(noteAdditions({ageUnit:"years"},{age:"8",ageUnit:"months"}),{age:"8",ageUnit:"months"});
});
