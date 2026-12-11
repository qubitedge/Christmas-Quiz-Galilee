// Run: node src/lib/csv.check.mjs  (Node 23+ loads the .ts directly)
import assert from "node:assert/strict";
import { CSV_COLUMNS, csvToQuestions, parseCsv, toCsv } from "./csv.ts";

const sample = ["BIBLE", 'Who said "Let there be light"?', "వెలుగు కమ్మని ఎవరు అన్నారు?", "God", "దేవుడు", "Moses", "", "Noah, the builder", "", "Paul", "", "a", "Gen 1:3\nline two", ""];
const csv = toCsv([CSV_COLUMNS, ["", "EXAMPLE – skip me", "", "x", "", "x", "", "x", "", "x", "", "A", "", ""], sample]);

assert.deepEqual(parseCsv(csv)[2], sample, "round-trip keeps quotes, commas, newlines and Telugu");
const { rows, errors } = csvToQuestions(csv, ["BIBLE", "CHRISTMAS"]);
assert.deepEqual(errors, []);
assert.equal(rows.length, 1, "EXAMPLE row skipped");
assert.equal(rows[0].correct_option, "A");
assert.equal(rows[0].option_b_te, null);
assert.equal(rows[0].question_text_te, "వెలుగు కమ్మని ఎవరు అన్నారు?");

const bad = csvToQuestions("question,option_a,option_b,option_c,option_d,answer,category\nQ,1,2,,4,E,Maths\n", ["Python"]);
assert.equal(bad.errors.length, 3, "empty option, bad answer, wrong category all reported");
assert.match(csvToQuestions("question\nQ", ["X"]).errors[0], /Missing column/);
console.log("csv checks passed");
