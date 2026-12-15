"use client";

import dynamic from "next/dynamic";
import type { StudentIdCardData } from "@/types/student";

const StudentIdCard3D = dynamic(
  () => import("./StudentIdCard3D").then((mod) => mod.StudentIdCard3D),
  {
    ssr: false,
    loading: () => <StudentCardSkeleton />,
  }
);

export function StudentCardSkeleton() {
  return (
    <div className="flex flex-col items-center">
      <div className="glass-panel flex h-[430px] w-full max-w-[340px] flex-col items-center justify-center rounded-3xl p-6 sm:h-[490px] sm:max-w-[360px]">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-cyan-400/30 border-t-cyan-400" />
        <p className="mt-4 font-mono text-xs text-slate-400">
          Loading 3D ID Pass from DB...
        </p>
      </div>
    </div>
  );
}

export function StudentIdCardClient({
  student,
}: {
  student: StudentIdCardData;
}) {
  return <StudentIdCard3D student={student} />;
}
