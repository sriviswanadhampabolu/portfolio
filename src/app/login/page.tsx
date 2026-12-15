import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { Background3D } from "@/components/three/Background3D";
import { LoginCard } from "@/components/admin/LoginCard";

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await connection();
  const params = await searchParams;
  const errorMessage =
    params.error === "auth_callback_failed"
      ? "Magic link verification failed or expired. Please request a new Magic Link."
      : params.error;

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const rawEmail = data?.claims?.email;
  const userEmail = typeof rawEmail === "string" ? rawEmail : null;
  const configuredAdmin = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
  const isAdmin = Boolean(
    userEmail &&
      configuredAdmin &&
      userEmail.trim().toLowerCase() === configuredAdmin
  );

  return (
    <LoginCard
      currentEmail={userEmail}
      isAdmin={isAdmin}
      initialError={errorMessage}
    />
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-12">
      <Background3D />
      <div className="relative z-10 flex w-full justify-center">
        <Suspense
          fallback={
            <div className="glass-panel flex h-64 w-full max-w-md items-center justify-center rounded-3xl">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-cyan-400/30 border-t-cyan-400" />
            </div>
          }
        >
          <LoginContent searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
