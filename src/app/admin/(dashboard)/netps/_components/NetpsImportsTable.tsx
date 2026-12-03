"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ColumnDef,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { Eye, RefreshCw, X } from "lucide-react";
import { useListNetpsImportsQuery } from "@/redux/services/chatbotAdmin";
import { extractAdminErrorMessage } from "@/lib/chatbotAdminApi";
import type { NetpsImportRun } from "@/types/chatbot.types";
import DataTable from "@/components/admin/shared/table/DataTable";
import TableSkeleton from "@/components/admin/shared/table/TableSkeleton";
import TableError from "@/components/admin/shared/table/TableError";
import { Badge } from "@/components/admin/ui/badge";
import { Button } from "@/components/admin/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/admin/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/admin/ui/select";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/admin/ui/sheet";
import { ScrollArea } from "@/components/admin/ui/scroll-area";

function ImportStatusBadge({ status }: { status: NetpsImportRun["status"] }) {
  switch (status) {
    case "done":
      return <Badge variant="success">Done</Badge>;
    case "running":
      return <Badge variant="processing">Running</Badge>;
    case "queued":
      return <Badge variant="warning">Queued</Badge>;
    case "failed":
      return <Badge variant="destructive">Failed</Badge>;
    default:
      return <Badge variant="secondary">{status}</Badge>;
  }
}

export default function NetpsImportsTable() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const page = Number(searchParams.get("page")) || 1;
  const pageSize = 20;

  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [modeFilter, setModeFilter] = useState<string>("all");
  const [selectedRun, setSelectedRun] = useState<NetpsImportRun | null>(null);

  const { data, isLoading, isError, error, refetch } =
    useListNetpsImportsQuery({
      page,
      pageSize,
      status: statusFilter !== "all" ? statusFilter : undefined,
      mode: modeFilter !== "all" ? modeFilter : undefined,
    });

  const runs = data?.data?.runs ?? [];
  const total = data?.data?.total ?? 0;
  const totalPages = data?.data?.totalPages ?? Math.ceil(total / pageSize);

  const columns = useMemo<ColumnDef<NetpsImportRun>[]>(
    () => [
      {
        header: "Run",
        cell: ({ row }) => `#${row.original.id}`,
      },
      {
        header: "File Name",
        cell: ({ row }) => (
          <span className="font-medium">{row.original.file_name}</span>
        ),
      },
      {
        header: "Mode",
        cell: ({ row }) => (
          <Badge variant="outline" className="capitalize">
            {row.original.mode}
          </Badge>
        ),
      },
      {
        header: "Status",
        cell: ({ row }) => <ImportStatusBadge status={row.original.status} />,
      },
      {
        header: "Phase",
        cell: ({ row }) => (
          <span className="capitalize text-sm">{row.original.phase}</span>
        ),
      },
      {
        header: "Rows (Val / Stg / Ups)",
        cell: ({ row }) => (
          <span className="text-xs">
            {row.original.rows_validated} / {row.original.rows_staged} /{" "}
            {row.original.rows_upserted}
          </span>
        ),
      },
      {
        header: "Started",
        cell: ({ row }) =>
          row.original.started_at
            ? new Date(row.original.started_at).toLocaleString()
            : "—",
      },
      {
        header: "Details",
        cell: ({ row }) => (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setSelectedRun(row.original)}
          >
            <Eye className="mr-1.5 h-4 w-4" />
            Inspect
          </Button>
        ),
      },
    ],
    []
  );

  const table = useReactTable({
    data: runs,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  const resetToFirstPage = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", "1");
    router.push(`?${params.toString()}`);
  };

  return (
    <Card className="overflow-hidden border-[#C5CBD2] bg-white p-0 shadow-sm">
      <CardHeader className="flex flex-col gap-3 border-b border-[#C5CBD2] bg-[#D9DDE2] px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between">
        <CardTitle className="text-sm font-semibold text-[#111827]">Import Run History</CardTitle>

        <div className="flex flex-wrap items-center gap-3">
          <Select
            value={statusFilter}
            onValueChange={(v) => {
              setStatusFilter(v);
              resetToFirstPage();
            }}
          >
            <SelectTrigger className="h-10 w-[160px]">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="queued">Queued</SelectItem>
              <SelectItem value="running">Running</SelectItem>
              <SelectItem value="done">Done</SelectItem>
              <SelectItem value="failed">Failed</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={modeFilter}
            onValueChange={(v) => {
              setModeFilter(v);
              resetToFirstPage();
            }}
          >
            <SelectTrigger className="h-10 w-[160px]">
              <SelectValue placeholder="Mode" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Modes</SelectItem>
              <SelectItem value="full">Full</SelectItem>
              <SelectItem value="differential">Differential</SelectItem>
            </SelectContent>
          </Select>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => refetch()}
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
        </div>
      </CardHeader>

      <CardContent className="p-4">
        {isLoading ? (
          <TableSkeleton
            perPage={6}
            columns={[
              { header: "Run", cell: <div className="h-4 w-10 bg-muted" /> },
              { header: "File", cell: <div className="h-4 w-44 bg-muted" /> },
              { header: "Status", cell: <div className="h-4 w-16 bg-muted" /> },
              { header: "Rows", cell: <div className="h-4 w-24 bg-muted" /> },
            ]}
          />
        ) : isError ? (
          <TableError
            errorMessage={extractAdminErrorMessage(
              error,
              "Unable to load NetPS import runs."
            )}
            refetch={refetch}
          />
        ) : (
          <DataTable
            table={table}
            pagination={{
              current: page,
              limit: pageSize,
              items: total,
              pages: totalPages,
              next: page < totalPages ? page + 1 : null,
              prev: page > 1 ? page - 1 : null,
            }}
          />
        )}
      </CardContent>

      <Sheet
        open={!!selectedRun}
        onOpenChange={(open) => {
          if (!open) setSelectedRun(null);
        }}
      >
        <SheetContent className="sm:max-w-xl">
          <SheetHeader className="flex-shrink-0 flex-row justify-between gap-4 bg-popover text-left">
            <SheetTitle className="m-3">
              Import Run #{selectedRun?.id}
            </SheetTitle>
            <SheetClose asChild>
              <Button variant="ghost" size="icon">
                <X className="size-5" />
              </Button>
            </SheetClose>
          </SheetHeader>

          {selectedRun && (
            <ScrollArea className="mt-4 h-[calc(100vh-110px)] pr-3">
              <div className="space-y-4 text-sm">
                <div className="rounded-lg border p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">
                      {selectedRun.file_name}
                    </span>
                    <ImportStatusBadge status={selectedRun.status} />
                  </div>
                  <p>
                    <strong>Mode:</strong> {selectedRun.mode}
                  </p>
                  <p>
                    <strong>Phase:</strong> {selectedRun.phase}
                  </p>
                  <p>
                    <strong>Rows Validated:</strong>{" "}
                    {selectedRun.rows_validated}
                  </p>
                  <p>
                    <strong>Rows Staged:</strong> {selectedRun.rows_staged}
                  </p>
                  <p>
                    <strong>Rows Upserted:</strong> {selectedRun.rows_upserted}
                  </p>
                  <p>
                    <strong>Started:</strong>{" "}
                    {selectedRun.started_at
                      ? new Date(selectedRun.started_at).toLocaleString()
                      : "—"}
                  </p>
                  <p>
                    <strong>Finished:</strong>{" "}
                    {selectedRun.finished_at
                      ? new Date(selectedRun.finished_at).toLocaleString()
                      : "—"}
                  </p>
                  {selectedRun.file_sha256 && (
                    <div>
                      <strong>File SHA-256:</strong>
                      <code className="mt-1 block break-all rounded bg-muted p-2 text-xs">
                        {selectedRun.file_sha256}
                      </code>
                    </div>
                  )}
                </div>

                {selectedRun.error && (
                  <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-destructive">
                    <strong>Error:</strong>
                    <pre className="mt-1 whitespace-pre-wrap text-xs">
                      {selectedRun.error}
                    </pre>
                  </div>
                )}

                {Boolean(selectedRun.warnings) && (
                  <div className="rounded-lg border p-4">
                    <strong>Warnings:</strong>
                    <pre className="mt-2 whitespace-pre-wrap break-all rounded bg-muted p-3 text-xs">
                      {JSON.stringify(selectedRun.warnings, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            </ScrollArea>
          )}
        </SheetContent>
      </Sheet>
    </Card>
  );
}
