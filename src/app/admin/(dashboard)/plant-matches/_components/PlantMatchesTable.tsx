"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ColumnDef,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { CheckCheck, Eye } from "lucide-react";
import {
  useBulkApprovePlantMatchesMutation,
  useListPlantMatchesQuery,
} from "@/redux/services/chatbotAdmin";
import type {
  MatchBand,
  PlantMatchStatus,
  PlantProductMatchItem,
} from "@/types/chatbot.types";
import DataTable from "@/components/admin/shared/table/DataTable";
import TableSkeleton from "@/components/admin/shared/table/TableSkeleton";
import TableError from "@/components/admin/shared/table/TableError";
import { Badge } from "@/components/admin/ui/badge";
import { Button } from "@/components/admin/ui/button";
import { Checkbox } from "@/components/admin/ui/checkbox";
import { Input } from "@/components/admin/ui/input";
import { Card } from "@/components/admin/ui/card";
import { toasterError, toasterSuccess } from "@/components/core/Toaster";
import PlantMatchDetailSheet from "./PlantMatchDetailSheet";

function MatchStatusBadge({ status }: { status: PlantMatchStatus }) {
  switch (status) {
    case "approved":
      return <Badge variant="success">Approved</Badge>;
    case "pending":
      return <Badge variant="processing">Pending</Badge>;
    case "needs_info":
      return <Badge variant="warning">Needs Info</Badge>;
    case "rejected":
      return <Badge variant="destructive">Rejected</Badge>;
    case "no_match":
      return <Badge variant="secondary">No Match</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
}

export default function PlantMatchesTable() {
  const searchParams = useSearchParams();
  const page = Number(searchParams.get("page")) || 1;
  const pageSize = 20;
  const status = (searchParams.get("status") as PlantMatchStatus) || undefined;
  const band = (searchParams.get("band") as MatchBand) || undefined;
  const q = searchParams.get("q") || undefined;
  const categoryIdRaw = searchParams.get("categoryId");
  const categoryId =
    categoryIdRaw && Number.isFinite(Number(categoryIdRaw))
      ? Number(categoryIdRaw)
      : undefined;

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkNote, setBulkNote] = useState("");
  const [inspectProductId, setInspectProductId] = useState<number | null>(null);

  const { data, isLoading, isError, refetch } = useListPlantMatchesQuery({
    page,
    pageSize,
    status,
    band,
    q,
    categoryId,
  });

  const [bulkApprove, { isLoading: bulkApproving }] =
    useBulkApprovePlantMatchesMutation();

  const matches = useMemo(
    () => data?.data?.matches ?? data?.data?.items ?? [],
    [data]
  );
  const total = data?.data?.total ?? 0;
  const totalPages = data?.data?.totalPages ?? Math.ceil(total / pageSize);

  const eligibleIds = useMemo(
    () =>
      matches
        .filter(
          (m) => m.status === "pending" && Number(m.confidence ?? 0) >= 0.9
        )
        .map((m) => m.id),
    [matches]
  );

  const toggleId = (id: number, checked: boolean) => {
    setSelectedIds((prev) =>
      checked ? Array.from(new Set([...prev, id])) : prev.filter((x) => x !== id)
    );
  };

  const handleBulkApprove = async () => {
    if (selectedIds.length === 0) return;
    try {
      const res = await bulkApprove({
        ids: selectedIds,
        minConfidence: 0.9,
        note: bulkNote.trim() || undefined,
      }).unwrap();
      toasterSuccess(
        res?.message ||
          `Bulk approved ${res?.data?.approvedCount ?? 0} matches.`
      );
      setSelectedIds([]);
      setBulkNote("");
    } catch (err: unknown) {
      const e = err as {
        data?: { error?: string | { message?: string }; message?: string };
      };
      const msg =
        (typeof e?.data?.error === "string"
          ? e.data.error
          : e?.data?.error?.message) ||
        e?.data?.message ||
        "Bulk approval failed.";
      toasterError(msg);
    }
  };

  const columns = useMemo<ColumnDef<PlantProductMatchItem>[]>(
    () => [
      {
        id: "select",
        header: () => (
          <Checkbox
            checked={
              eligibleIds.length > 0 &&
              eligibleIds.every((id) => selectedIds.includes(id))
            }
            disabled={eligibleIds.length === 0}
            onCheckedChange={(val) =>
              setSelectedIds(Boolean(val) ? eligibleIds : [])
            }
            aria-label="Select all high-confidence pending matches"
          />
        ),
        cell: ({ row }) => {
          const conf = Number(row.original.confidence ?? 0);
          const eligible = row.original.status === "pending" && conf >= 0.9;
          return (
            <Checkbox
              checked={selectedIds.includes(row.original.id)}
              disabled={!eligible}
              onCheckedChange={(val) =>
                toggleId(row.original.id, Boolean(val))
              }
              title={
                eligible
                  ? "Select for bulk approve"
                  : "Bulk approve requires pending status & >= 90% confidence"
              }
              aria-label={`Select match #${row.original.id}`}
            />
          );
        },
      },
      {
        header: "Lightspeed Product",
        cell: ({ row }) => {
          const prod = row.original.product ?? row.original.Product;
          return (
            <div className="max-w-[260px] space-y-0.5 whitespace-normal">
              <div className="font-medium">
                {prod?.description || `Product #${row.original.product_id}`}
              </div>
              <div className="text-xs text-muted-foreground">
                ID: #{row.original.product_id} · SKU:{" "}
                {prod?.custom_sku || prod?.system_sku || "—"} · QOH:{" "}
                {prod?.qoh ?? 0}
              </div>
            </div>
          );
        },
      },
      {
        header: "NetPS Candidate",
        cell: ({ row }) => {
          const plant = row.original.netpsPlant ?? row.original.NetpsPlant;
          if (!plant) {
            return <span className="text-xs text-muted-foreground">—</span>;
          }
          return (
            <div className="max-w-[240px] space-y-0.5 whitespace-normal">
              <div className="font-medium">
                {plant.common_name || plant.botanic_name}
              </div>
              {plant.botanic_name && (
                <div className="text-xs italic text-muted-foreground">
                  {plant.botanic_name}
                </div>
              )}
            </div>
          );
        },
      },
      {
        header: "Confidence",
        cell: ({ row }) => {
          const conf = Number(row.original.confidence ?? 0);
          return (
            <Badge
              variant={
                conf >= 0.85
                  ? "success"
                  : conf >= 0.6
                  ? "warning"
                  : "destructive"
              }
            >
              {(conf * 100).toFixed(1)}%
            </Badge>
          );
        },
      },
      {
        header: "Status",
        cell: ({ row }) => <MatchStatusBadge status={row.original.status} />,
      },
      {
        header: "Actions",
        cell: ({ row }) => (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setInspectProductId(row.original.product_id)}
          >
            <Eye className="mr-1.5 h-4 w-4" />
            Review
          </Button>
        ),
      },
    ],
    [eligibleIds, selectedIds]
  );

  const table = useReactTable({
    data: matches,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  if (isLoading) {
    return (
      <TableSkeleton
        perPage={10}
        columns={[
          { header: "Product", cell: <div className="h-4 w-48 bg-muted" /> },
          { header: "Candidate", cell: <div className="h-4 w-40 bg-muted" /> },
          { header: "Confidence", cell: <div className="h-4 w-16 bg-muted" /> },
          { header: "Status", cell: <div className="h-4 w-20 bg-muted" /> },
        ]}
      />
    );
  }

  if (isError) {
    return (
      <TableError
        errorMessage="Unable to load plant match queue."
        refetch={refetch}
      />
    );
  }

  return (
    <div className="space-y-4">
      {selectedIds.length > 0 && (
        <Card className="flex flex-col gap-3 border-primary/40 bg-green-50/40 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm font-medium">
            {selectedIds.length} high-confidence (&ge; 90%) match(es) selected
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              className="h-9 w-56 bg-background"
              placeholder="Optional bulk note..."
              value={bulkNote}
              onChange={(e) => setBulkNote(e.target.value)}
            />
            <Button
              type="button"
              size="sm"
              disabled={bulkApproving}
              onClick={handleBulkApprove}
            >
              <CheckCheck className="mr-1.5 h-4 w-4" />
              {bulkApproving ? "Approving..." : "Bulk Approve Selected"}
            </Button>
          </div>
        </Card>
      )}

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

      <PlantMatchDetailSheet
        productId={inspectProductId}
        onClose={() => setInspectProductId(null)}
      />
    </div>
  );
}
