import * as XLSX from "xlsx";
import type { Quiz, Question, QuestionOption, QuestionType } from "../../../types/dto/quiz";

// Column headers teachers see in the spreadsheet
const COLUMNS = [
  "questionText",
  "questionType",
  "points",
  "option1",
  "option2",
  "option3",
  "option4",
  "correctOption",
  "explanation",
  "codeSnippet",
] as const;

const COLUMN_LABELS: Record<(typeof COLUMNS)[number], string> = {
  questionText: "Question Text *",
  questionType: "Type (MC / TF) *",
  points: "Points *",
  option1: "Option 1 *",
  option2: "Option 2 *",
  option3: "Option 3",
  option4: "Option 4",
  correctOption: "Correct Option (number) *",
  explanation: "Explanation",
  codeSnippet: "Code Snippet",
};

type RowData = Record<(typeof COLUMNS)[number], string | number>;

export type ImportedQuestion = Omit<Question, "id" | "quizId">;

// ─── SEED DATA ───────────────────────────────────────────────────────────────

const SEED_ROWS: RowData[] = [
  {
    questionText: "What is the capital of France?",
    questionType: "MC",
    points: 10,
    option1: "Paris",
    option2: "London",
    option3: "Berlin",
    option4: "Rome",
    correctOption: 1,
    explanation: "Paris has been the capital of France since the 10th century.",
    codeSnippet: "",
  },
  {
    questionText: "The Earth orbits the Sun.",
    questionType: "TF",
    points: 5,
    option1: "True",
    option2: "False",
    option3: "",
    option4: "",
    correctOption: 1,
    explanation: "",
    codeSnippet: "",
  },
  {
    questionText: "Which method returns a new array with a function applied to each element?",
    questionType: "MC",
    points: 10,
    option1: "map()",
    option2: "filter()",
    option3: "reduce()",
    option4: "forEach()",
    correctOption: 1,
    explanation: "map() transforms each element and returns a new array.",
    codeSnippet: "const result = [1, 2, 3].map(x => x * 2);",
  },
];

// ─── HELPERS ─────────────────────────────────────────────────────────────────

function triggerDownload(filename: string, data: Uint8Array | string, mime: string) {
  const blob = new Blob([data], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function buildWorkbook(rows: RowData[]): XLSX.WorkBook {
  const header = COLUMNS.map((c) => COLUMN_LABELS[c]);
  const dataRows = rows.map((r) => COLUMNS.map((c) => r[c]));

  const ws = XLSX.utils.aoa_to_sheet([header, ...dataRows]);

  // Column widths
  ws["!cols"] = [
    { wch: 60 }, // questionText
    { wch: 14 }, // questionType
    { wch: 8 },  // points
    { wch: 28 }, // option1
    { wch: 28 }, // option2
    { wch: 28 }, // option3
    { wch: 28 }, // option4
    { wch: 18 }, // correctOption
    { wch: 40 }, // explanation
    { wch: 40 }, // codeSnippet
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Questions");
  return wb;
}

function questionsToRows(questions: Question[]): RowData[] {
  return questions.map((q) => {
    const opts = [...q.options].sort((a, b) => a.orderIndex - b.orderIndex);
    const correctIdx = opts.findIndex((o) => o.isCorrect);

    return {
      questionText: q.questionText,
      questionType: q.questionType === "MULTIPLE_CHOICE" ? "MC" : "TF",
      points: q.points,
      option1: opts[0]?.optionText ?? "",
      option2: opts[1]?.optionText ?? "",
      option3: opts[2]?.optionText ?? "",
      option4: opts[3]?.optionText ?? "",
      correctOption: correctIdx >= 0 ? correctIdx + 1 : 1,
      explanation: q.explanation ?? "",
      codeSnippet: q.codeSnippet ?? "",
    };
  });
}

function safeName(title: string): string {
  return title.replace(/[^a-z0-9]/gi, "-").toLowerCase();
}

// ─── EXPORT ──────────────────────────────────────────────────────────────────

export function exportQuizToExcel(quiz: Quiz, questions: Question[]): void {
  const wb = buildWorkbook(questionsToRows(questions));
  const buf = XLSX.write(wb, { bookType: "xlsx", type: "array" }) as ArrayBuffer;
  triggerDownload(
    `${safeName(quiz.title)}-questions.xlsx`,
    new Uint8Array(buf),
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  );
}

export function exportQuizToCsv(quiz: Quiz, questions: Question[]): void {
  const wb = buildWorkbook(questionsToRows(questions));
  const csv = "﻿" + XLSX.utils.sheet_to_csv(wb.Sheets["Questions"]);
  triggerDownload(`${safeName(quiz.title)}-questions.csv`, csv, "text/csv;charset=utf-8");
}

export function downloadBlankExcel(): void {
  const wb = buildWorkbook(SEED_ROWS);
  const buf = XLSX.write(wb, { bookType: "xlsx", type: "array" }) as ArrayBuffer;
  triggerDownload(
    "quiz-template-sample.xlsx",
    new Uint8Array(buf),
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  );
}

export function downloadBlankCsv(): void {
  const wb = buildWorkbook(SEED_ROWS);
  const csv = "﻿" + XLSX.utils.sheet_to_csv(wb.Sheets["Questions"]);
  triggerDownload("quiz-template-sample.csv", csv, "text/csv;charset=utf-8");
}

// ─── IMPORT ──────────────────────────────────────────────────────────────────

function parseRows(ws: XLSX.WorkSheet): Record<string, string>[] {
  const raw = XLSX.utils.sheet_to_json<Record<string, string>>(ws, {
    defval: "",
    raw: false,
  });
  return raw;
}

function rowToQuestion(row: Record<string, string>, index: number): ImportedQuestion {
  const label = `Row ${index + 2}`;

  // Accept both display labels and raw keys
  const get = (col: (typeof COLUMNS)[number]): string => {
    const byLabel = row[COLUMN_LABELS[col]];
    const byKey = row[col];
    return (byLabel ?? byKey ?? "").toString().trim();
  };

  const questionText = get("questionText");
  if (!questionText) throw new Error(`${label}: "Question Text" is required.`);

  const typeRaw = get("questionType").toUpperCase();
  if (typeRaw !== "MC" && typeRaw !== "TF") {
    throw new Error(`${label}: Type must be "MC" or "TF", got "${typeRaw}".`);
  }
  const questionType: QuestionType = typeRaw === "MC" ? "MULTIPLE_CHOICE" : "TRUE_FALSE";

  const pointsRaw = Number(get("points"));
  if (!pointsRaw || pointsRaw < 1) throw new Error(`${label}: Points must be a number ≥ 1.`);

  const optTexts = [
    get("option1"),
    get("option2"),
    get("option3"),
    get("option4"),
  ];

  const correctRaw = Number(get("correctOption"));
  if (!Number.isInteger(correctRaw) || correctRaw < 1 || correctRaw > 4) {
    throw new Error(`${label}: "Correct Option" must be 1–4.`);
  }

  if (!optTexts[0]) throw new Error(`${label}: Option 1 is required.`);
  if (!optTexts[1]) throw new Error(`${label}: Option 2 is required.`);

  if (questionType === "TRUE_FALSE" && (optTexts[2] || optTexts[3])) {
    // silently ignore extra options for TF
    optTexts[2] = "";
    optTexts[3] = "";
  }

  const filledOpts = optTexts.filter((t) => t.length > 0);
  if (questionType === "MULTIPLE_CHOICE" && filledOpts.length < 2) {
    throw new Error(`${label}: MULTIPLE_CHOICE needs at least 2 options.`);
  }
  if (correctRaw > filledOpts.length) {
    throw new Error(`${label}: Correct Option ${correctRaw} but only ${filledOpts.length} options provided.`);
  }

  const now = Date.now();
  const options: QuestionOption[] = filledOpts.map((text, i) => ({
    id: `temp-o${now}-${index}-${i}`,
    optionText: text,
    isCorrect: i + 1 === correctRaw,
    orderIndex: i,
  }));

  return {
    questionText,
    questionType,
    orderIndex: index + 1,
    points: pointsRaw,
    explanation: get("explanation") || undefined,
    codeSnippet: get("codeSnippet") || undefined,
    correctAnswer: filledOpts[correctRaw - 1] ?? "",
    options,
  };
}

export function importQuizFromFile(file: File): Promise<ImportedQuestion[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const isCsv = file.name.toLowerCase().endsWith(".csv");
        const wb = XLSX.read(data, { type: "array", ...(isCsv && { codepage: 65001 }) });
        const ws = wb.Sheets[wb.SheetNames[0]];
        if (!ws) throw new Error("File has no sheets.");

        const rows = parseRows(ws);
        if (rows.length === 0) throw new Error("No data rows found in file.");

        const questions = rows
          .filter((r) => {
            // skip completely empty rows
            const vals = Object.values(r).map((v) => v.toString().trim());
            return vals.some((v) => v.length > 0);
          })
          .map((r, i) => rowToQuestion(r, i));

        resolve(questions);
      } catch (err) {
        reject(err instanceof Error ? err : new Error("Failed to parse file."));
      }
    };
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.readAsArrayBuffer(file);
  });
}
