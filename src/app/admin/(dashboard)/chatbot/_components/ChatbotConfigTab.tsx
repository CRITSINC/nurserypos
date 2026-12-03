"use client";

import { useState } from "react";
import { Save } from "lucide-react";
import {
  useGetChatbotConfigQuery,
  useUpdateChatbotConfigMutation,
} from "@/redux/services/chatbotAdmin";
import { extractAdminErrorMessage } from "@/lib/chatbotAdminApi";
import type { AdminChatbotConfig } from "@/types/chatbot.types";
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
import { Skeleton } from "@/components/admin/ui/skeleton";
import { toasterError, toasterSuccess } from "@/components/core/Toaster";

function parseNum(value: string, fallback: number): number {
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : fallback;
}

function ChatbotConfigForm({ config }: { config: AdminChatbotConfig }) {
  const [updateConfig, { isLoading: saving }] =
    useUpdateChatbotConfigMutation();

  const [enabled, setEnabled] = useState(Boolean(config.enabled));
  const [netpsDataEnabled, setNetpsDataEnabled] = useState(
    Boolean(config.netps_data_enabled)
  );
  const [defaultZone, setDefaultZone] = useState(config.default_zone ?? "");
  const [recommendationsPerAnswer, setRecommendationsPerAnswer] = useState(
    config.recommendations_per_answer !== undefined &&
      config.recommendations_per_answer !== null
      ? String(config.recommendations_per_answer)
      : ""
  );
  const [nativeMin, setNativeMin] = useState(
    config.native_min !== undefined && config.native_min !== null
      ? String(config.native_min)
      : ""
  );
  const [nativeTarget, setNativeTarget] = useState(
    config.native_target !== undefined && config.native_target !== null
      ? String(config.native_target)
      : ""
  );
  const [layoutMaxPlants, setLayoutMaxPlants] = useState(
    config.layout_max_plants !== undefined && config.layout_max_plants !== null
      ? String(config.layout_max_plants)
      : ""
  );
  const [visionThreshold, setVisionThreshold] = useState(
    config.vision_confidence_threshold !== undefined &&
      config.vision_confidence_threshold !== null
      ? String(config.vision_confidence_threshold)
      : ""
  );
  const [escalationEmail, setEscalationEmail] = useState(
    config.escalation_email ?? ""
  );
  const [retentionDays, setRetentionDays] = useState(
    config.retention_days !== undefined && config.retention_days !== null
      ? String(config.retention_days)
      : ""
  );
  const [plantCategoryIds, setPlantCategoryIds] = useState(
    Array.isArray(config.plant_category_ids)
      ? config.plant_category_ids.join(", ")
      : ""
  );
  const [dailyCostBudgetCents, setDailyCostBudgetCents] = useState(
    config.daily_cost_budget_cents !== null &&
      config.daily_cost_budget_cents !== undefined
      ? String(config.daily_cost_budget_cents)
      : ""
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    const parsedCategoryIds = plantCategoryIds
      .split(",")
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n > 0);

    const trimmedBudget = dailyCostBudgetCents.trim();
    const parsedBudget = trimmedBudget ? Number(trimmedBudget) : null;
    if (trimmedBudget && !Number.isFinite(parsedBudget)) {
      toasterError("Daily cost budget must be a valid number.");
      return;
    }

    try {
      const response = await updateConfig({
        enabled,
        netps_data_enabled: netpsDataEnabled,
        default_zone: defaultZone.trim(),
        recommendations_per_answer: parseNum(
          recommendationsPerAnswer,
          config.recommendations_per_answer
        ),
        native_min: parseNum(nativeMin, config.native_min),
        native_target: parseNum(nativeTarget, config.native_target),
        layout_max_plants: parseNum(
          layoutMaxPlants,
          config.layout_max_plants
        ),
        vision_confidence_threshold: parseNum(
          visionThreshold,
          Number(config.vision_confidence_threshold)
        ),
        escalation_email: escalationEmail.trim(),
        retention_days: parseNum(retentionDays, config.retention_days),
        plant_category_ids:
          parsedCategoryIds.length > 0 ? parsedCategoryIds : null,
        daily_cost_budget_cents: parsedBudget,
      }).unwrap();

      toasterSuccess(
        response?.message || "Chatbot configuration updated successfully."
      );
    } catch (err) {
      toasterError(
        extractAdminErrorMessage(err, "Unable to update chatbot configuration.")
      );
    }
  };

  const lastUpdated = config.updated_at ?? config.updatedAt;

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <Card className="overflow-hidden border-[#C5CBD2] bg-white p-0 shadow-sm">
        <CardHeader className="border-b border-[#C5CBD2] bg-[#D9DDE2] px-4 py-2.5">
          <CardTitle className="text-sm font-semibold text-[#111827]">Chatbot Controls</CardTitle>
          <CardDescription className="text-xs text-[#374151]">
            Purge Generation: <strong>#{config.purge_generation}</strong>
            {lastUpdated
              ? ` · Updated ${new Date(lastUpdated).toLocaleString()}`
              : ""}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 p-4">
          <div className="flex items-center justify-between rounded-lg border p-4">
            <Label htmlFor="enabled">enabled</Label>
            <Switch id="enabled" checked={enabled} onCheckedChange={setEnabled} />
          </div>

          <div className="flex items-center justify-between rounded-lg border p-4">
            <Label htmlFor="netps_data_enabled">netps_data_enabled</Label>
            <Switch
              id="netps_data_enabled"
              checked={netpsDataEnabled}
              onCheckedChange={setNetpsDataEnabled}
            />
          </div>
        </CardContent>
      </Card>

      <Card className="overflow-hidden border-[#C5CBD2] bg-white p-0 shadow-sm">
        <CardHeader className="border-b border-[#C5CBD2] bg-[#D9DDE2] px-4 py-2.5">
          <CardTitle className="text-sm font-semibold text-[#111827]">Operational Parameters</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 p-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="default_zone">Default Zone</Label>
            <Input
              id="default_zone"
              className="h-11"
              value={defaultZone}
              onChange={(e) => setDefaultZone(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="escalation_email">Escalation Email</Label>
            <Input
              id="escalation_email"
              type="email"
              className="h-11"
              value={escalationEmail}
              onChange={(e) => setEscalationEmail(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="recommendations_per_answer">
              Recommendations Per Answer
            </Label>
            <Input
              id="recommendations_per_answer"
              type="number"
              min={1}
              className="h-11"
              value={recommendationsPerAnswer}
              onChange={(e) => setRecommendationsPerAnswer(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="layout_max_plants">Layout Max Plants</Label>
            <Input
              id="layout_max_plants"
              type="number"
              min={1}
              className="h-11"
              value={layoutMaxPlants}
              onChange={(e) => setLayoutMaxPlants(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="native_min">Native Min</Label>
            <Input
              id="native_min"
              type="number"
              min={0}
              className="h-11"
              value={nativeMin}
              onChange={(e) => setNativeMin(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="native_target">Native Target</Label>
            <Input
              id="native_target"
              type="number"
              min={0}
              className="h-11"
              value={nativeTarget}
              onChange={(e) => setNativeTarget(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="vision_threshold">
              Vision Confidence Threshold
            </Label>
            <Input
              id="vision_threshold"
              type="number"
              step="0.01"
              min={0}
              max={1}
              className="h-11"
              value={visionThreshold}
              onChange={(e) => setVisionThreshold(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="daily_cost_budget_cents">
              Daily Cost Budget (Cents)
            </Label>
            <Input
              id="daily_cost_budget_cents"
              type="number"
              min={0}
              className="h-11"
              value={dailyCostBudgetCents}
              onChange={(e) => setDailyCostBudgetCents(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Acts only as a tighter cap (cannot exceed server env budget).
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="retention_days">Retention Days</Label>
            <Input
              id="retention_days"
              type="number"
              min={1}
              className="h-11"
              value={retentionDays}
              onChange={(e) => setRetentionDays(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="plant_category_ids">
              Plant Category IDs (comma-separated)
            </Label>
            <Input
              id="plant_category_ids"
              className="h-11"
              value={plantCategoryIds}
              onChange={(e) => setPlantCategoryIds(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={saving}>
          <Save className="mr-2 h-4 w-4" />
          {saving ? "Saving..." : "Save Configuration"}
        </Button>
      </div>
    </form>
  );
}

export default function ChatbotConfigTab() {
  const { data, isLoading, isError, error, refetch } =
    useGetChatbotConfigQuery();
  const config = data?.data;

  if (isLoading) {
    return (
      <Card>
        <CardContent className="space-y-4 p-6">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (isError || !config) {
    return (
      <Card>
        <CardContent className="flex items-center justify-between p-6 text-sm text-destructive">
          <span>
            {extractAdminErrorMessage(
              error,
              "Unable to load chatbot configuration."
            )}
          </span>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  const formKey = String(config.updated_at ?? config.updatedAt ?? config.id);

  return <ChatbotConfigForm key={formKey} config={config} />;
}
