import { Suspense } from "react";
import { connection } from "next/server";
import { getPortfolioPageData } from "@/lib/supabase/portfolio";
import { Background3D } from "@/components/three/Background3D";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";

async function AdminContent() {
  await connection();
  const result = await getPortfolioPageData();

  if (result.status !== "ready" || !result.data) {
    return (
      <div className="glass-panel mx-auto max-w-lg rounded-3xl p-8 text-center">
        <h1 className="text-xl font-bold text-white">
          Portfolio Database Not Ready
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          {result.errorMessage ??
            "Initialize your Supabase tables first before opening Admin Studio."}
        </p>
      </div>
    );
  }

  return (
    <AdminDashboardClient
      initialBundle={result.data}
      isAdmin={result.isAdmin}
      userEmail={result.userEmail}
    />
  );
}

export default function AdminPage() {
  return (
    <div className="relative min-h-screen">
      <Background3D />
      <div className="relative z-10">
        <Suspense
          fallback={
            <div className="flex min-h-screen items-center justify-center">
              <div className="h-10 w-10 animate-spin rounded-full border-2 border-cyan-400/30 border-t-cyan-400" />
            </div>
          }
        >
          <AdminContent />
        </Suspense>
      </div>
    </div>
  );
}
