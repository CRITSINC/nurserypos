import React from "react";
import { cn } from "@/lib/utils";

type AdminSectionCardProps = {
  title: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  headerActions?: React.ReactNode;
};

export function AdminSectionCard({
  title,
  children,
  className,
  bodyClassName,
  headerActions,
}: AdminSectionCardProps) {
  return (
    <section
      className={cn(
        "overflow-hidden rounded-lg border border-[#C5CBD2] bg-white shadow-sm",
        className
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b border-[#C5CBD2] bg-[#D9DDE2] px-4 py-2.5">
        <h3 className="text-sm font-semibold text-[#111827]">{title}</h3>
        {headerActions}
      </div>

      <div className={cn("p-4", bodyClassName)}>{children}</div>
    </section>
  );
}

