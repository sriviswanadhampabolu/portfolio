"use client";

import JSZip from "jszip";
import Papa from "papaparse";
import type { PortfolioBundle } from "@/types/portfolio";

export interface LinkedInCertCandidate {
  id: string;
  title: string;
  issuer: string;
  year: string;
  credentialId: string;
  verifyUrl: string;
  action: "add" | "update";
  existingId?: string;
}

export interface LinkedInSkillCandidate {
  id: string;
  name: string;
  action: "add" | "existing";
}

export interface LinkedInPositionCandidate {
  id: string;
  title: string;
  context: string;
  year: string;
  metric: string;
  description: string;
  action: "add" | "update";
  existingId?: string;
}

export interface LinkedInImportPreview {
  filesDetected: string[];
  certifications: LinkedInCertCandidate[];
  skills: LinkedInSkillCandidate[];
  positions: LinkedInPositionCandidate[];
}

function stripBomAndPreamble(rawCsv: string, expectedHeaders: string[]): string {
  const clean = rawCsv.replace(/^\uFEFF/, "");
  const lines = clean.split(/\r?\n/);
  const lowerExpected = expectedHeaders.map((h) => h.toLowerCase());

  const headerIndex = lines.findIndex((line) => {
    const lower = line.toLowerCase();
    return lowerExpected.some((h) => lower.includes(h));
  });

  return (headerIndex > 0 ? lines.slice(headerIndex) : lines).join("\n");
}

function parseCsvRows(
  rawCsv: string,
  expectedHeaders: string[]
): Array<Record<string, string>> {
  const normalized = stripBomAndPreamble(rawCsv, expectedHeaders);
  const parsed = Papa.parse<Record<string, string>>(normalized, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim(),
  });

  return (parsed.data ?? []).map((row) => {
    const out: Record<string, string> = {};
    Object.entries(row).forEach(([k, v]) => {
      out[k.toLowerCase()] = typeof v === "string" ? v.trim() : String(v ?? "");
    });
    return out;
  });
}

function extractYear(text: string): string {
  const match = text.match(/\b(20\d{2}|19\d{2})\b/);
  return match?.[1] ?? String(new Date().getFullYear());
}

export async function parseLinkedInExportFiles(
  fileList: FileList | File[],
  bundle: PortfolioBundle
): Promise<LinkedInImportPreview> {
  const files = Array.from(fileList);
  const csvMap = new Map<string, string>();

  for (const file of files) {
    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith(".zip")) {
      const zip = await JSZip.loadAsync(file);
      const entries = Object.values(zip.files);
      for (const entry of entries) {
        if (entry.dir) continue;
        const baseName = entry.name.split("/").pop()?.toLowerCase() ?? "";
        if (
          baseName === "certifications.csv" ||
          baseName === "skills.csv" ||
          baseName === "positions.csv"
        ) {
          csvMap.set(baseName, await entry.async("text"));
        }
      }
    } else if (lowerName.endsWith(".csv")) {
      const baseName = lowerName.split("/").pop() ?? lowerName;
      csvMap.set(baseName, await file.text());
    }
  }

  const filesDetected = Array.from(csvMap.keys());
  const certifications: LinkedInCertCandidate[] = [];
  const skills: LinkedInSkillCandidate[] = [];
  const positions: LinkedInPositionCandidate[] = [];

  // 1. Parse Certifications.csv
  const certsCsv = csvMap.get("certifications.csv");
  if (certsCsv) {
    const rows = parseCsvRows(certsCsv, ["name", "authority"]);
    rows.forEach((row, idx) => {
      const title = row["name"] || row["title"] || "";
      if (!title) return;
      const issuer = row["authority"] || row["issuer"] || "LinkedIn Certified";
      const year = extractYear(
        row["started on"] || row["finished on"] || row["date"] || ""
      );
      const verifyUrl = row["url"] || row["license url"] || "";
      const credentialId =
        row["license number"] ||
        row["credential id"] ||
        `LI-${year}-${idx + 1}`;

      const existing = bundle.certifications.find(
        (c) =>
          c.title.toLowerCase() === title.toLowerCase() &&
          c.issuer.toLowerCase() === issuer.toLowerCase()
      );

      certifications.push({
        id: `li-cert-${idx}`,
        title,
        issuer,
        year,
        credentialId,
        verifyUrl,
        action: existing ? "update" : "add",
        existingId: existing?.id,
      });
    });
  }

  // 2. Parse Skills.csv
  const skillsCsv = csvMap.get("skills.csv");
  if (skillsCsv) {
    const existingSkillSet = new Set(
      bundle.skillGroups.flatMap((g) =>
        g.items.map((item) => item.name.trim().toLowerCase())
      )
    );
    const seen = new Set<string>();
    const rows = parseCsvRows(skillsCsv, ["name"]);
    rows.forEach((row, idx) => {
      const name = row["name"] || row["skill"] || Object.values(row)[0] || "";
      if (!name || seen.has(name.toLowerCase())) return;
      seen.add(name.toLowerCase());
      skills.push({
        id: `li-skill-${idx}`,
        name,
        action: existingSkillSet.has(name.toLowerCase()) ? "existing" : "add",
      });
    });
  }

  // 3. Parse Positions.csv
  const positionsCsv = csvMap.get("positions.csv");
  if (positionsCsv) {
    const rows = parseCsvRows(positionsCsv, ["company name", "title"]);
    rows.forEach((row, idx) => {
      const roleTitle = row["title"] || "";
      const company = row["company name"] || row["company"] || "";
      if (!roleTitle && !company) return;

      const title = company ? `${roleTitle} at ${company}` : roleTitle;
      const started = row["started on"] || "";
      const finished = row["finished on"] || "Present";
      const period = started ? `${started} – ${finished}` : finished;
      const year = extractYear(finished === "Present" ? started : finished);
      const location = row["location"] ? ` · ${row["location"]}` : "";
      const description =
        row["description"] ||
        `Role at ${company || "organization"} (${period}).`;

      const existing = bundle.achievements.find(
        (a) => a.title.toLowerCase() === title.toLowerCase()
      );

      positions.push({
        id: `li-pos-${idx}`,
        title,
        context: `LinkedIn Experience${location}`,
        year,
        metric: period,
        description,
        action: existing ? "update" : "add",
        existingId: existing?.id,
      });
    });
  }

  return {
    filesDetected,
    certifications,
    skills,
    positions,
  };
}
