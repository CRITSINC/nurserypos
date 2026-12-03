"use client";

import { ChangeEvent, DragEvent, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  FileCheck2,
  Loader2,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { useAppDispatch } from "@/redux/hooks";
import { api } from "@/redux/services/api";
import {
  useLazyGetNetpsImportRunQuery,
  useUploadNetpsCsvMutation,
} from "@/redux/services/chatbotAdmin";
import { extractAdminErrorMessage } from "@/lib/chatbotAdminApi";
import type {
  NetpsImportAsyncResponse,
  NetpsImportMode,
  NetpsImportPhase,
  NetpsImportRun,
  NetpsZoneSystem,
} from "@/types/chatbot.types";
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
import { Switch } from "@/components/admin/ui/switch";
import { Badge } from "@/components/admin/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/admin/ui/select";
import { toasterError, toasterSuccess } from "@/components/core/Toaster";

const MAX_CSV_BYTES = 500 * 1024 * 1024; // 500 MB

const IMPORT_PHASES: NetpsImportPhase[] = [
  "validating",
  "staging",
  "verifying",
  "loading",
  "retiring",
  "finalizing",
];

function isRunResponse(
  data: NetpsImportRun | NetpsImportAsyncResponse
): data is NetpsImportRun {
  return "id" in data;
}

export default function NetpsUploadCard() {
  const dispatch = useAppDispatch();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<NetpsImportMode>("full");
  const [zoneSystem, setZoneSystem] = useState<NetpsZoneSystem>("canada");
  const [runAsync, setRunAsync] = useState(true);
  const [activeRunId, setActiveRunId] = useState<number | null>(null);
  const [asyncAck, setAsyncAck] = useState<NetpsImportAsyncResponse | null>(
    null
  );
  const [activeRun, setActiveRun] = useState<NetpsImportRun | null>(null);

  const [uploadCsv, { isLoading: uploading }] = useUploadNetpsCsvMutation();
  const [fetchRun] = useLazyGetNetpsImportRunQuery();

  useEffect(() => {
    if (!activeRunId) return;
    if (activeRun?.status === "done" || activeRun?.status === "failed") {
      return;
    }

    const pollOnce = async () => {
      try {
        const res = await fetchRun(activeRunId, false).unwrap();
        const run = res?.data;
        if (run) {
          setActiveRun(run);
          if (run.status === "done") {
            toasterSuccess("NetPS import completed successfully.");
            dispatch(api.util.invalidateTags(["NetpsImports"]));
          } else if (run.status === "failed") {
            toasterError(run.error || "NetPS import failed.");
            dispatch(api.util.invalidateTags(["NetpsImports"]));
          }
        }
      } catch {
        // Keep polling on transient error
      }
    };

    void pollOnce();
    const timer = setInterval(() => {
      void pollOnce();
    }, 2500);

    return () => clearInterval(timer);
  }, [activeRunId, activeRun?.status, dispatch, fetchRun]);

  const validateAndSelectFile = (candidate: File) => {
    if (!candidate.name.toLowerCase().endsWith(".csv")) {
      toasterError("Please select a .csv NetPS export file.");
      return;
    }
    if (candidate.size > MAX_CSV_BYTES) {
      toasterError("CSV file exceeds the 500 MB upload limit.");
      return;
    }
    setFile(candidate);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) validateAndSelectFile(selected);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) validateAndSelectFile(dropped);
  };

  const handleClearFile = () => {
    setFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleStartImport = async () => {
    if (!file) {
      toasterError("Please select a NetPS CSV file first.");
      return;
    }

    setActiveRun(null);
    setAsyncAck(null);

    try {
      const res = await uploadCsv({
        file,
        mode,
        zoneSystem,
        async: runAsync,
      }).unwrap();

      toasterSuccess(res?.message || "NetPS import started.");
      const payload = res?.data;

      if (payload) {
        if (isRunResponse(payload)) {
          setActiveRun(payload);
          setActiveRunId(payload.id);
        } else {
          setAsyncAck(payload);
          setActiveRunId(payload.runId);
        }
      }
      handleClearFile();
    } catch (err: unknown) {
      toasterError(
        extractAdminErrorMessage(err, "Unable to upload NetPS CSV.")
      );
    }
  };

  const displayStatus = activeRun?.status ?? asyncAck?.status ?? null;
  const displayPhase = activeRun?.phase ?? asyncAck?.phase ?? null;
  const displayMode = activeRun?.mode ?? asyncAck?.mode ?? null;
  const displayId = activeRun?.id ?? asyncAck?.runId ?? null;
  const currentPhaseIdx = displayPhase
    ? IMPORT_PHASES.indexOf(displayPhase)
    : -1;

  return (
    <Card className="overflow-hidden border-[#C5CBD2] bg-white p-0 shadow-sm">
      <CardHeader className="border-b border-[#C5CBD2] bg-[#D9DDE2] px-4 py-2.5">
        <CardTitle className="text-sm font-semibold text-[#111827]">Upload NetPS CSV</CardTitle>
        <CardDescription className="text-xs text-[#374151]">
          POST /api/v1/admin/netps/imports (max 500 MB)
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 p-4">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="space-y-2">
            <Label>Mode</Label>
            <Select
              value={mode}
              onValueChange={(v) => setMode(v as NetpsImportMode)}
            >
              <SelectTrigger className="h-11">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="full">full</SelectItem>
                <SelectItem value="differential">differential</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Zone System</Label>
            <Select
              value={zoneSystem}
              onValueChange={(v) => setZoneSystem(v as NetpsZoneSystem)}
            >
              <SelectTrigger className="h-11">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="canada">canada</SelectItem>
                <SelectItem value="usa">usa</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between rounded-md border px-4 py-2.5 md:mt-6">
            <Label htmlFor="netps_async">Async (?async=true)</Label>
            <Switch
              id="netps_async"
              checked={runAsync}
              onCheckedChange={setRunAsync}
            />
          </div>
        </div>

        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className="cursor-pointer rounded-lg border-2 border-dashed border-muted-foreground/25 bg-muted/10 px-6 py-8 text-center transition hover:border-primary/60 hover:bg-primary/5"
        >
          <Input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-green-100 text-green-700">
            <UploadCloud className="h-6 w-6" />
          </div>
          <p className="mt-3 text-sm font-medium">
            Click to choose a NetPS CSV or drag &amp; drop
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            .csv up to 500 MB
          </p>
        </div>

        {file && (
          <div className="flex items-center justify-between rounded-lg border border-green-200 bg-green-50/70 px-4 py-3">
            <div className="flex items-center gap-3">
              <FileCheck2 className="h-5 w-5 text-green-700" />
              <div>
                <p className="text-sm font-medium text-foreground">
                  {file.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {(file.size / (1024 * 1024)).toFixed(2)} MB
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={handleClearFile}
            >
              <Trash2 className="h-4 w-4 text-muted-foreground" />
            </Button>
          </div>
        )}

        <div className="flex justify-end">
          <Button
            type="button"
            size="lg"
            disabled={!file || uploading}
            onClick={handleStartImport}
          >
            {uploading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Uploading CSV...
              </>
            ) : (
              <>
                <UploadCloud className="mr-2 h-4 w-4" />
                Start NetPS Import
              </>
            )}
          </Button>
        </div>

        {displayId !== null && (
          <div className="space-y-3 rounded-lg border bg-muted/20 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <span>Import Run #{displayId}</span>
                {displayStatus && (
                  <Badge
                    variant={
                      displayStatus === "done"
                        ? "success"
                        : displayStatus === "failed"
                        ? "destructive"
                        : "processing"
                    }
                  >
                    {displayStatus}
                  </Badge>
                )}
              </div>
              <span className="text-xs text-muted-foreground">
                Mode: {displayMode} · Phase: {displayPhase}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {IMPORT_PHASES.map((phase, idx) => {
                const completed =
                  displayStatus === "done" || idx < currentPhaseIdx;
                const current =
                  displayStatus !== "done" && idx === currentPhaseIdx;
                return (
                  <div
                    key={phase}
                    className={`flex items-center justify-center gap-1 rounded border px-2 py-1.5 text-xs capitalize ${
                      completed
                        ? "border-green-300 bg-green-50 text-green-700"
                        : current
                        ? "border-blue-300 bg-blue-50 text-blue-700 font-medium"
                        : "text-muted-foreground"
                    }`}
                  >
                    {completed && <CheckCircle2 className="h-3 w-3" />}
                    {current && displayStatus !== "failed" && (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    )}
                    <span>{phase}</span>
                  </div>
                );
              })}
            </div>

            {activeRun && (
              <div className="grid grid-cols-3 gap-3 text-center text-xs">
                <div className="rounded border bg-background p-2">
                  <div className="text-muted-foreground">Validated</div>
                  <div className="text-base font-semibold">
                    {activeRun.rows_validated}
                  </div>
                </div>
                <div className="rounded border bg-background p-2">
                  <div className="text-muted-foreground">Staged</div>
                  <div className="text-base font-semibold">
                    {activeRun.rows_staged}
                  </div>
                </div>
                <div className="rounded border bg-background p-2">
                  <div className="text-muted-foreground">Upserted</div>
                  <div className="text-base font-semibold">
                    {activeRun.rows_upserted}
                  </div>
                </div>
              </div>
            )}

            {activeRun?.error && (
              <p className="rounded border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive">
                {activeRun.error}
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
