import { AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { User } from "@/types/auth.types";
import { isAdminRole, isPlantReviewerRole } from "@/constants/roles";

export const redirectUser = (
  router: AppRouterInstance,
  user: User
) => {
  const role = user.roles?.role;

  if (isAdminRole(role)) {
    router.replace("/admin");
    return;
  }

  if (isPlantReviewerRole(role)) {
    router.replace("/admin/plant-matches");
    return;
  }

  router.replace("/");
};