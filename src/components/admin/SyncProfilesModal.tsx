"use client";

import { useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Award,
  Check,
  Clock,
  FileArchive,
  GitBranch,
  History,
  Link2,
  Loader2,
  RefreshCw,
  Star,
  Upload,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  parseLinkedInExportFiles,
  type LinkedInImportPreview,
} from "@/lib/linkedinParser";
import { recordSyncLog } from "@/lib/supabase/syncLogs";
import { usePortfolioAdmin } from "@/components/admin/AdminContext";
import type {
  CertUrlCandidate,
  GitHubRepoCandidate,
  PortfolioAchievement,
  PortfolioCertification,
  PortfolioProject,
  PortfolioSkillGroup,
  SyncChangeItem,
} from "@/types/portfolio";

type SyncTab = "github" | "linkedin" | "cert-url" | "history";

function formatTimestamp(iso?: string): string {
  if (!iso) return "Never synced yet";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function SyncProfilesModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { bundle, setBundle, userEmail, notify } = usePortfolioAdmin();
  const [tab, setTab] = useState<SyncTab>("github");

  // GitHub state
  const [ghUsername, setGhUsername] = useState("");
  const [ghLoading, setGhLoading] = useState(false);
  const [ghSaving, setGhSaving] = useState(false);
  const [ghError, setGhError] = useState<string | null>(null);
  const [ghMeta, setGhMeta] = useState<{
    username: string;
    tokenConfigured: boolean;
    recentActivity: Array<{ type: string; repo: string; date: string }>;
  } | null>(null);
  const [ghCandidates, setGhCandidates] = useState<GitHubRepoCandidate[]>([]);
  const [ghSelected, setGhSelected] = useState<Set<string>>(new Set());

  // LinkedIn state
  const liInputRef = useRef<HTMLInputElement>(null);
  const [liLoading, setLiLoading] = useState(false);
  const [liSaving, setLiSaving] = useState(false);
  const [liError, setLiError] = useState<string | null>(null);
  const [liPreview, setLiPreview] = useState<LinkedInImportPreview | null>(
    null
  );
  const [liSelectedCerts, setLiSelectedCerts] = useState<Set<string>>(
    new Set()
  );
  const [liSelectedSkills, setLiSelectedSkills] = useState<Set<string>>(
    new Set()
  );
  const [liSelectedPositions, setLiSelectedPositions] = useState<Set<string>>(
    new Set()
  );

  // Cert URL state
  const [certUrlInput, setCertUrlInput] = useState("");
  const [certLoading, setCertLoading] = useState(false);
  const [certSaving, setCertSaving] = useState(false);
  const [certError, setCertError] = useState<string | null>(null);
  const [certWarning, setCertWarning] = useState<string | null>(null);
  const [certCandidate, setCertCandidate] = useState<CertUrlCandidate | null>(
    null
  );

  const lastSyncedAt = bundle.syncLogs[0]?.syncedAt;

  // ---------------- GitHub Fetch & Approve ----------------
  const handleFetchGitHub = async (e: FormEvent) => {
    e.preventDefault();
    setGhError(null);
    setGhLoading(true);
    try {
      const res = await fetch("/api/admin/sync/github", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: ghUsername.trim() }),
      });
      const rawText = await res.text();
      let data: Record<string, unknown> = {};
      try {
        data = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        data = { error: rawText || `Server error (${res.status})` };
      }
      if (!res.ok) {
        setGhError(
          String(data.error ?? "Failed to pull GitHub repositories.")
        );
        return;
      }

      const candidates = (data.candidates ?? []) as GitHubRepoCandidate[];
      setGhMeta({
        username: String(data.username ?? ""),
        tokenConfigured: Boolean(data.tokenConfigured),
        recentActivity:
          (data.recentActivity as Array<{
            type: string;
            repo: string;
            date: string;
          }>) ?? [],
      });
      setGhCandidates(candidates);
      setGhSelected(
        new Set(
          candidates
            .filter((c) => !c.isFork && c.action !== "unchanged")
            .slice(0, 8)
            .map((c) => c.repoUrl)
        )
      );
    } catch (err) {
      setGhError(
        err instanceof Error ? err.message : "Network error pulling GitHub."
      );
    } finally {
      setGhLoading(false);
    }
  };

  const handleApproveGitHub = async () => {
    const chosen = ghCandidates.filter((c) => ghSelected.has(c.repoUrl));
    if (chosen.length === 0) return;

    setGhSaving(true);
    setGhError(null);
    const supabase = createClient();

    let nextSort =
      bundle.projects.length > 0
        ? Math.max(...bundle.projects.map((p) => p.sortOrder)) + 1
        : 0;

    const updatedProjects = [...bundle.projects];
    const changes: SyncChangeItem[] = [];
    let addedCount = 0;
    let updatedCount = 0;

    try {
      for (const item of chosen) {
        if (item.existingId) {
          const { error } = await supabase
            .from("portfolio_projects")
            .update({
              title: item.title,
              category: item.category,
              summary: item.summary,
              impact: item.impact,
              tech: item.tech,
              live_url: item.liveUrl,
              repo_url: item.repoUrl,
              updated_at: new Date().toISOString(),
            })
            .eq("id", item.existingId);

          if (error) throw new Error(error.message);

          const idx = updatedProjects.findIndex(
            (p) => p.id === item.existingId
          );
          if (idx >= 0) {
            updatedProjects[idx] = {
              ...updatedProjects[idx],
              title: item.title,
              category: item.category,
              summary: item.summary,
              impact: item.impact,
              tech: item.tech,
              liveUrl: item.liveUrl,
              repoUrl: item.repoUrl,
            };
          }
          updatedCount += 1;
          changes.push({
            action: "updated",
            entity: "project",
            title: item.title,
            detail: `${item.impact} · ${item.latestActivity}`,
          });
        } else {
          const { data, error } = await supabase
            .from("portfolio_projects")
            .insert({
              title: item.title,
              category: item.category,
              summary: item.summary,
              impact: item.impact,
              tech: item.tech,
              live_url: item.liveUrl,
              repo_url: item.repoUrl,
              accent: "from-cyan-400/20 to-indigo-500/20",
              sort_order: nextSort,
            })
            .select("*")
            .single();

          if (error || !data) {
            throw new Error(error?.message ?? "Failed to insert project.");
          }

          const created: PortfolioProject = {
            id: String(data.id),
            title: String(data.title),
            category: String(data.category),
            summary: String(data.summary),
            impact: String(data.impact),
            tech: Array.isArray(data.tech) ? data.tech.map(String) : [],
            imageUrl: data.image_url ? String(data.image_url) : null,
            liveUrl: String(data.live_url ?? ""),
            repoUrl: String(data.repo_url ?? ""),
            accent: String(data.accent ?? "from-cyan-400/20 to-indigo-500/20"),
            sortOrder: Number(data.sort_order ?? nextSort),
          };
          nextSort += 1;
          updatedProjects.push(created);
          addedCount += 1;
          changes.push({
            action: "added",
            entity: "project",
            title: item.title,
            detail: `${item.language ?? "Multi-lang"} · ${item.stars} ★`,
          });
        }
      }

      const logEntry = await recordSyncLog({
        source: "github",
        summary: `GitHub sync (${ghMeta?.username ?? "owner"}): ${addedCount} added, ${updatedCount} updated`,
        addedCount,
        updatedCount,
        changes,
        syncedBy: userEmail ?? "admin",
      });

      setBundle((prev) => ({
        ...prev,
        projects: updatedProjects,
        syncLogs: logEntry ? [logEntry, ...prev.syncLogs] : prev.syncLogs,
      }));
      setGhCandidates([]);
      setGhSelected(new Set());
      notify(`GitHub synced: ${addedCount} added, ${updatedCount} updated`);
    } catch (err) {
      setGhError(
        err instanceof Error ? err.message : "Failed to save GitHub items."
      );
    } finally {
      setGhSaving(false);
    }
  };

  // ---------------- LinkedIn ZIP / CSV Upload & Approve ----------------
  const handleLinkedInFiles = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    setLiError(null);
    setLiLoading(true);
    try {
      const preview = await parseLinkedInExportFiles(files, bundle);
      if (preview.filesDetected.length === 0) {
        setLiError(
          "No Certifications.csv, Skills.csv, or Positions.csv found in the uploaded file(s)."
        );
        setLiPreview(null);
        return;
      }
      setLiPreview(preview);
      setLiSelectedCerts(new Set(preview.certifications.map((c) => c.id)));
      setLiSelectedSkills(
        new Set(
          preview.skills.filter((s) => s.action === "add").map((s) => s.id)
        )
      );
      setLiSelectedPositions(new Set(preview.positions.map((p) => p.id)));
    } catch (err) {
      setLiError(
        err instanceof Error
          ? err.message
          : "Failed to parse LinkedIn export archive."
      );
    } finally {
      setLiLoading(false);
      if (liInputRef.current) liInputRef.current.value = "";
    }
  };

  const handleApproveLinkedIn = async () => {
    if (!liPreview) return;
    const chosenCerts = liPreview.certifications.filter((c) =>
      liSelectedCerts.has(c.id)
    );
    const chosenSkills = liPreview.skills.filter((s) =>
      liSelectedSkills.has(s.id)
    );
    const chosenPositions = liPreview.positions.filter((p) =>
      liSelectedPositions.has(p.id)
    );

    if (
      chosenCerts.length === 0 &&
      chosenSkills.length === 0 &&
      chosenPositions.length === 0
    ) {
      return;
    }

    setLiSaving(true);
    setLiError(null);
    const supabase = createClient();

    const updatedCerts = [...bundle.certifications];
    const updatedAchievements = [...bundle.achievements];
    let updatedSkillGroups = [...bundle.skillGroups];
    const changes: SyncChangeItem[] = [];
    let addedCount = 0;
    let updatedCount = 0;

    try {
      let nextCertSort =
        updatedCerts.length > 0
          ? Math.max(...updatedCerts.map((c) => c.sortOrder)) + 1
          : 0;

      for (const cert of chosenCerts) {
        if (cert.existingId) {
          const { error } = await supabase
            .from("portfolio_certifications")
            .update({
              title: cert.title,
              issuer: cert.issuer,
              year: cert.year,
              credential_id: cert.credentialId,
              verify_url: cert.verifyUrl,
              updated_at: new Date().toISOString(),
            })
            .eq("id", cert.existingId);
          if (error) throw new Error(error.message);

          const idx = updatedCerts.findIndex((c) => c.id === cert.existingId);
          if (idx >= 0) {
            updatedCerts[idx] = {
              ...updatedCerts[idx],
              title: cert.title,
              issuer: cert.issuer,
              year: cert.year,
              credentialId: cert.credentialId,
              verifyUrl: cert.verifyUrl,
            };
          }
          updatedCount += 1;
          changes.push({
            action: "updated",
            entity: "certification",
            title: cert.title,
            detail: `${cert.issuer} (${cert.year})`,
          });
        } else {
          const { data, error } = await supabase
            .from("portfolio_certifications")
            .insert({
              title: cert.title,
              issuer: cert.issuer,
              year: cert.year,
              credential_id: cert.credentialId,
              skills: [],
              verify_url: cert.verifyUrl,
              sort_order: nextCertSort,
            })
            .select("*")
            .single();
          if (error || !data) {
            throw new Error(error?.message ?? "Failed to save certification.");
          }
          const created: PortfolioCertification = {
            id: String(data.id),
            title: String(data.title),
            issuer: String(data.issuer),
            year: String(data.year),
            credentialId: String(data.credential_id),
            skills: [],
            imageUrl: null,
            verifyUrl: String(data.verify_url ?? ""),
            sortOrder: Number(data.sort_order ?? nextCertSort),
          };
          nextCertSort += 1;
          updatedCerts.push(created);
          addedCount += 1;
          changes.push({
            action: "added",
            entity: "certification",
            title: cert.title,
            detail: `${cert.issuer} (${cert.year})`,
          });
        }
      }

      if (chosenSkills.length > 0) {
        const existingGroup = updatedSkillGroups.find(
          (g) => g.category.toLowerCase() === "linkedin imported skills"
        );
        const newSkillItems = chosenSkills.map((s) => ({
          name: s.name,
          level: 85,
        }));

        if (existingGroup) {
          const existingNames = new Set(
            existingGroup.items.map((i) => i.name.toLowerCase())
          );
          const mergedItems = [
            ...existingGroup.items,
            ...newSkillItems.filter(
              (i) => !existingNames.has(i.name.toLowerCase())
            ),
          ];
          const { error } = await supabase
            .from("portfolio_skill_groups")
            .update({
              items: mergedItems,
              updated_at: new Date().toISOString(),
            })
            .eq("id", existingGroup.id);
          if (error) throw new Error(error.message);

          updatedSkillGroups = updatedSkillGroups.map((g) =>
            g.id === existingGroup.id ? { ...g, items: mergedItems } : g
          );
          updatedCount += chosenSkills.length;
          changes.push({
            action: "updated",
            entity: "skill",
            title: "LinkedIn Imported Skills",
            detail: `Merged ${chosenSkills.length} skills`,
          });
        } else {
          const nextSkillSort =
            updatedSkillGroups.length > 0
              ? Math.max(...updatedSkillGroups.map((g) => g.sortOrder)) + 1
              : 0;
          const { data, error } = await supabase
            .from("portfolio_skill_groups")
            .insert({
              category: "LinkedIn Imported Skills",
              tagline: "Imported from LinkedIn data export",
              items: newSkillItems,
              sort_order: nextSkillSort,
            })
            .select("*")
            .single();
          if (error || !data) {
            throw new Error(error?.message ?? "Failed to save skills group.");
          }
          const createdGroup: PortfolioSkillGroup = {
            id: String(data.id),
            category: String(data.category),
            tagline: String(data.tagline),
            items: newSkillItems,
            sortOrder: Number(data.sort_order ?? nextSkillSort),
          };
          updatedSkillGroups.push(createdGroup);
          addedCount += chosenSkills.length;
          changes.push({
            action: "added",
            entity: "skill",
            title: "LinkedIn Imported Skills",
            detail: `Added ${chosenSkills.length} skills`,
          });
        }
      }

      let nextAchSort =
        updatedAchievements.length > 0
          ? Math.max(...updatedAchievements.map((a) => a.sortOrder)) + 1
          : 0;

      for (const pos of chosenPositions) {
        if (pos.existingId) {
          const { error } = await supabase
            .from("portfolio_achievements")
            .update({
              title: pos.title,
              context: pos.context,
              year: pos.year,
              metric: pos.metric,
              description: pos.description,
              updated_at: new Date().toISOString(),
            })
            .eq("id", pos.existingId);
          if (error) throw new Error(error.message);

          const idx = updatedAchievements.findIndex(
            (a) => a.id === pos.existingId
          );
          if (idx >= 0) {
            updatedAchievements[idx] = {
              ...updatedAchievements[idx],
              title: pos.title,
              context: pos.context,
              year: pos.year,
              metric: pos.metric,
              description: pos.description,
            };
          }
          updatedCount += 1;
          changes.push({
            action: "updated",
            entity: "achievement",
            title: pos.title,
            detail: pos.metric,
          });
        } else {
          const { data, error } = await supabase
            .from("portfolio_achievements")
            .insert({
              title: pos.title,
              context: pos.context,
              year: pos.year,
              metric: pos.metric,
              description: pos.description,
              sort_order: nextAchSort,
            })
            .select("*")
            .single();
          if (error || !data) {
            throw new Error(error?.message ?? "Failed to save position.");
          }
          const createdAch: PortfolioAchievement = {
            id: String(data.id),
            title: String(data.title),
            context: String(data.context),
            year: String(data.year),
            metric: String(data.metric),
            description: String(data.description),
            imageUrl: null,
            sortOrder: Number(data.sort_order ?? nextAchSort),
          };
          nextAchSort += 1;
          updatedAchievements.push(createdAch);
          addedCount += 1;
          changes.push({
            action: "added",
            entity: "achievement",
            title: pos.title,
            detail: pos.metric,
          });
        }
      }

      const logEntry = await recordSyncLog({
        source: "linkedin",
        summary: `LinkedIn export import: ${addedCount} added, ${updatedCount} updated`,
        addedCount,
        updatedCount,
        changes,
        syncedBy: userEmail ?? "admin",
      });

      setBundle((prev) => ({
        ...prev,
        certifications: updatedCerts,
        skillGroups: updatedSkillGroups,
        achievements: updatedAchievements,
        syncLogs: logEntry ? [logEntry, ...prev.syncLogs] : prev.syncLogs,
      }));
      setLiPreview(null);
      notify(`LinkedIn imported: ${addedCount} added, ${updatedCount} updated`);
    } catch (err) {
      setLiError(
        err instanceof Error ? err.message : "Failed to save LinkedIn items."
      );
    } finally {
      setLiSaving(false);
    }
  };

  // ---------------- Cert URL (Credly / Coursera) ----------------
  const handleFetchCertUrl = async (e: FormEvent) => {
    e.preventDefault();
    setCertError(null);
    setCertWarning(null);
    setCertCandidate(null);
    setCertLoading(true);

    try {
      const res = await fetch("/api/admin/sync/cert-url", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: certUrlInput.trim() }),
      });
      const rawText = await res.text();
      let data: Record<string, unknown> = {};
      try {
        data = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        data = { error: rawText || `Server error (${res.status})` };
      }
      if (!res.ok) {
        setCertError(
          String(data.error ?? "Failed to parse certification URL.")
        );
        return;
      }
      setCertCandidate(data.candidate as CertUrlCandidate);
      setCertWarning(data.warning ? String(data.warning) : null);
    } catch (err) {
      setCertError(
        err instanceof Error ? err.message : "Network error reading URL."
      );
    } finally {
      setCertLoading(false);
    }
  };

  const handleApproveCertUrl = async (e: FormEvent) => {
    e.preventDefault();
    if (!certCandidate) return;

    setCertSaving(true);
    setCertError(null);
    const supabase = createClient();

    try {
      let addedCount = 0;
      let updatedCount = 0;
      const updatedCerts = [...bundle.certifications];

      if (certCandidate.existingId) {
        const { error } = await supabase
          .from("portfolio_certifications")
          .update({
            title: certCandidate.title.trim(),
            issuer: certCandidate.issuer.trim(),
            year: certCandidate.year.trim(),
            credential_id: certCandidate.credentialId.trim(),
            skills: certCandidate.skills,
            verify_url: certCandidate.verifyUrl.trim(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", certCandidate.existingId);
        if (error) throw new Error(error.message);

        const idx = updatedCerts.findIndex(
          (c) => c.id === certCandidate.existingId
        );
        if (idx >= 0) {
          updatedCerts[idx] = {
            ...updatedCerts[idx],
            title: certCandidate.title.trim(),
            issuer: certCandidate.issuer.trim(),
            year: certCandidate.year.trim(),
            credentialId: certCandidate.credentialId.trim(),
            skills: certCandidate.skills,
            verifyUrl: certCandidate.verifyUrl.trim(),
          };
        }
        updatedCount = 1;
      } else {
        const nextSort =
          updatedCerts.length > 0
            ? Math.max(...updatedCerts.map((c) => c.sortOrder)) + 1
            : 0;
        const { data, error } = await supabase
          .from("portfolio_certifications")
          .insert({
            title: certCandidate.title.trim(),
            issuer: certCandidate.issuer.trim(),
            year: certCandidate.year.trim(),
            credential_id: certCandidate.credentialId.trim(),
            skills: certCandidate.skills,
            verify_url: certCandidate.verifyUrl.trim(),
            sort_order: nextSort,
          })
          .select("*")
          .single();
        if (error || !data) {
          throw new Error(error?.message ?? "Failed to save certification.");
        }

        updatedCerts.push({
          id: String(data.id),
          title: String(data.title),
          issuer: String(data.issuer),
          year: String(data.year),
          credentialId: String(data.credential_id),
          skills: Array.isArray(data.skills) ? data.skills.map(String) : [],
          imageUrl: null,
          verifyUrl: String(data.verify_url ?? ""),
          sortOrder: Number(data.sort_order ?? nextSort),
        });
        addedCount = 1;
      }

      const logEntry = await recordSyncLog({
        source: "certification_url",
        summary: `${certCandidate.provider === "credly" ? "Credly" : "Coursera"} cert ${addedCount ? "added" : "updated"}: ${certCandidate.title}`,
        addedCount,
        updatedCount,
        changes: [
          {
            action: addedCount ? "added" : "updated",
            entity: "certification",
            title: certCandidate.title,
            detail: `${certCandidate.issuer} · ${certCandidate.year}`,
          },
        ],
        syncedBy: userEmail ?? "admin",
      });

      setBundle((prev) => ({
        ...prev,
        certifications: updatedCerts,
        syncLogs: logEntry ? [logEntry, ...prev.syncLogs] : prev.syncLogs,
      }));
      setCertCandidate(null);
      setCertUrlInput("");
      setCertWarning(null);
      notify("Certification saved from URL");
    } catch (err) {
      setCertError(
        err instanceof Error ? err.message : "Failed to save certification."
      );
    } finally {
      setCertSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-md sm:p-6"
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.98 }}
            transition={{ duration: 0.22 }}
            className="glass-panel flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-cyan-400/35"
          >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-6 py-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <RefreshCw className="h-4 w-4 text-cyan-400" />
                  <h2 className="text-lg font-bold text-white">
                    Sync My Profiles
                  </h2>
                </div>
                <p className="mt-1 flex items-center gap-1.5 font-mono text-xs text-slate-400">
                  <Clock className="h-3.5 w-3.5 text-cyan-400/80" />
                  <span>Last synced: {formatTimestamp(lastSyncedAt)}</span>
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-white/10 bg-slate-900/70 p-2 text-slate-300 hover:border-cyan-400/40 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-white/10 bg-slate-950/50 px-6 py-3">
              {[
                { id: "github" as const, label: "GitHub API", icon: GitBranch },
                {
                  id: "linkedin" as const,
                  label: "LinkedIn Export",
                  icon: FileArchive,
                },
                {
                  id: "cert-url" as const,
                  label: "Credly / Coursera URL",
                  icon: Link2,
                },
                {
                  id: "history" as const,
                  label: `Change Log (${bundle.syncLogs.length})`,
                  icon: History,
                },
              ].map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono text-xs transition-colors ${
                      active
                        ? "bg-gradient-to-r from-cyan-400 to-indigo-400 font-semibold text-slate-950"
                        : "border border-white/10 bg-slate-900/60 text-slate-300 hover:border-cyan-400/40 hover:text-white"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-6">
              {/* TAB 1: GITHUB */}
              {tab === "github" && (
                <div className="space-y-5">
                  <form
                    onSubmit={handleFetchGitHub}
                    className="flex flex-wrap items-end gap-3"
                  >
                    <div className="min-w-[220px] flex-1">
                      <label className="mb-1.5 block font-mono text-[11px] text-slate-300 uppercase">
                        GitHub Username (optional if GITHUB_TOKEN /
                        GITHUB_USERNAME set in env)
                      </label>
                      <input
                        type="text"
                        value={ghUsername}
                        onChange={(e) => setGhUsername(e.target.value)}
                        placeholder="e.g. octocat"
                        className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cyan-400/60 focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={ghLoading}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 px-5 py-2.5 text-xs font-semibold text-slate-950 disabled:opacity-60"
                    >
                      {ghLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <RefreshCw className="h-4 w-4" />
                      )}
                      <span>Pull Repositories</span>
                    </button>
                  </form>

                  {ghError && (
                    <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
                      {ghError}
                    </p>
                  )}

                  {ghMeta && (
                    <div className="rounded-2xl border border-white/10 bg-slate-950/50 p-4 text-xs text-slate-300">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-cyan-300">
                          @{ghMeta.username} ·{" "}
                          {ghMeta.tokenConfigured
                            ? "Authenticated via GITHUB_TOKEN"
                            : "Public API (add GITHUB_TOKEN in .env.local for higher limits)"}
                        </span>
                        <span className="font-mono text-slate-400">
                          {ghCandidates.length} repos scanned
                        </span>
                      </div>
                      {ghMeta.recentActivity.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {ghMeta.recentActivity.map((ev, i) => (
                            <span
                              key={i}
                              className="rounded-lg border border-white/10 bg-slate-900/70 px-2.5 py-1 font-mono text-[11px] text-slate-400"
                            >
                              {ev.type} → {ev.repo} ({ev.date})
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {ghCandidates.length > 0 && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-mono text-xs text-slate-300 uppercase">
                          Review Repositories ({ghSelected.size} selected)
                        </p>
                        <button
                          type="button"
                          disabled={ghSaving || ghSelected.size === 0}
                          onClick={handleApproveGitHub}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2 font-mono text-xs font-semibold text-slate-950 disabled:opacity-50"
                        >
                          {ghSaving ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Check className="h-3.5 w-3.5" />
                          )}
                          <span>Approve & Save Selected</span>
                        </button>
                      </div>

                      <div className="grid gap-3">
                        {ghCandidates.map((repo) => {
                          const checked = ghSelected.has(repo.repoUrl);
                          return (
                            <label
                              key={repo.repoUrl}
                              className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-colors ${
                                checked
                                  ? "border-cyan-400/50 bg-cyan-950/20"
                                  : "border-white/10 bg-slate-950/50 hover:border-white/20"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setGhSelected((prev) => {
                                    const next = new Set(prev);
                                    if (next.has(repo.repoUrl)) {
                                      next.delete(repo.repoUrl);
                                    } else {
                                      next.add(repo.repoUrl);
                                    }
                                    return next;
                                  })
                                }
                                className="mt-1 accent-cyan-400"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-semibold text-white">
                                    {repo.title}
                                  </span>
                                  <div className="flex items-center gap-2 font-mono text-[11px]">
                                    <span className="inline-flex items-center gap-1 text-amber-300">
                                      <Star className="h-3 w-3" />
                                      {repo.stars}
                                    </span>
                                    <span
                                      className={`rounded-full px-2 py-0.5 uppercase ${
                                        repo.action === "add"
                                          ? "bg-emerald-400/15 text-emerald-300"
                                          : repo.action === "update"
                                            ? "bg-cyan-400/15 text-cyan-300"
                                            : "bg-slate-700/60 text-slate-300"
                                      }`}
                                    >
                                      {repo.action}
                                    </span>
                                  </div>
                                </div>
                                <p className="mt-1 text-xs text-slate-300">
                                  {repo.summary}
                                </p>
                                <div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-400">
                                  <span>{repo.category}</span>
                                  <span>·</span>
                                  <span>{repo.latestActivity}</span>
                                  {repo.tech.map((t) => (
                                    <span
                                      key={t}
                                      className="rounded border border-white/10 bg-slate-900 px-1.5 py-0.5 text-slate-300"
                                    >
                                      {t}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: LINKEDIN EXPORT */}
              {tab === "linkedin" && (
                <div className="space-y-5">
                  <div className="rounded-2xl border border-dashed border-cyan-400/35 bg-slate-950/50 p-6 text-center">
                    <input
                      ref={liInputRef}
                      type="file"
                      multiple
                      accept=".zip,.csv"
                      onChange={handleLinkedInFiles}
                      className="hidden"
                    />
                    <FileArchive className="mx-auto h-8 w-8 text-cyan-400" />
                    <h3 className="mt-3 text-sm font-semibold text-white">
                      Import LinkedIn Data Export (ZIP or CSV)
                    </h3>
                    <p className="mx-auto mt-1 max-w-lg text-xs text-slate-400">
                      No scraping. Upload your official LinkedIn data export{" "}
                      <code className="text-cyan-200">.zip</code> archive or{" "}
                      <code className="text-cyan-200">Certifications.csv</code>,{" "}
                      <code className="text-cyan-200">Skills.csv</code>, and{" "}
                      <code className="text-cyan-200">Positions.csv</code> to
                      review before saving.
                    </p>
                    <button
                      type="button"
                      disabled={liLoading}
                      onClick={() => liInputRef.current?.click()}
                      className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 px-5 py-2.5 text-xs font-semibold text-slate-950"
                    >
                      {liLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Upload className="h-4 w-4" />
                      )}
                      <span>Choose LinkedIn ZIP / CSV</span>
                    </button>
                  </div>

                  {liError && (
                    <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
                      {liError}
                    </p>
                  )}

                  {liPreview && (
                    <div className="space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="font-mono text-xs text-cyan-300">
                          Parsed: {liPreview.filesDetected.join(", ")}
                        </span>
                        <button
                          type="button"
                          disabled={liSaving}
                          onClick={handleApproveLinkedIn}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2 font-mono text-xs font-semibold text-slate-950 disabled:opacity-50"
                        >
                          {liSaving ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Check className="h-3.5 w-3.5" />
                          )}
                          <span>Approve & Save Selected</span>
                        </button>
                      </div>

                      {liPreview.certifications.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="font-mono text-xs text-slate-300 uppercase">
                            Certifications ({liSelectedCerts.size}/
                            {liPreview.certifications.length})
                          </h4>
                          {liPreview.certifications.map((cert) => (
                            <label
                              key={cert.id}
                              className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-950/50 px-4 py-2.5 text-xs"
                            >
                              <div className="flex items-center gap-3">
                                <input
                                  type="checkbox"
                                  checked={liSelectedCerts.has(cert.id)}
                                  onChange={() =>
                                    setLiSelectedCerts((prev) => {
                                      const next = new Set(prev);
                                      if (next.has(cert.id)) next.delete(cert.id);
                                      else next.add(cert.id);
                                      return next;
                                    })
                                  }
                                  className="accent-cyan-400"
                                />
                                <div>
                                  <p className="font-medium text-white">
                                    {cert.title}
                                  </p>
                                  <p className="text-slate-400">
                                    {cert.issuer} · {cert.year}
                                  </p>
                                </div>
                              </div>
                              <span className="rounded-full bg-cyan-400/15 px-2 py-0.5 font-mono text-[10px] text-cyan-200 uppercase">
                                {cert.action}
                              </span>
                            </label>
                          ))}
                        </div>
                      )}

                      {liPreview.skills.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="font-mono text-xs text-slate-300 uppercase">
                            Skills ({liSelectedSkills.size}/
                            {liPreview.skills.length})
                          </h4>
                          <div className="flex flex-wrap gap-2">
                            {liPreview.skills.map((skill) => {
                              const checked = liSelectedSkills.has(skill.id);
                              return (
                                <button
                                  key={skill.id}
                                  type="button"
                                  onClick={() =>
                                    setLiSelectedSkills((prev) => {
                                      const next = new Set(prev);
                                      if (next.has(skill.id))
                                        next.delete(skill.id);
                                      else next.add(skill.id);
                                      return next;
                                    })
                                  }
                                  className={`rounded-full border px-3 py-1 font-mono text-xs transition-colors ${
                                    checked
                                      ? "border-cyan-400/60 bg-cyan-400/20 text-cyan-200"
                                      : "border-white/10 bg-slate-900/60 text-slate-400"
                                  }`}
                                >
                                  {checked ? "✓ " : "+ "}
                                  {skill.name}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {liPreview.positions.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="font-mono text-xs text-slate-300 uppercase">
                            Positions → Achievements (
                            {liSelectedPositions.size}/
                            {liPreview.positions.length})
                          </h4>
                          {liPreview.positions.map((pos) => (
                            <label
                              key={pos.id}
                              className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-950/50 px-4 py-2.5 text-xs"
                            >
                              <div className="flex items-center gap-3">
                                <input
                                  type="checkbox"
                                  checked={liSelectedPositions.has(pos.id)}
                                  onChange={() =>
                                    setLiSelectedPositions((prev) => {
                                      const next = new Set(prev);
                                      if (next.has(pos.id)) next.delete(pos.id);
                                      else next.add(pos.id);
                                      return next;
                                    })
                                  }
                                  className="accent-cyan-400"
                                />
                                <div>
                                  <p className="font-medium text-white">
                                    {pos.title}
                                  </p>
                                  <p className="text-slate-400">
                                    {pos.metric} · {pos.context}
                                  </p>
                                </div>
                              </div>
                              <span className="rounded-full bg-indigo-400/15 px-2 py-0.5 font-mono text-[10px] text-indigo-200 uppercase">
                                {pos.action}
                              </span>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: CREDLY / COURSERA CERT URL */}
              {tab === "cert-url" && (
                <div className="space-y-5">
                  <form
                    onSubmit={handleFetchCertUrl}
                    className="flex flex-wrap items-end gap-3"
                  >
                    <div className="min-w-[240px] flex-1">
                      <label className="mb-1.5 block font-mono text-[11px] text-slate-300 uppercase">
                        Credly or Coursera Certificate URL
                      </label>
                      <input
                        type="url"
                        required
                        value={certUrlInput}
                        onChange={(e) => setCertUrlInput(e.target.value)}
                        placeholder="https://www.credly.com/badges/... or https://www.coursera.org/account/accomplishments/..."
                        className="w-full rounded-xl border border-white/10 bg-slate-950/75 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cyan-400/60 focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={certLoading}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 px-5 py-2.5 text-xs font-semibold text-slate-950 disabled:opacity-60"
                    >
                      {certLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Award className="h-4 w-4" />
                      )}
                      <span>Fetch Certificate</span>
                    </button>
                  </form>

                  {certError && (
                    <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
                      {certError}
                    </p>
                  )}

                  {certWarning && (
                    <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
                      {certWarning}
                    </p>
                  )}

                  {certCandidate && (
                    <form
                      onSubmit={handleApproveCertUrl}
                      className="grid gap-4 rounded-2xl border border-cyan-400/35 bg-slate-950/60 p-5 sm:grid-cols-2"
                    >
                      <div className="flex items-center justify-between sm:col-span-2">
                        <span className="font-mono text-xs text-cyan-300 uppercase">
                          Review Imported Certification ({certCandidate.action})
                        </span>
                      </div>

                      <div>
                        <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                          Title
                        </label>
                        <input
                          type="text"
                          required
                          value={certCandidate.title}
                          onChange={(e) =>
                            setCertCandidate((c) =>
                              c ? { ...c, title: e.target.value } : null
                            )
                          }
                          className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                          Issuer
                        </label>
                        <input
                          type="text"
                          required
                          value={certCandidate.issuer}
                          onChange={(e) =>
                            setCertCandidate((c) =>
                              c ? { ...c, issuer: e.target.value } : null
                            )
                          }
                          className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                          Date / Year
                        </label>
                        <input
                          type="text"
                          required
                          value={certCandidate.year}
                          onChange={(e) =>
                            setCertCandidate((c) =>
                              c ? { ...c, year: e.target.value } : null
                            )
                          }
                          className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                          Credential ID
                        </label>
                        <input
                          type="text"
                          required
                          value={certCandidate.credentialId}
                          onChange={(e) =>
                            setCertCandidate((c) =>
                              c ? { ...c, credentialId: e.target.value } : null
                            )
                          }
                          className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="mb-1 block font-mono text-[11px] text-slate-300 uppercase">
                          Verification Link
                        </label>
                        <input
                          type="url"
                          required
                          value={certCandidate.verifyUrl}
                          onChange={(e) =>
                            setCertCandidate((c) =>
                              c ? { ...c, verifyUrl: e.target.value } : null
                            )
                          }
                          className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white"
                        />
                      </div>

                      <div className="flex justify-end sm:col-span-2">
                        <button
                          type="submit"
                          disabled={certSaving}
                          className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-2.5 font-mono text-xs font-semibold text-slate-950"
                        >
                          {certSaving ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Check className="h-4 w-4" />
                          )}
                          <span>Approve & Save Certification</span>
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}

              {/* TAB 4: CHANGE LOG */}
              {tab === "history" && (
                <div className="space-y-3">
                  {bundle.syncLogs.length === 0 ? (
                    <div className="rounded-2xl border border-white/10 bg-slate-950/50 p-8 text-center text-sm text-slate-400">
                      No sync operations logged yet. Run a GitHub sync, LinkedIn
                      export import, or Credly/Coursera URL import to see a
                      detailed change log here.
                    </div>
                  ) : (
                    bundle.syncLogs.map((log) => (
                      <div
                        key={log.id}
                        className="rounded-2xl border border-white/10 bg-slate-950/55 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="rounded-full border border-cyan-400/30 bg-cyan-400/10 px-2.5 py-0.5 font-mono text-[10px] text-cyan-200 uppercase">
                              {log.source.replace("_", " ")}
                            </span>
                            <span className="text-sm font-semibold text-white">
                              {log.summary}
                            </span>
                          </div>
                          <span className="font-mono text-xs text-slate-400">
                            {formatTimestamp(log.syncedAt)}
                          </span>
                        </div>

                        {log.changes.length > 0 && (
                          <ul className="mt-3 space-y-1.5 border-t border-white/10 pt-3">
                            {log.changes.map((chg, idx) => (
                              <li
                                key={idx}
                                className="flex flex-wrap items-center gap-2 font-mono text-xs text-slate-300"
                              >
                                <span
                                  className={
                                    chg.action === "added"
                                      ? "text-emerald-300"
                                      : "text-cyan-300"
                                  }
                                >
                                  [{chg.action.toUpperCase()}]
                                </span>
                                <span className="text-slate-400">
                                  {chg.entity}:
                                </span>
                                <span className="font-semibold text-white">
                                  {chg.title}
                                </span>
                                <span className="text-slate-500">
                                  ({chg.detail})
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
