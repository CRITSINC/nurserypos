"use client";

import { Sprout } from "lucide-react";
import { useGetChatbotCoverageQuery } from "@/redux/services/chatbotAdmin";
import { Card, CardContent } from "@/components/admin/ui/card";
import { Skeleton } from "@/components/admin/ui/skeleton";

export default function CoverageSummaryBar() {
  const { data, isLoading } = useGetChatbotCoverageQuery();
  const coverage = data?.data;

  const approved = coverage?.approvedCount ?? coverage?.approved ?? 0;
  const pending = coverage?.pendingCount ?? coverage?.pending ?? 0;
  const needsInfo = coverage?.needsInfoCount ?? coverage?.needsInfo ?? 0;
  const rejected = coverage?.rejectedCount ?? coverage?.rejected ?? 0;
  const noMatch = coverage?.noMatchCount ?? coverage?.noMatch ?? 0;
  const totalInScope = coverage?.totalInScope ?? 0;
  const percent = Number(coverage?.coveragePercent ?? 0);

  return (
    <Card className="mb-5">
      <CardContent className="p-4">
        {isLoading ? (
          <div className="flex flex-wrap gap-4">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-6 w-64" />
          </div>
        ) : (
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-green-100 text-green-700">
                <Sprout className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-semibold">
                  Catalog Coverage:{" "}
                  <span className="text-primary">{percent.toFixed(1)}%</span> (
                  {approved} / {totalInScope} approved)
                </div>
                <div className="h-2 w-56 overflow-hidden rounded-full bg-muted mt-1">
                  <div
                    className="h-full rounded-full bg-green-600 transition-all"
                    style={{ width: `${Math.min(100, percent)}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-4 text-xs">
              <span>
                Approved: <strong className="text-green-600">{approved}</strong>
              </span>
              <span>
                Pending: <strong className="text-blue-600">{pending}</strong>
              </span>
              <span>
                Needs Info:{" "}
                <strong className="text-yellow-600">{needsInfo}</strong>
              </span>
              <span>
                Rejected: <strong className="text-red-600">{rejected}</strong>
              </span>
              <span>
                No Match: <strong>{noMatch}</strong>
              </span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
