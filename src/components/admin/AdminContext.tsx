"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { setPortfolioRoleChoice } from "@/components/layout/RoleSelectorOverlay";
import type { PortfolioBundle } from "@/types/portfolio";

interface AdminContextValue {
  bundle: PortfolioBundle;
  setBundle: React.Dispatch<React.SetStateAction<PortfolioBundle>>;
  isAdmin: boolean;
  userEmail: string | null;
  editMode: boolean;
  setEditMode: React.Dispatch<React.SetStateAction<boolean>>;
  saving: boolean;
  setSaving: React.Dispatch<React.SetStateAction<boolean>>;
  toast: string | null;
  notify: (message: string) => void;
  signOut: () => Promise<void>;
  refreshPage: () => void;
}

const AdminContext = createContext<AdminContextValue | null>(null);

export function AdminProvider({
  initialBundle,
  isAdmin,
  userEmail,
  children,
}: {
  initialBundle: PortfolioBundle;
  isAdmin: boolean;
  userEmail: string | null;
  children: ReactNode;
}) {
  const router = useRouter();
  const [bundle, setBundle] = useState<PortfolioBundle>(initialBundle);
  const [editMode, setEditMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 3200);
  }, []);

  const signOut = useCallback(async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    setPortfolioRoleChoice(null);
    setEditMode(false);
    router.refresh();
    window.location.reload();
  }, [router]);

  const refreshPage = useCallback(() => {
    router.refresh();
  }, [router]);

  const value = useMemo(
    () => ({
      bundle,
      setBundle,
      isAdmin,
      userEmail,
      editMode: isAdmin ? editMode : false,
      setEditMode,
      saving,
      setSaving,
      toast,
      notify,
      signOut,
      refreshPage,
    }),
    [
      bundle,
      isAdmin,
      userEmail,
      editMode,
      saving,
      toast,
      notify,
      signOut,
      refreshPage,
    ]
  );

  return (
    <AdminContext.Provider value={value}>{children}</AdminContext.Provider>
  );
}

export function usePortfolioAdmin() {
  const ctx = useContext(AdminContext);
  if (!ctx) {
    throw new Error("usePortfolioAdmin must be used inside AdminProvider");
  }
  return ctx;
}
