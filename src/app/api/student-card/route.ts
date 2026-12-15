import { NextResponse, connection } from "next/server";
import { getPortfolioPageData } from "@/lib/supabase/portfolio";
import { profileToStudentIdCard } from "@/types/portfolio";

export async function GET() {
  await connection();

  try {
    const result = await getPortfolioPageData();

    if (result.status !== "ready" || !result.data) {
      return NextResponse.json(
        {
          error:
            result.errorMessage ??
            "Student ID card record not found in Supabase.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json(profileToStudentIdCard(result.data.profile), {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (error) {
    console.error("Failed to fetch student ID card from Supabase:", error);
    return NextResponse.json(
      { error: "Unable to load student ID card from Supabase." },
      { status: 500 }
    );
  }
}
