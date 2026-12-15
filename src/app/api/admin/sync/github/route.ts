import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/supabase/admin-auth";
import type { GitHubRepoCandidate } from "@/types/portfolio";

interface GitHubRepoApiItem {
  name: string;
  full_name: string;
  description: string | null;
  language: string | null;
  topics?: string[];
  stargazers_count: number;
  pushed_at: string;
  html_url: string;
  homepage: string | null;
  fork: boolean;
  archived: boolean;
}

interface GitHubEventApiItem {
  type: string;
  repo?: { name: string };
  created_at: string;
}

function formatTitleFromRepoName(name: string): string {
  return name
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function inferCategory(language: string | null, topics: string[]): string {
  const hay = [language ?? "", ...topics].join(" ").toLowerCase();
  if (
    hay.includes("three") ||
    hay.includes("webgl") ||
    hay.includes("glsl") ||
    hay.includes("3d")
  ) {
    return "3D & WebGL";
  }
  if (
    hay.includes("ai") ||
    hay.includes("ml") ||
    hay.includes("llm") ||
    hay.includes("python") ||
    hay.includes("pytorch")
  ) {
    return "AI Systems";
  }
  return "Full-Stack";
}

function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function normalizeGitHubUsername(raw: string): string {
  const trimmed = raw.trim().replace(/^@/, "");
  if (!trimmed) return "";
  try {
    if (/^https?:\/\//i.test(trimmed)) {
      const parsed = new URL(trimmed);
      if (parsed.hostname.toLowerCase().includes("github.com")) {
        return parsed.pathname.split("/").filter(Boolean)[0] ?? "";
      }
    }
  } catch {
    // Not a URL, use raw string
  }
  return trimmed;
}

export async function POST(request: Request) {
  const auth = await requireAdminSession();
  if (!auth.ok) return auth.response;

  let body: { username?: string } = {};
  try {
    body = (await request.json()) as { username?: string };
  } catch {
    body = {};
  }

  const token = (process.env.GITHUB_TOKEN ?? "").trim();
  const envUsername = (process.env.GITHUB_USERNAME ?? "").trim();
  let requestedUsername = normalizeGitHubUsername(body.username || envUsername);

  // Fallback: inspect GitHub social link saved in Supabase
  if (!requestedUsername && !token) {
    const { data: socialRows } = await auth.supabase
      .from("portfolio_social_links")
      .select("label, href, handle");
    const ghLink = (socialRows ?? []).find((s) =>
      String(s.href ?? "").toLowerCase().includes("github.com/")
    );
    if (ghLink?.href) {
      requestedUsername = normalizeGitHubUsername(String(ghLink.href));
    }
  }

  if (!requestedUsername && !token) {
    return NextResponse.json(
      {
        error:
          "Please enter your GitHub username (e.g. octocat, without spaces) or set GITHUB_TOKEN / GITHUB_USERNAME in .env.local.",
      },
      { status: 400 }
    );
  }

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "porthfolio-admin-sync",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    let resolvedUsername = requestedUsername;
    if (!resolvedUsername && token) {
      const meRes = await fetch("https://api.github.com/user", {
        headers,
        cache: "no-store",
      });
      if (!meRes.ok) {
        const msg = await meRes.text();
        return NextResponse.json(
          { error: `GitHub API error (${meRes.status}): ${msg}` },
          { status: meRes.status }
        );
      }
      const meData = (await meRes.json()) as { login?: string };
      resolvedUsername = meData.login ?? "";
    }

    // If user typed a display name with spaces, try resolving via GitHub user search
    if (resolvedUsername.includes(" ")) {
      const searchRes = await fetch(
        `https://api.github.com/search/users?q=${encodeURIComponent(
          resolvedUsername
        )}&per_page=1`,
        { headers, cache: "no-store" }
      );
      if (searchRes.ok) {
        const searchData = (await searchRes.json()) as {
          items?: Array<{ login?: string }>;
        };
        if (searchData.items?.[0]?.login) {
          resolvedUsername = searchData.items[0].login;
        }
      }
    }

    if (!resolvedUsername || resolvedUsername.includes(" ")) {
      return NextResponse.json(
        {
          error:
            "Could not find a GitHub account for that name. Please enter your exact GitHub handle (without spaces, e.g. from github.com/your-handle).",
        },
        { status: 404 }
      );
    }

    const reposUrl = `https://api.github.com/users/${encodeURIComponent(
      resolvedUsername
    )}/repos?sort=pushed&direction=desc&per_page=25&type=owner`;

    const eventsUrl = `https://api.github.com/users/${encodeURIComponent(
      resolvedUsername
    )}/events/public?per_page=15`;

    const [reposRes, eventsRes] = await Promise.all([
      fetch(reposUrl, { headers, cache: "no-store" }),
      fetch(eventsUrl, { headers, cache: "no-store" }),
    ]);

    if (!reposRes.ok) {
      const errText = await reposRes.text();
      return NextResponse.json(
        {
          error:
            reposRes.status === 404
              ? `GitHub user "${resolvedUsername}" not found. Check your exact GitHub handle.`
              : `GitHub API returned ${reposRes.status}: ${errText.slice(0, 220)}`,
        },
        { status: reposRes.status }
      );
    }

    const repos = (await reposRes.json()) as GitHubRepoApiItem[];
    const events: GitHubEventApiItem[] = eventsRes.ok
      ? ((await eventsRes.json()) as GitHubEventApiItem[])
      : [];

    const { data: existingRows, error: dbErr } = await auth.supabase
      .from("portfolio_projects")
      .select("id, title, summary, impact, tech, live_url, repo_url");

    if (dbErr) {
      return NextResponse.json({ error: dbErr.message }, { status: 500 });
    }

    const existingList = existingRows ?? [];

    const latestEventMap = new Map<string, string>();
    for (const ev of events) {
      const repoName = ev.repo?.name;
      if (repoName && !latestEventMap.has(repoName)) {
        const cleanType = ev.type.replace(/Event$/, "");
        latestEventMap.set(
          repoName,
          `${cleanType} · ${formatRelativeDate(ev.created_at)}`
        );
      }
    }

    const candidates: GitHubRepoCandidate[] = repos
      .filter((r) => !r.archived)
      .map((repo) => {
        const topics = Array.isArray(repo.topics) ? repo.topics : [];
        const techSet = new Set<string>();
        if (repo.language) techSet.add(repo.language);
        topics.slice(0, 4).forEach((t) => techSet.add(t));
        const tech = Array.from(techSet);

        const title = formatTitleFromRepoName(repo.name);
        const summary =
          repo.description?.trim() ||
          `${title} repository built with ${repo.language ?? "modern tooling"}.`;
        const stars = Number(repo.stargazers_count ?? 0);
        const pushedLabel = formatRelativeDate(repo.pushed_at);
        const latestActivity =
          latestEventMap.get(repo.full_name) ?? `Updated ${pushedLabel}`;
        const impact =
          stars > 0
            ? `${stars} ★ on GitHub · ${pushedLabel}`
            : `Active · ${pushedLabel}`;

        const match = existingList.find(
          (row) =>
            String(row.repo_url ?? "").toLowerCase() ===
              repo.html_url.toLowerCase() ||
            String(row.title ?? "").toLowerCase() === title.toLowerCase()
        );

        let action: GitHubRepoCandidate["action"] = "add";
        if (match) {
          const sameSummary = String(match.summary ?? "") === summary;
          const sameImpact = String(match.impact ?? "") === impact;
          const sameTech =
            JSON.stringify(match.tech ?? []) === JSON.stringify(tech);
          action = sameSummary && sameImpact && sameTech ? "unchanged" : "update";
        }

        return {
          repoUrl: repo.html_url,
          name: repo.name,
          title,
          category: inferCategory(repo.language, topics),
          summary,
          impact,
          tech,
          liveUrl: (repo.homepage ?? "").trim(),
          stars,
          language: repo.language,
          pushedAt: repo.pushed_at,
          latestActivity,
          isFork: repo.fork,
          action,
          existingId: match ? String(match.id) : undefined,
        };
      });

    const recentActivity = events.slice(0, 5).map((ev) => ({
      type: ev.type.replace(/Event$/, ""),
      repo: ev.repo?.name ?? "",
      date: formatRelativeDate(ev.created_at),
    }));

    return NextResponse.json({
      username: resolvedUsername,
      tokenConfigured: Boolean(token),
      recentActivity,
      candidates,
    });
  } catch (err) {
    console.error("GitHub sync error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to contact GitHub REST API.",
      },
      { status: 500 }
    );
  }
}
