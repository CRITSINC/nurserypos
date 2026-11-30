export const ROLES = {
  USER: "User",
  ADMIN: "Admin",
  PLANT_REVIEWER: "plant_reviewer",
} as const;

export type Role =
  (typeof ROLES)[keyof typeof ROLES];

export function normalizeRole(role?: string | null): string {
  return (role ?? "").trim().toLowerCase();
}

export function isAdminRole(role?: string | null): boolean {
  return normalizeRole(role) === "admin";
}

export function isPlantReviewerRole(role?: string | null): boolean {
  return normalizeRole(role) === "plant_reviewer";
}

export function isAdminPortalRole(role?: string | null): boolean {
  return isAdminRole(role) || isPlantReviewerRole(role);
}
