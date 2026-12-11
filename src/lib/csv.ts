// Question import/export as CSV. Header-based, so column order doesn't matter. Telugu columns are optional.
export const CSV_COLUMNS = [
  "category", "question", "question_te", "option_a", "option_a_te", "option_b", "option_b_te",
  "option_c", "option_c_te", "option_d", "option_d_te", "answer", "explanation", "explanation_te",
];

export type QuestionRow = {
  category: string; question_text: string; question_text_te: string | null; correct_option: string;
  option_a: string; option_b: string; option_c: string; option_d: string;
  option_a_te: string | null; option_b_te: string | null; option_c_te: string | null; option_d_te: string | null;
  explanation: string | null; explanation_te: string | null;
};

/** RFC 4180: quoted cells may hold commas, newlines and "" escapes. Blank lines are dropped. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  text = text.replace(/^﻿/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  row.push(cell); rows.push(row);
  return rows.filter((r) => r.some((v) => v.trim()));
}

/** BOM first so Excel opens Telugu text as UTF-8. */
export function toCsv(rows: string[][]) {
  const esc = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return "﻿" + rows.map((r) => r.map(esc).join(",")).join("\r\n");
}

/** Rows whose question starts with EXAMPLE are the template's sample and are skipped. */
export function csvToQuestions(text: string, cats: string[]): { rows: QuestionRow[]; errors: string[] } {
  const [head = [], ...body] = parseCsv(text);
  const col = Object.fromEntries(head.map((h, i) => [h.trim().toLowerCase(), i]));
  const missing = ["question", "option_a", "option_b", "option_c", "option_d", "answer"].filter((k) => !(k in col));
  if (missing.length) return { rows: [], errors: [`Missing column(s): ${missing.join(", ")}. Download the template to see the format.`] };

  const rows: QuestionRow[] = [], errors: string[] = [];
  body.forEach((r, i) => {
    const get = (k: string) => (k in col ? (r[col[k]] ?? "").trim() : "");
    const opt = (k: string) => get(k) || null;
    if (/^EXAMPLE/i.test(get("question"))) return;
    const n = `Row ${i + 2}`;
    const answer = get("answer").toUpperCase();
    const rawCat = get("category");
    const category = rawCat ? cats.find((c) => c.toLowerCase() === rawCat.toLowerCase()) : cats[0];
    const blank = ["question", "option_a", "option_b", "option_c", "option_d"].filter((k) => !get(k));
    if (blank.length) errors.push(`${n}: ${blank.join(", ")} is empty`);
    if (!["A", "B", "C", "D"].includes(answer)) errors.push(`${n}: answer must be A, B, C or D (got "${get("answer")}")`);
    if (!category) errors.push(`${n}: category must be ${cats.join(" or ")} (got "${rawCat}")`);
    rows.push({
      category: category ?? "", question_text: get("question"), question_text_te: opt("question_te"), correct_option: answer,
      option_a: get("option_a"), option_b: get("option_b"), option_c: get("option_c"), option_d: get("option_d"),
      option_a_te: opt("option_a_te"), option_b_te: opt("option_b_te"), option_c_te: opt("option_c_te"), option_d_te: opt("option_d_te"),
      explanation: opt("explanation"), explanation_te: opt("explanation_te"),
    });
  });
  if (!rows.length && !errors.length) errors.push("The file has no questions in it.");
  return { rows, errors };
}
