"use client";

import { useState, useTransition } from "react";
import Papa from "papaparse";
import { importStudents, type ImportRowInput } from "../actions";

const COLUMNS = ["name", "phone", "email", "dob", "guardian_name", "guardian_phone", "guardian_relation", "notes"] as const;
const TEMPLATE =
  "name,phone,email,dob,guardian_name,guardian_phone,guardian_relation,notes\n" +
  "Aarav Sharma,,,2014-06-21,Priya Sharma,9876543210,Mother,Keyboard beginner\n";

export function Importer() {
  const [rows, setRows] = useState<ImportRowInput[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [result, setResult] = useState<{ imported: number; errors: string[] } | null>(null);
  const [pending, startTransition] = useTransition();

  function onFile(file: File | undefined) {
    setResult(null);
    setProblem(null);
    setRows([]);
    if (!file) return;
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: (h) => h.trim().toLowerCase().replace(/\s+/g, "_"),
      complete: ({ data, meta }) => {
        if (!meta.fields?.includes("name")) return setProblem('The file needs a "name" column. Download the template to see the format.');
        if (data.length > 1000) return setProblem("Please import at most 1000 students at a time.");
        setRows(data.map((r) => Object.fromEntries(COLUMNS.map((c) => [c, r[c] ?? ""])) as ImportRowInput));
      },
      error: (e) => setProblem(e.message),
    });
  }

  return (
    <div className="space-y-4">
      <div className="card space-y-3">
        <p className="text-sm text-zinc-600">
          Save your Excel sheet as CSV with these columns: <code className="text-xs">{COLUMNS.join(", ")}</code>. Only <b>name</b> is required; dates as YYYY-MM-DD.{" "}
          <a className="link" download="students-template.csv" href={`data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE)}`}>Download template</a>
        </p>
        <input type="file" accept=".csv,text/csv" className="input" onChange={(e) => onFile(e.target.files?.[0])} />
        {problem && <p className="text-sm text-red-600">{problem}</p>}
      </div>

      {rows.length > 0 && !result && (
        <div className="card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">{rows.length} students ready to import</h2>
            <button className="btn btn-primary" disabled={pending} onClick={() => startTransition(async () => setResult(await importStudents(rows)))}>
              {pending ? "Importing…" : "Import all"}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th>Name</th><th>Phone</th><th>DOB</th><th>Guardian</th><th>Guardian phone</th></tr></thead>
              <tbody>
                {rows.slice(0, 8).map((r, i) => (
                  <tr key={i}><td>{r.name}</td><td>{r.phone}</td><td>{r.dob}</td><td>{r.guardian_name}</td><td>{r.guardian_phone}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > 8 && <p className="mt-2 text-xs text-zinc-500">…and {rows.length - 8} more</p>}
        </div>
      )}

      {result && (
        <div className="card">
          <p className="font-semibold text-emerald-700">Imported {result.imported} students.</p>
          {result.errors.length > 0 && (
            <>
              <p className="mt-2 text-sm font-medium text-red-600">{result.errors.length} rows were skipped:</p>
              <ul className="mt-1 list-disc pl-5 text-sm text-zinc-600">{result.errors.slice(0, 30).map((e) => <li key={e}>{e}</li>)}</ul>
            </>
          )}
          <p className="mt-3 text-xs text-zinc-500">WhatsApp opt-in and parental consent are not imported — record them on each student once collected.</p>
        </div>
      )}
    </div>
  );
}
