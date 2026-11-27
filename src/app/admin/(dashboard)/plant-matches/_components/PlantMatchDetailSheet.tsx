"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Check,
  HelpCircle,
  History,
  RotateCcw,
  X,
  XCircle,
} from "lucide-react";
import {
  useApprovePlantMatchMutation,
  useGetPlantMatchAuditsQuery,
  useGetPlantMatchDetailQuery,
  useNeedsInfoPlantProductMutation,
  useRejectPlantProductMutation,
  useRevokePlantMatchMutation,
} from "@/redux/services/chatbotAdmin";
import type { PlantProductMatchItem } from "@/types/chatbot.types";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/admin/ui/sheet";
import { ScrollArea } from "@/components/admin/ui/scroll-area";
import { Button } from "@/components/admin/ui/button";
import { Badge } from "@/components/admin/ui/badge";
import { Switch } from "@/components/admin/ui/switch";
import { Label } from "@/components/admin/ui/label";
import { Textarea } from "@/components/admin/ui/textarea";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/admin/ui/tabs";
import { Skeleton } from "@/components/admin/ui/skeleton";
import { toasterError, toasterSuccess } from "@/components/core/Toaster";

interface Props {
  productId: number | null;
  onClose: () => void;
}

function getNetpsPlant(match: PlantProductMatchItem) {
  return match.netpsPlant ?? match.NetpsPlant ?? null;
}

function extractErrorMsg(err: unknown, fallback: string): string {
  const e = err as {
    data?: { error?: string | { message?: string }; message?: string };
  };
  return (
    (typeof e?.data?.error === "string"
      ? e.data.error
      : e?.data?.error?.message) ||
    e?.data?.message ||
    fallback
  );
}

function PlantMatchDetailContent({
  productId,
}: {
  productId: number;
}) {
  const [propagateToSiblings, setPropagateToSiblings] = useState(true);
  const [note, setNote] = useState("");

  const {
    data: detailRes,
    isLoading: detailLoading,
    isError: detailError,
    refetch: refetchDetail,
  } = useGetPlantMatchDetailQuery(productId ?? 0, {
    skip: !productId,
  });

  const {
    data: auditsRes,
    isLoading: auditsLoading,
    refetch: refetchAudits,
  } = useGetPlantMatchAuditsQuery(productId ?? 0, {
    skip: !productId,
  });

  const [approveMatch, { isLoading: approving }] =
    useApprovePlantMatchMutation();
  const [revokeMatch, { isLoading: revoking }] =
    useRevokePlantMatchMutation();
  const [rejectProduct, { isLoading: rejecting }] =
    useRejectPlantProductMutation();
  const [needsInfoProduct, { isLoading: flagging }] =
    useNeedsInfoPlantProductMutation();

  const detail = detailRes?.data;
  const audits = auditsRes?.data ?? [];
  const busy = approving || revoking || rejecting || flagging;

  const handleApprove = async (matchId: number) => {
    try {
      const res = await approveMatch({
        matchId,
        propagateToSiblings,
        note: note.trim() || undefined,
      }).unwrap();
      toasterSuccess(res?.message || `Match #${matchId} approved.`);
      setNote("");
      void refetchDetail();
      void refetchAudits();
    } catch (err) {
      toasterError(extractErrorMsg(err, "Unable to approve match."));
    }
  };

  const handleRevoke = async (matchId: number) => {
    try {
      const res = await revokeMatch({
        matchId,
        note: note.trim() || undefined,
      }).unwrap();
      toasterSuccess(res?.message || `Match #${matchId} revoked to pending.`);
      setNote("");
      void refetchDetail();
      void refetchAudits();
    } catch (err) {
      toasterError(extractErrorMsg(err, "Unable to revoke match."));
    }
  };

  const handleReject = async () => {
    if (!productId) return;
    try {
      const res = await rejectProduct({
        productId,
        note: note.trim() || undefined,
      }).unwrap();
      toasterSuccess(res?.message || `Product #${productId} rejected.`);
      setNote("");
      void refetchDetail();
      void refetchAudits();
    } catch (err) {
      toasterError(extractErrorMsg(err, "Unable to reject product."));
    }
  };

  const handleNeedsInfo = async () => {
    if (!productId) return;
    if (!note.trim()) {
      toasterError("Please enter a review note explaining what info is needed.");
      return;
    }
    try {
      const res = await needsInfoProduct({
        productId,
        note: note.trim(),
      }).unwrap();
      toasterSuccess(
        res?.message || `Product #${productId} flagged as needs_info.`
      );
      setNote("");
      void refetchDetail();
      void refetchAudits();
    } catch (err) {
      toasterError(extractErrorMsg(err, "Unable to flag product."));
    }
  };

  return (
    <ScrollArea className="mt-4 h-[calc(100vh-110px)] pr-3">
          {detailLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-40 w-full" />
            </div>
          ) : detailError || !detail ? (
            <div className="rounded-lg border p-4 text-sm text-destructive">
              Unable to load product match details.
            </div>
          ) : (
            <Tabs defaultValue="candidates" className="space-y-4">
              <TabsList>
                <TabsTrigger value="candidates">
                  Candidates ({detail.matches?.length ?? 0})
                </TabsTrigger>
                <TabsTrigger value="siblings">
                  Matrix Siblings ({detail.siblings?.length ?? 0})
                </TabsTrigger>
                <TabsTrigger value="audits">
                  Audit Log ({audits.length})
                </TabsTrigger>
              </TabsList>

              {/* Product Header Summary */}
              <div className="rounded-lg border bg-muted/20 p-4 text-sm space-y-1">
                <div className="font-semibold text-base">
                  {detail.product.description}
                </div>
                <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                  <span>Product ID: #{detail.product.id}</span>
                  <span>
                    SKU:{" "}
                    {detail.product.custom_sku ||
                      detail.product.system_sku ||
                      "—"}
                  </span>
                  <span>
                    Price: ${Number(detail.product.price ?? 0).toFixed(2)}
                  </span>
                  <span>QOH: {detail.product.qoh ?? 0}</span>
                </div>
              </div>

              {/* Candidates Tab */}
              <TabsContent value="candidates" className="space-y-4">
                <div className="space-y-3 rounded-lg border p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Propagate approval to matrix siblings</Label>
                      <p className="text-xs text-muted-foreground">
                        Applies approved NetPS link to container sizes with
                        matching descriptions.
                      </p>
                    </div>
                    <Switch
                      checked={propagateToSiblings}
                      onCheckedChange={setPropagateToSiblings}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="review_note">
                      Review Note (required for Needs Info)
                    </Label>
                    <Textarea
                      id="review_note"
                      rows={2}
                      placeholder="Add verification or rejection notes..."
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                    />
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={handleNeedsInfo}
                    >
                      <HelpCircle className="mr-1.5 h-4 w-4 text-yellow-600" />
                      Mark Needs Info
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={busy}
                      onClick={handleReject}
                    >
                      <XCircle className="mr-1.5 h-4 w-4" />
                      Reject Product
                    </Button>
                  </div>
                </div>

                {detail.matches?.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No candidate NetPS matches found for this product.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {detail.matches.map((match) => {
                      const plant = getNetpsPlant(match);
                      const conf = Number(match.confidence ?? 0);
                      const features = match.features as Record<
                        string,
                        unknown
                      > | null;
                      const canApprove = match.status !== "no_match";

                      return (
                        <div
                          key={match.id}
                          className={`rounded-lg border p-4 space-y-2.5 ${
                            match.status === "approved"
                              ? "border-green-400 bg-green-50/40"
                              : ""
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <Badge variant="outline">
                                  Rank #{match.rank ?? "—"}
                                </Badge>
                                <span className="font-semibold">
                                  {plant?.common_name ||
                                    plant?.botanic_name ||
                                    "No NetPS Plant"}
                                </span>
                              </div>
                              {plant?.botanic_name && (
                                <p className="text-xs italic text-muted-foreground mt-0.5">
                                  {plant.botanic_name}
                                  {plant.cultivar
                                    ? ` · '${plant.cultivar}'`
                                    : ""}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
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
                              <Badge
                                variant={
                                  match.status === "approved"
                                    ? "success"
                                    : match.status === "rejected"
                                    ? "destructive"
                                    : match.status === "needs_info"
                                    ? "warning"
                                    : "processing"
                                }
                              >
                                {match.status}
                              </Badge>
                            </div>
                          </div>

                          {plant && (
                            <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                              {plant.primary_category && (
                                <span>Category: {plant.primary_category}</span>
                              )}
                              {plant.hardiness_zone_ab && (
                                <span>Zone: {plant.hardiness_zone_ab}</span>
                              )}
                              {plant.plant_origin && (
                                <span>Origin: {plant.plant_origin}</span>
                              )}
                              {plant.is_invasive && (
                                <Badge variant="destructive">
                                  <AlertTriangle className="mr-1 h-3 w-3" />
                                  Invasive
                                </Badge>
                              )}
                              {plant.is_toxic_flag && (
                                <Badge variant="warning">
                                  <AlertTriangle className="mr-1 h-3 w-3" />
                                  Toxic Flag
                                </Badge>
                              )}
                            </div>
                          )}

                          {features && (
                            <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                              {features.botanicSim !== undefined && (
                                <span>
                                  Botanic Sim:{" "}
                                  {Number(features.botanicSim).toFixed(2)}
                                </span>
                              )}
                              {features.commonSim !== undefined && (
                                <span>
                                  Common Sim:{" "}
                                  {Number(features.commonSim).toFixed(2)}
                                </span>
                              )}
                              {features.cultivarScore !== undefined && (
                                <span>
                                  Cultivar:{" "}
                                  {Number(features.cultivarScore).toFixed(2)}
                                </span>
                              )}
                            </div>
                          )}

                          {match.review_note && (
                            <p className="rounded bg-muted p-2 text-xs">
                              <strong>Note:</strong> {match.review_note}
                            </p>
                          )}

                          <div className="flex flex-wrap gap-2 pt-1">
                            {match.status === "approved" ? (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={busy}
                                onClick={() => handleRevoke(match.id)}
                              >
                                <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                                Revoke Approval
                              </Button>
                            ) : (
                              canApprove && (
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={busy}
                                  onClick={() => handleApprove(match.id)}
                                >
                                  <Check className="mr-1.5 h-3.5 w-3.5" />
                                  Approve Match
                                </Button>
                              )
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </TabsContent>

              {/* Matrix Siblings Tab */}
              <TabsContent value="siblings" className="space-y-3">
                {detail.siblings?.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No matrix siblings found for this product.
                  </p>
                ) : (
                  detail.siblings.map((sib) => (
                    <div
                      key={sib.id}
                      className="flex items-center justify-between rounded-lg border p-3 text-sm"
                    >
                      <div>
                        <div className="font-medium">{sib.description}</div>
                        <div className="text-xs text-muted-foreground">
                          ID: #{sib.id} · SKU:{" "}
                          {sib.custom_sku || sib.system_sku || "—"}
                        </div>
                      </div>
                      <div className="text-right text-xs">
                        <div className="font-semibold">
                          ${Number(sib.price ?? 0).toFixed(2)}
                        </div>
                        <div className="text-muted-foreground">
                          QOH: {sib.qoh ?? 0}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </TabsContent>

              {/* Audit Log Tab */}
              <TabsContent value="audits" className="space-y-3">
                {auditsLoading ? (
                  <Skeleton className="h-24 w-full" />
                ) : audits.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No review audit events recorded yet.
                  </p>
                ) : (
                  audits.map((audit) => {
                    const ts = audit.created_at ?? audit.createdAt;
                    return (
                      <div
                        key={audit.id}
                        className="rounded-lg border p-3 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1.5 font-semibold capitalize">
                            <History className="h-3.5 w-3.5 text-primary" />
                            {audit.action.replace("_", " ")}
                          </span>
                          <span className="text-muted-foreground">
                            {ts ? new Date(ts).toLocaleString() : "—"}
                          </span>
                        </div>
                        {audit.note && <p>Note: {audit.note}</p>}
                        <div className="text-muted-foreground">
                          Actor ID: {audit.actor_id ?? "System"} · Match ID:{" "}
                          {audit.match_id ?? "—"}
                        </div>
                      </div>
                    );
                  })
                )}
              </TabsContent>
            </Tabs>
          )}
        </ScrollArea>
  );
}

export default function PlantMatchDetailSheet({ productId, onClose }: Props) {
  return (
    <Sheet
      open={!!productId}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent className="w-full sm:max-w-2xl">
        <SheetHeader className="flex-shrink-0 flex-row justify-between gap-4 bg-popover text-left">
          <SheetTitle className="m-3">
            Plant Match Review — Product #{productId}
          </SheetTitle>
          <SheetClose asChild>
            <Button variant="ghost" size="icon">
              <X className="size-5" />
            </Button>
          </SheetClose>
        </SheetHeader>

        {productId ? (
          <PlantMatchDetailContent key={productId} productId={productId} />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
