"use server";

import { customFetch } from "@server/lib";
import { PlanFormValues } from "../../subscription/_schema";

export async function postPackages({ data }: { data: PlanFormValues }) {
  const packages = customFetch("/api/admin/package", {
    method: "post",
    data: {
      nameEn: data.planName,
      description: data.description,
      isActivated: data.isActive,
      duration: data.duration,
      durationType: data.durationType as 1 | 2 | 3 | 4,
      price: data.price,
      juniorCapacity: data.juniorCapacity,
      features: data.features.map((feature) => ({
        featureId: feature.featureId,
        isEnabled: true,
        ...(feature.limitCount === null
          ? {}
          : { limitCount: feature.limitCount }),
      })),
    },
  });
  return packages;
}
