"use client";

import Link from "next/link";
import {
  Camera,
  CheckCircle2,
  Coins,
  Mail,
  MessageSquare,
  RefreshCw,
  Sprout,
  Users,
} from "lucide-react";
import {
  useGetChatbotCoverageQuery,
  useGetChatbotMetricsQuery,
} from "@/redux/services/chatbotAdmin";
import { extractAdminErrorMessage } from "@/lib/chatbotAdminApi";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/admin/ui/card";
import { Button } from "@/components/admin/ui/button";
import { Skeleton } from "@/components/admin/ui/skeleton";
import MetricCard from "@/app/admin/(dashboard)/settings/_components/MetricCard";

export default function ChatbotOverviewTab() {
  const {
    data: metricsRes,
    isLoading: metricsLoading,
    isError: metricsError,
    error: metricsErrObj,
    refetch: refetchMetrics,
  } = useGetChatbotMetricsQuery();

  const {
    data: coverageRes,
    isLoading: coverageLoading,
    isError: coverageError,
    error: coverageErrObj,
    refetch: refetchCoverage,
  } = useGetChatbotCoverageQuery();

  const metrics = metricsRes?.data;
  const coverage = coverageRes?.data;

  const approvedCount = coverage?.approvedCount ?? coverage?.approved ?? 0;
  const pendingCount = coverage?.pendingCount ?? coverage?.pending ?? 0;
  const needsInfoCount = coverage?.needsInfoCount ?? coverage?.needsInfo ?? 0;
  const rejectedCount = coverage?.rejectedCount ?? coverage?.rejected ?? 0;
  const noMatchCount = coverage?.noMatchCount ?? coverage?.noMatch ?? 0;

  const tokenUsed = metrics?.usage?.tokensUsed ?? 0;
  const tokenLimit = metrics?.usage?.tokenLimit ?? 0;
  const tokenPercent =
    tokenLimit > 0 ? Math.min(100, (tokenUsed / tokenLimit) * 100) : 0;

  const costUsedCents = metrics?.usage?.costCentsUsed ?? 0;
  const costBudgetCents = metrics?.usage?.costBudgetCents ?? 0;
  const costPercent =
    costBudgetCents > 0
      ? Math.min(100, (costUsedCents / costBudgetCents) * 100)
      : 0;

  const handleRefresh = () => {
    void refetchMetrics();
    void refetchCoverage();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-end">
        <Button type="button" variant="outline" size="sm" onClick={handleRefresh}>
          <RefreshCw className="mr-2 h-4 w-4" />
          Refresh
        </Button>
      </div>

      {metricsError ? (
        <Card>
          <CardContent className="flex items-center justify-between p-6 text-sm text-destructive">
            <span>
              {extractAdminErrorMessage(
                metricsErrObj,
                "Unable to load chatbot metrics."
              )}
            </span>
            <Button variant="outline" size="sm" onClick={() => refetchMetrics()}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            title="Active Sessions"
            value={metrics?.sessions?.active ?? 0}
            icon={Users}
            loading={metricsLoading}
            subtitle={`${metrics?.sessions?.total ?? 0} total sessions`}
          />
          <MetricCard
            title="Chat Messages"
            value={metrics?.messages?.total ?? 0}
            icon={MessageSquare}
            loading={metricsLoading}
            subtitle={`${metrics?.messages?.totalToolCalls ?? 0} tool calls`}
          />
          <MetricCard
            title="Staff Handoffs"
            value={metrics?.handoffs?.total ?? 0}
            icon={Mail}
            loading={metricsLoading}
            danger={(metrics?.handoffs?.queued ?? 0) > 0}
            subtitle={`${metrics?.handoffs?.queued ?? 0} queued · ${metrics?.handoffs?.sent ?? 0} sent`}
          />
          <MetricCard
            title="Photo Uploads"
            value={metrics?.uploads?.total ?? 0}
            icon={Camera}
            loading={metricsLoading}
            subtitle={`${metrics?.usage?.visionCalls ?? 0} vision calls`}
          />
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="overflow-hidden border-[#C5CBD2] bg-white p-0 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-[#C5CBD2] bg-[#D9DDE2] px-4 py-2.5">
            <CardTitle className="text-sm font-semibold text-[#111827]">
              Daily Token &amp; Spend Guard
            </CardTitle>
            <Coins className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent className="space-y-4 p-4">
            {metricsLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-6 w-1/2" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-6 w-1/2" />
                <Skeleton className="h-3 w-full" />
              </div>
            ) : metricsError || !metrics ? (
              <p className="text-sm text-muted-foreground">—</p>
            ) : (
              <>
                <div className="text-xs text-muted-foreground">
                  Date: <strong>{metrics.usage.date}</strong>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span>Token Consumption</span>
                    <span className="font-medium">
                      {tokenUsed.toLocaleString()} /{" "}
                      {tokenLimit.toLocaleString()} ({tokenPercent.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full rounded-full transition-all ${
                        tokenPercent > 85
                          ? "bg-red-500"
                          : tokenPercent > 60
                          ? "bg-yellow-500"
                          : "bg-green-600"
                      }`}
                      style={{ width: `${tokenPercent}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Reserved: {metrics.usage.tokensReserved.toLocaleString()}
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span>Daily Cost Budget</span>
                    <span className="font-medium">
                      ${(costUsedCents / 100).toFixed(2)} / $
                      {(costBudgetCents / 100).toFixed(2)} (
                      {costPercent.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full rounded-full transition-all ${
                        costPercent > 85
                          ? "bg-red-500"
                          : costPercent > 60
                          ? "bg-yellow-500"
                          : "bg-green-600"
                      }`}
                      style={{ width: `${costPercent}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Reserved: ${(metrics.usage.costCentsReserved / 100).toFixed(2)}
                  </p>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="overflow-hidden border-[#C5CBD2] bg-white p-0 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-[#C5CBD2] bg-[#D9DDE2] px-4 py-2.5">
            <CardTitle className="text-sm font-semibold text-[#111827]">Catalog Match Coverage</CardTitle>
            <Sprout className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent className="space-y-4 p-4">
            {coverageLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-8 w-32" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : coverageError || !coverage ? (
              <div className="flex items-center justify-between text-sm text-destructive">
                <span>
                  {extractAdminErrorMessage(
                    coverageErrObj,
                    "Unable to load coverage statistics."
                  )}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => refetchCoverage()}
                >
                  Retry
                </Button>
              </div>
            ) : (
              <>
                <div className="flex items-baseline justify-between">
                  <div>
                    <span className="text-3xl font-bold text-primary">
                      {Number(coverage.coveragePercent).toFixed(1)}%
                    </span>
                    <span className="ml-2 text-sm text-muted-foreground">
                      of {coverage.totalInScope} in scope
                    </span>
                  </div>
                  <Link href="/admin/plant-matches">
                    <Button size="sm" variant="outline">
                      <CheckCircle2 className="mr-1.5 h-4 w-4" />
                      Review Queue
                    </Button>
                  </Link>
                </div>

                <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-green-600 transition-all"
                    style={{
                      width: `${Math.min(100, Number(coverage.coveragePercent))}%`,
                    }}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-5">
                  <div className="rounded-md border p-2.5 text-center">
                    <p className="text-xs text-muted-foreground">Approved</p>
                    <p className="text-lg font-semibold text-green-600">
                      {approvedCount}
                    </p>
                  </div>
                  <div className="rounded-md border p-2.5 text-center">
                    <p className="text-xs text-muted-foreground">Pending</p>
                    <p className="text-lg font-semibold text-blue-600">
                      {pendingCount}
                    </p>
                  </div>
                  <div className="rounded-md border p-2.5 text-center">
                    <p className="text-xs text-muted-foreground">Needs Info</p>
                    <p className="text-lg font-semibold text-yellow-600">
                      {needsInfoCount}
                    </p>
                  </div>
                  <div className="rounded-md border p-2.5 text-center">
                    <p className="text-xs text-muted-foreground">Rejected</p>
                    <p className="text-lg font-semibold text-red-600">
                      {rejectedCount}
                    </p>
                  </div>
                  <div className="rounded-md border p-2.5 text-center">
                    <p className="text-xs text-muted-foreground">No Match</p>
                    <p className="text-lg font-semibold text-muted-foreground">
                      {noMatchCount}
                    </p>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
