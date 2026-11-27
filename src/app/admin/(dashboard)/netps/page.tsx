"use client";

import { Suspense } from "react";
import PageTitle from "@/components/admin/shared/PageTitle";
import NetpsUploadCard from "./_components/NetpsUploadCard";
import MatchRunnerCard from "./_components/MatchRunnerCard";
import NetpsImportsTable from "./_components/NetpsImportsTable";

export default function AdminNetpsPage() {
  return (
    <section className="space-y-6">
      <PageTitle>NetPS Importer &amp; Catalog Matching</PageTitle>

      <NetpsUploadCard />

      <MatchRunnerCard />

      <Suspense
        fallback={<div className="p-6 text-sm">Loading import history...</div>}
      >
        <NetpsImportsTable />
      </Suspense>
    </section>
  );
}
