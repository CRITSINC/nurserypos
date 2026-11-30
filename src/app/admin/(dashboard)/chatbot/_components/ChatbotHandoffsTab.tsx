"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ColumnDef,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { Eye, RefreshCw, X } from "lucide-react";
import { useGetChatbotHandoffsQuery } from "@/redux/services/chatbotAdmin";
import { extractAdminErrorMessage } from "@/lib/chatbotAdminApi";
import type { AdminHandoffItem } from "@/types/chatbot.types";
import DataTable from "@/components/admin/shared/table/DataTable";
import TableSkeleton from "@/components/admin/shared/table/TableSkeleton";
import TableError from "@/components/admin/shared/table/TableError";
import { Badge } from "@/components/admin/ui/badge";
import { Button } from "@/components/admin/ui/button";
import { Card, CardContent } from "@/components/admin/ui/card";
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

function HandoffStatusBadge({
  status,
}: {
  status: AdminHandoffItem["status"];
}) {
  switch (status) {
    case "sent":
      return <Badge variant="success">Sent</Badge>;
    case "queued":
      return <Badge variant="processing">Queued</Badge>;
    case "failed":
      return <Badge variant="destructive">Failed</Badge>;
    case "cancelled":
      return <Badge variant="secondary">Cancelled</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
}

export default function ChatbotHandoffsTab() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const page = Number(searchParams.get("page")) || 1;
  const pageSize = 20;

  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedHandoff, setSelectedHandoff] =
    useState<AdminHandoffItem | null>(null);

  const { data, isLoading, isError, error, refetch } =
    useGetChatbotHandoffsQuery({
      page,
      pageSize,
      status: statusFilter !== "all" ? statusFilter : undefined,
    });

  const items = data?.data?.items ?? [];
  const total = data?.data?.total ?? 0;
  const totalPages = data?.data?.totalPages ?? Math.ceil(total / pageSize);

  const columns = useMemo<ColumnDef<AdminHandoffItem>[]>(
    () => [
      {
        header: "ID",
        cell: ({ row }) => `#${row.original.id}`,
      },
      {
        header: "Customer",
        cell: ({ row }) => (
          <div className="space-y-0.5">
            <div className="font-medium">{row.original.name}</div>
            <div className="text-xs text-muted-foreground">
              {row.original.email}
              {row.original.phone ? ` · ${row.original.phone}` : ""}
            </div>
          </div>
        ),
      },
      {
        header: "Inquiry",
        cell: ({ row }) => (
          <div className="max-w-xs truncate text-sm">
            {row.original.message || "—"}
          </div>
        ),
      },
      {
        header: "NetPS Derived",
        cell: ({ row }) => (
          <Badge variant={row.original.netps_derived ? "warning" : "secondary"}>
            {row.original.netps_derived ? "Yes" : "No"}
          </Badge>
        ),
      },
      {
        header: "Status",
        cell: ({ row }) => <HandoffStatusBadge status={row.original.status} />,
      },
      {
        header: "Created",
        cell: ({ row }) => {
          const ts = row.original.created_at ?? row.original.createdAt;
          return ts ? new Date(ts).toLocaleString() : "—";
        },
      },
      {
        header: "Actions",
        cell: ({ row }) => (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setSelectedHandoff(row.original)}
          >
            <Eye className="mr-1.5 h-4 w-4" />
            Details
          </Button>
        ),
      },
    ],
    []
  );

  const table = useReactTable({
    data: items,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  const handleStatusChange = (value: string) => {
    setStatusFilter(value);
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", "1");
    router.push(`?${params.toString()}`);
  };

  return (
    <div className="space-y-5">
      <Card>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Select value={statusFilter} onValueChange={handleStatusChange}>
              <SelectTrigger className="h-10 w-[200px]">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="queued">Queued</SelectItem>
                <SelectItem value="sent">Sent</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>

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
      </Card>

      {isLoading ? (
        <TableSkeleton
          perPage={8}
          columns={[
            { header: "ID", cell: <div className="h-4 w-10 bg-muted" /> },
            { header: "Customer", cell: <div className="h-4 w-36 bg-muted" /> },
            { header: "Inquiry", cell: <div className="h-4 w-44 bg-muted" /> },
            { header: "Status", cell: <div className="h-4 w-16 bg-muted" /> },
          ]}
        />
      ) : isError ? (
        <TableError
          errorMessage={extractAdminErrorMessage(
            error,
            "Unable to load customer handoffs."
          )}
          refetch={refetch}
        />
      ) : (
        <Card>
          <CardContent className="p-0">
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
          </CardContent>
        </Card>
      )}

      <Sheet
        open={!!selectedHandoff}
        onOpenChange={(open) => {
          if (!open) setSelectedHandoff(null);
        }}
      >
        <SheetContent className="sm:max-w-xl">
          <SheetHeader className="flex-shrink-0 flex-row justify-between gap-4 bg-popover text-left">
            <SheetTitle className="m-3">
              Handoff #{selectedHandoff?.id}
            </SheetTitle>
            <SheetClose asChild>
              <Button variant="ghost" size="icon">
                <X className="size-5" />
              </Button>
            </SheetClose>
          </SheetHeader>

          {selectedHandoff && (
            <ScrollArea className="mt-4 h-[calc(100vh-110px)] pr-3">
              <div className="space-y-4 text-sm">
                <div className="rounded-lg border p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">Customer Details</span>
                    <HandoffStatusBadge status={selectedHandoff.status} />
                  </div>
                  <p>
                    <strong>Name:</strong> {selectedHandoff.name}
                  </p>
                  <p>
                    <strong>Email:</strong> {selectedHandoff.email}
                  </p>
                  <p>
                    <strong>Phone:</strong> {selectedHandoff.phone || "—"}
                  </p>
                  <p>
                    <strong>Session ID:</strong>{" "}
                    <code className="text-xs">
                      {selectedHandoff.session_id ??
                        selectedHandoff.sessionId ??
                        "—"}
                    </code>
                  </p>
                  <p>
                    <strong>Sent At:</strong>{" "}
                    {selectedHandoff.sent_at
                      ? new Date(selectedHandoff.sent_at).toLocaleString()
                      : "—"}
                  </p>
                  {selectedHandoff.source_plant_record_ids &&
                    selectedHandoff.source_plant_record_ids.length > 0 && (
                      <p>
                        <strong>Source NetPS Plant IDs:</strong>{" "}
                        {selectedHandoff.source_plant_record_ids.join(", ")}
                      </p>
                    )}
                </div>

                <div className="rounded-lg border p-4 space-y-2">
                  <span className="font-semibold">Customer Message</span>
                  <p className="whitespace-pre-wrap text-muted-foreground">
                    {selectedHandoff.message || "—"}
                  </p>
                </div>

                <div className="rounded-lg border p-4 space-y-2">
                  <span className="font-semibold">AI Context Summary</span>
                  <p className="whitespace-pre-wrap text-muted-foreground">
                    {selectedHandoff.summary || "No summary attached."}
                  </p>
                </div>

                {selectedHandoff.error && (
                  <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-destructive">
                    <strong>Delivery Error:</strong> {selectedHandoff.error}
                  </div>
                )}
              </div>
            </ScrollArea>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
