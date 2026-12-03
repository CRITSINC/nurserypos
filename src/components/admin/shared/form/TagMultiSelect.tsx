"use client";

import { useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/admin/ui/popover";

type TagOption = {
  id?: number;
  name: string;
};

type TagMultiSelectProps = {
  value: string | undefined;
  onChange: (nextValue: string) => void;
  tags: TagOption[];
  loading?: boolean;
  placeholder?: string;
};

export function TagMultiSelect({
  value,
  onChange,
  tags,
  loading = false,
  placeholder = "Select tags",
}: TagMultiSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const selectedTags =
    typeof value === "string"
      ? value
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean)
      : [];

  const filteredTags = tags.filter((tag) =>
    tag.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  const toggleTag = (tagName: string) => {
    const nextTags = selectedTags.includes(tagName)
      ? selectedTags.filter((tag) => tag !== tagName)
      : [...selectedTags, tagName];
    onChange(nextTags.join(", "));
  };

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) setSearch("");
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={loading}
          aria-expanded={open}
          className="flex min-h-10 w-full items-center justify-between gap-2 rounded-md border border-[#9CA3AF] bg-transparent px-3 py-1.5 text-left text-sm text-[#111827] transition-colors focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <div className="flex flex-1 flex-wrap items-center gap-1.5">
            {selectedTags.length > 0 ? (
              selectedTags.map((tagName) => (
                <span
                  key={tagName}
                  className="inline-flex items-center gap-1 rounded border border-[#CBD5E1] bg-[#E5E9EE] px-2 py-0.5 text-xs font-medium text-[#111827]"
                >
                  <span>{tagName}</span>
                  <span
                    role="button"
                    tabIndex={0}
                    aria-label={`Remove ${tagName}`}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      toggleTag(tagName);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        e.stopPropagation();
                        toggleTag(tagName);
                      }
                    }}
                    className="inline-flex h-3.5 w-3.5 cursor-pointer items-center justify-center rounded-sm text-[#4B5563] hover:bg-[#CBD5E1] hover:text-[#111827]"
                  >
                    <X className="h-3 w-3" />
                  </span>
                </span>
              ))
            ) : (
              <span className="text-[#6B7280]">
                {loading ? "Loading tags..." : placeholder}
              </span>
            )}
          </div>
          <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
        </button>
      </PopoverTrigger>

      <PopoverContent
        align="start"
        className="w-[var(--radix-popover-trigger-width)] border-[#9CA3AF] bg-white p-0 shadow-md"
      >
        <div className="flex items-center gap-2 border-b border-[#D1D5DB] px-3 py-1.5">
          <Search className="h-4 w-4 shrink-0 text-[#6B7280]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tags..."
            className="!h-8 w-full !rounded-none !border-0 !bg-transparent !p-0 text-sm text-[#111827] !shadow-none placeholder:text-[#6B7280] focus:!outline-none focus:!ring-0"
          />
          {selectedTags.length > 0 && (
            <button
              type="button"
              onClick={() => onChange("")}
              className="shrink-0 text-xs font-medium text-[#2563EB] hover:underline"
            >
              Clear
            </button>
          )}
        </div>

        <div
          onWheel={(e) => e.stopPropagation()}
          className="max-h-56 overflow-y-auto p-1"
        >
          {filteredTags.length === 0 ? (
            <div className="px-3 py-4 text-center text-xs text-[#6B7280]">
              No tags found
            </div>
          ) : (
            filteredTags.map((tag) => {
              const isSelected = selectedTags.includes(tag.name);

              return (
                <button
                  key={tag.name}
                  type="button"
                  onClick={() => toggleTag(tag.name)}
                  className="flex w-full items-center gap-2.5 rounded-sm px-2.5 py-2 text-left text-sm text-[#111827] hover:bg-[#F3F4F6]"
                >
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border ${
                      isSelected
                        ? "border-primary bg-primary text-white"
                        : "border-[#9CA3AF] bg-white"
                    }`}
                  >
                    {isSelected && (
                      <Check className="h-3 w-3" strokeWidth={3} />
                    )}
                  </span>
                  <span className="truncate">{tag.name}</span>
                </button>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

