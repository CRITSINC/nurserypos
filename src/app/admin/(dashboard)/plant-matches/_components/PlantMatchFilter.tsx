"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Card } from "@/components/admin/ui/card";
import { Input } from "@/components/admin/ui/input";
import { Button } from "@/components/admin/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/admin/ui/select";

export default function PlantMatchFilter() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [q, setQ] = useState(searchParams.get("q") || "");
  const [status, setStatus] = useState(searchParams.get("status") || "all");
  const [band, setBand] = useState(searchParams.get("band") || "all");
  const [categoryId, setCategoryId] = useState(
    searchParams.get("categoryId") || ""
  );

  const handleFilter = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", "1");

    if (q.trim()) params.set("q", q.trim());
    else params.delete("q");

    if (status && status !== "all") params.set("status", status);
    else params.delete("status");

    if (band && band !== "all") params.set("band", band);
    else params.delete("band");

    if (categoryId.trim() && Number.isFinite(Number(categoryId.trim()))) {
      params.set("categoryId", categoryId.trim());
    } else {
      params.delete("categoryId");
    }

    const qs = params.toString();
    router.push(qs ? `/admin/plant-matches?${qs}` : "/admin/plant-matches");
  };

  const handleReset = () => {
    setQ("");
    setStatus("all");
    setBand("all");
    setCategoryId("");
    router.push("/admin/plant-matches");
  };

  return (
    <Card className="mb-5">
      <form
        onSubmit={handleFilter}
        className="flex flex-col gap-4 lg:flex-row lg:items-center"
      >
        <Input
          type="search"
          placeholder="Search product description, SKU, or botanical name..."
          className="h-12 lg:flex-1"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />

        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="h-12 w-full lg:w-[170px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="needs_info">Needs Info</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
            <SelectItem value="no_match">No Match</SelectItem>
          </SelectContent>
        </Select>

        <Select value={band} onValueChange={setBand}>
          <SelectTrigger className="h-12 w-full lg:w-[170px]">
            <SelectValue placeholder="Confidence Band" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Bands</SelectItem>
            <SelectItem value="high">High (&ge; 0.85)</SelectItem>
            <SelectItem value="medium">Medium (0.60–0.85)</SelectItem>
            <SelectItem value="discard">Discard (&lt; 0.60)</SelectItem>
          </SelectContent>
        </Select>

        <Input
          type="number"
          placeholder="Category ID"
          className="h-12 w-full lg:w-[130px]"
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
        />

        <div className="flex w-full gap-3 lg:w-auto">
          <Button type="submit" size="lg" className="flex-1 lg:w-[110px]">
            Filter
          </Button>
          <Button
            type="button"
            size="lg"
            variant="secondary"
            className="flex-1 lg:w-[110px]"
            onClick={handleReset}
          >
            Reset
          </Button>
        </div>
      </form>
    </Card>
  );
}
