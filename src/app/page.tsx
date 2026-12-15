import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { Database, Terminal } from "lucide-react";
import { getPortfolioPageData } from "@/lib/supabase/portfolio";
import { PortfolioShell } from "@/components/PortfolioShell";
import { Background3D } from "@/components/three/Background3D";

async function PortfolioLoader() {
  await connection();
  const result = await getPortfolioPageData();

  if (result.status !== "ready" || !result.data) {
    return (
      <div className="relative flex min-h-screen items-center justify-center px-4 py-16">
        <Background3D />
        <div className="glass-panel relative z-10 max-w-xl rounded-3xl p-8">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3.5 py-1 font-mono text-xs text-amber-200">
            <Database className="h-3.5 w-3.5" />
            <span>Supabase Schema Setup Needed</span>
          </div>
          <h1 className="text-2xl font-bold text-white">
            Initialize your Supabase Portfolio Database
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            {result.errorMessage ??
              "Could not load portfolio tables from Supabase yet."}
          </p>
          <div className="mt-5 rounded-2xl border border-white/10 bg-slate-950/75 p-4 font-mono text-xs text-slate-300">
            <p className="mb-2 flex items-center gap-2 text-cyan-300">
              <Terminal className="h-3.5 w-3.5" />
              <span>Quick 1-Step Setup:</span>
            </p>
            <ol className="list-inside list-decimal space-y-1.5 text-slate-400">
              <li>Open your Supabase Dashboard → SQL Editor.</li>
              <li>
                Paste the contents of{" "}
                <code className="text-cyan-200">supabase/schema.sql</code> and
                click Run.
              </li>
              <li>Reload this page.</li>
            </ol>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/"
              className="rounded-xl bg-gradient-to-r from-cyan-400 to-indigo-500 px-5 py-2.5 text-xs font-semibold text-slate-950"
            >
              Reload Portfolio
            </Link>
            <Link
              href="/login"
              className="rounded-xl border border-white/15 px-5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/5"
            >
              Admin Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <PortfolioShell
      initialBundle={result.data}
      isAdmin={result.isAdmin}
      userEmail={result.userEmail}
    />
  );
}

export default function Home() {
  return (
    <Suspense
      fallback={
        <div className="relative flex min-h-screen items-center justify-center bg-[#030712]">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-cyan-400/30 border-t-cyan-400" />
        </div>
      }
    >
      <PortfolioLoader />
    </Suspense>
  );
}
