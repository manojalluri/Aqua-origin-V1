"use client";
import { ArrowDown, ArrowUp } from "lucide-react";
import { fmtDate, fmtDateTime, inr } from "@/lib/shared";
import { Pill } from "./ui";

export type PriceRow = { count_id: number; count: number; price: number; previous_price: number | null; changed_at: string | null; just_updated: boolean };
export type PriceData = { list: null | { published_at: string; valid_until: string | null; expired: boolean; today: boolean }; prices: PriceRow[] };

export const NO_PRICES = "Today's prices are not available yet. Please check again later.";

export function ListStatus({ list }: { list: NonNullable<PriceData["list"]> }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      {list.expired ? (
        <Pill className="bg-amber-200 text-amber-950">Validity ended</Pill>
      ) : (
        <Pill className="bg-green-100 text-green-800">Active price list</Pill>
      )}
      <span>Updated {fmtDateTime(list.published_at)}</span>
      {list.valid_until && <span>· {list.expired ? "Was valid" : "Valid"} until {fmtDate(list.valid_until)}</span>}
    </div>
  );
}

/** Change against the previous published price. Deliberately neutral in colour. */
export function Trend({ row }: { row: PriceRow }) {
  if (row.previous_price === null) return null;
  const diff = Math.round((row.price - row.previous_price) * 100) / 100;
  if (!diff) return null;
  const Icon = diff > 0 ? ArrowUp : ArrowDown;
  return (
    <span className="inline-flex items-center gap-1 text-sm text-muted">
      <Icon className="size-4" aria-label={diff > 0 ? "Higher than before" : "Lower than before"} />
      {inr(Math.abs(diff))} <span className="text-xs">(was {inr(row.previous_price)})</span>
    </span>
  );
}
