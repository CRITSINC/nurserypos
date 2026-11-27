"use client";

import { Suspense } from "react";
import PageTitle from "@/components/admin/shared/PageTitle";
import CoverageSummaryBar from "./_components/CoverageSummaryBar";
import PlantMatchFilter from "./_components/PlantMatchFilter";
import PlantMatchesTable from "./_components/PlantMatchesTable";

export default function AdminPlantMatchesPage() {
  return (
    <section>
      <PageTitle>Plant Match Review Queue</PageTitle>

      <CoverageSummaryBar />

      <Suspense
        fallback={<div className="p-6 text-sm">Loading filters...</div>}
      >
        <PlantMatchFilter />
        <PlantMatchesTable />
      </Suspense>
    </section>
  );
}
