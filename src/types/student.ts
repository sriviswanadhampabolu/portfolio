export type IdCardFrontMode = "default" | "custom_image";

export interface StudentIdCardData {
  id: number;
  slug: string;
  fullName: string;
  photoUrl: string;
  university: string;
  branch: string;
  cgpa: string;
  semester: string;
  rollNumber: string;
  skills: string[];
  siteUrl: string;
  academicYear: string;
  frontMode: IdCardFrontMode;
  frontImageUrl: string | null;
  frontOverlay: boolean;
  updatedAt: string;
}
