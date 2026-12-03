"use client";

import { useState } from "react";
import { Loader2, Play } from "lucide-react";
import { useTriggerNetpsMatchRunMutation } from "@/redux/services/chatbotAdmin";
import { extractAdminErrorMessage } from "@/lib/chatbotAdminApi";
import type { NetpsMatchRunResult } from "@/types/chatbot.types";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/admin/ui/card";
import { Button } from "@/components/admin/ui/button";
import { Label } from "@/components/admin/ui/label";
import { Switch } from "@/components/admin/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/admin/ui/select";
import { toasterError, toasterSuccess } from "@/components/core/Toaster";

export default function MatchRunnerCard() {
  const [scope, setScope] = useState<"unmatched" | "all">("unmatched");
  const [runAsync, setRunAsync] = useState(true);
  const [lastResult, setLastResult] = useState<NetpsMatchRunResult | null>(
    null
  );

  const [triggerMatchRun, { isLoading }] = useTriggerNetpsMatchRunMutation();

  const handleRun = async () => {
    setLastResult(null);
    try {
      const res = await triggerMatchRun({ scope, async: runAsync }).unwrap();
      toasterSuccess(
        res?.message || `Match run triggered (scope: ${scope}).`
      );
      if (res?.data) {
        setLastResult(res.data);
      }
    } catch (err: unknown) {
      toasterError(
        extractAdminErrorMessage(err, "Unable to trigger match run.")
      );
    }
  };

  return (
    <Card className="overflow-hidden border-[#C5CBD2] bg-white p-0 shadow-sm">
      <CardHeader className="border-b border-[#C5CBD2] bg-[#D9DDE2] px-4 py-2.5">
        <CardTitle className="text-sm font-semibold text-[#111827]">
          Catalog-to-Plant Match Runner
        </CardTitle>
        <CardDescription className="text-xs text-[#374151]">
          Runs fuzzy botanical/common/cultivar matching against active
          Lightspeed products. Never overwrites human staff decisions (approved,
          rejected, needs_info).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 p-4">
        <div className="grid gap-4 md:grid-cols-3 md:items-end">
          <div className="space-y-2">
            <Label>Matching Scope</Label>
            <Select
              value={scope}
              onValueChange={(v) => setScope(v as "unmatched" | "all")}
            >
              <SelectTrigger className="h-11">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="unmatched">
                  Unmatched only (skip approved)
                </SelectItem>
                <SelectItem value="all">
                  All in-scope products (re-score pending)
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between rounded-md border px-4 py-2.5">
            <div>
              <Label>Run Async (?async=true)</Label>
              <p className="text-xs text-muted-foreground">
                Queue background job
              </p>
            </div>
            <Switch checked={runAsync} onCheckedChange={setRunAsync} />
          </div>

          <Button
            type="button"
            size="lg"
            disabled={isLoading}
            onClick={handleRun}
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Running Match...
              </>
            ) : (
              <>
                <Play className="mr-2 h-4 w-4" />
                Trigger Match Run
              </>
            )}
          </Button>
        </div>

        {lastResult && (
          <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/20 p-4 text-center text-xs sm:grid-cols-5">
            <div>
              <div className="text-muted-foreground">Processed</div>
              <div className="text-base font-semibold">
                {lastResult.processedCount ?? lastResult.processed ?? 0}
              </div>
            </div>
            <div>
              <div className="text-muted-foreground">Matched</div>
              <div className="text-base font-semibold text-green-600">
                {lastResult.matchedCount ?? lastResult.matched ?? 0}
              </div>
            </div>
            <div>
              <div className="text-muted-foreground">No Match</div>
              <div className="text-base font-semibold">
                {lastResult.noMatchCount ?? lastResult.noMatch ?? 0}
              </div>
            </div>
            <div>
              <div className="text-muted-foreground">Preserved Reviews</div>
              <div className="text-base font-semibold text-blue-600">
                {lastResult.preservedHumanDecisionsCount ??
                  lastResult.preservedDecisions ??
                  0}
              </div>
            </div>
            <div>
              <div className="text-muted-foreground">Obsolete Cleared</div>
              <div className="text-base font-semibold">
                {lastResult.obsoletePendingDeletedCount ??
                  lastResult.deletedObsoletePending ??
                  0}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
