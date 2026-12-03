"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, RefreshCw, ShieldAlert } from "lucide-react";
import {
  useGetNetpsPurgeStatusQuery,
  usePurgeNetpsDataMutation,
} from "@/redux/services/chatbotAdmin";
import { extractAdminErrorMessage } from "@/lib/chatbotAdminApi";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/admin/ui/card";
import { Button } from "@/components/admin/ui/button";
import { Input } from "@/components/admin/ui/input";
import { Label } from "@/components/admin/ui/label";
import { Textarea } from "@/components/admin/ui/textarea";
import { Switch } from "@/components/admin/ui/switch";
import { Badge } from "@/components/admin/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/admin/ui/alert-dialog";
import { toasterError, toasterSuccess } from "@/components/core/Toaster";

export default function NetpsPurgeTab() {
  const {
    data: purgeStatusRes,
    isLoading: statusLoading,
    isError: statusError,
    error: statusErrObj,
    refetch: refetchStatus,
  } = useGetNetpsPurgeStatusQuery();

  const [purgeNetps, { isLoading: purging }] = usePurgeNetpsDataMutation();

  const [reason, setReason] = useState("");
  const [confirmKeyword, setConfirmKeyword] = useState("");
  const [runAsync, setRunAsync] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  const isNotFound =
    (statusErrObj as { status?: number } | undefined)?.status === 404;

  const purgeStatus = purgeStatusRes?.data;
  const certHash =
    purgeStatus?.certificateHash ?? purgeStatus?.certificate_hash ?? null;
  const purgeGen =
    purgeStatus?.purgeGeneration ?? purgeStatus?.purge_generation ?? null;
  const startedAt = purgeStatus?.startedAt ?? purgeStatus?.started_at ?? null;
  const completedAt =
    purgeStatus?.completedAt ?? purgeStatus?.completed_at ?? null;

  const canTrigger =
    confirmKeyword.trim() === "PURGE-NETPS" && reason.trim().length > 0;

  const handleConfirmPurge = async () => {
    try {
      const res = await purgeNetps({
        confirm: confirmKeyword.trim(),
        reason: reason.trim(),
        async: runAsync,
      }).unwrap();

      toasterSuccess(
        res?.message ||
          (runAsync
            ? "NetPS purge job queued in background."
            : "NetPS data purged successfully.")
      );
      setDialogOpen(false);
      setConfirmKeyword("");
      setReason("");
      void refetchStatus();
    } catch (err: unknown) {
      toasterError(
        extractAdminErrorMessage(err, "Failed to execute NetPS purge.")
      );
    }
  };

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden border-[#C5CBD2] bg-white p-0 shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b border-[#C5CBD2] bg-[#D9DDE2] px-4 py-2.5">
          <div>
            <CardTitle className="text-sm font-semibold text-[#111827]">Latest NetPS Purge Status</CardTitle>
            <CardDescription className="text-xs text-[#374151]">
              Verification certificate from GET /api/v1/admin/chatbot/netps/purge-status.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="border-[#9CA3AF] bg-white text-[#111827]"
            onClick={() => refetchStatus()}
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
        </CardHeader>
        <CardContent className="p-4">
          {statusLoading ? (
            <p className="text-sm text-muted-foreground">
              Loading purge status...
            </p>
          ) : statusError && !isNotFound ? (
            <div className="flex items-center justify-between text-sm text-destructive">
              <span>
                {extractAdminErrorMessage(
                  statusErrObj,
                  "Unable to load purge status."
                )}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => refetchStatus()}
              >
                Retry
              </Button>
            </div>
          ) : isNotFound || !purgeStatus ? (
            <div className="flex items-center gap-2 rounded-md border bg-muted/30 p-4 text-sm text-muted-foreground">
              <CheckCircle2 className="h-4 w-4 text-primary" />
              <span>No NetPS purge record exists.</span>
            </div>
          ) : (
            <div className="space-y-3 rounded-lg border p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">
                    Purge #{purgeStatus.purgeLogId ?? purgeStatus.id}
                  </span>
                  <Badge
                    variant={
                      purgeStatus.status === "complete"
                        ? "success"
                        : "processing"
                    }
                  >
                    {purgeStatus.status}
                  </Badge>
                </div>
                {purgeGen !== null && (
                  <span className="text-xs text-muted-foreground">
                    Purge Generation: <strong>#{purgeGen}</strong>
                  </span>
                )}
              </div>

              <p>
                <strong>Reason:</strong> {purgeStatus.reason}
              </p>

              {certHash && (
                <div>
                  <strong>Certificate Hash:</strong>
                  <code className="mt-1 block break-all rounded bg-muted p-2 text-xs">
                    {certHash}
                  </code>
                </div>
              )}

              <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
                <span>
                  Started:{" "}
                  {startedAt ? new Date(startedAt).toLocaleString() : "—"}
                </span>
                <span>
                  Completed:{" "}
                  {completedAt ? new Date(completedAt).toLocaleString() : "—"}
                </span>
              </div>

              {purgeStatus.steps &&
                Object.keys(purgeStatus.steps).length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    {Object.entries(purgeStatus.steps).map(([step, state]) => (
                      <Badge key={step} variant="outline">
                        {step}: {String(state)}
                      </Badge>
                    ))}
                  </div>
                )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="overflow-hidden border-destructive/50 bg-white p-0 shadow-sm">
        <CardHeader className="border-b border-destructive/30 bg-[#FEF2F2] px-4 py-2.5">
          <CardTitle className="flex items-center gap-2 text-sm font-semibold text-destructive">
            <ShieldAlert className="h-4 w-4" />
            NetPS Compliance Purge
          </CardTitle>
          <CardDescription className="text-xs text-[#374151]">
            POST /api/v1/admin/chatbot/netps/purge
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 p-4">
          <div className="space-y-2">
            <Label htmlFor="purge_reason">Reason *</Label>
            <Textarea
              id="purge_reason"
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="purge_confirm">
              Confirmation (<code>PURGE-NETPS</code>) *
            </Label>
            <Input
              id="purge_confirm"
              className="h-11"
              placeholder="PURGE-NETPS"
              value={confirmKeyword}
              onChange={(e) => setConfirmKeyword(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border p-3">
            <Label htmlFor="purge_async">Async (?async=true)</Label>
            <Switch
              id="purge_async"
              checked={runAsync}
              onCheckedChange={setRunAsync}
            />
          </div>

          <div className="flex justify-end">
            <Button
              type="button"
              variant="destructive"
              disabled={!canTrigger || purging}
              onClick={() => setDialogOpen(true)}
            >
              <AlertTriangle className="mr-2 h-4 w-4" />
              Execute NetPS Purge
            </Button>
          </div>
        </CardContent>
      </Card>

      <AlertDialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm NetPS Purge</AlertDialogTitle>
            <AlertDialogDescription>
              This irreversibly deletes NetPS plant/staging/import/match/audit
              data and redacts NetPS-derived messages. Continue?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={purging}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmPurge}
              disabled={purging}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {purging ? "Purging..." : "Confirm Purge"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
