"use client";

import { useState, type ReactNode } from "react";
import { BarChart3, Table2 } from "lucide-react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { messages } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";

/** Validated categorical slots; use in this order, never cycled. */
export const SERIES = ["var(--series-1)", "var(--series-2)", "var(--series-3)"] as const;
/** Single-series bars use the brand color. */
export const SINGLE = "var(--chart-1)";

export const AXIS_TICK = { fontSize: 12, fill: "var(--muted-foreground)" };
export const GRID_STROKE = "var(--border)";

export const TOOLTIP_PROPS = {
  cursor: { fill: "var(--muted)" },
  contentStyle: {
    background: "var(--popover)",
    color: "var(--popover-foreground)",
    border: "1px solid var(--border)",
    borderRadius: 12,
    boxShadow: "var(--elevation-2)",
    fontSize: 13,
  },
  labelStyle: { color: "var(--popover-foreground)", fontWeight: 600 },
  itemStyle: { color: "var(--popover-foreground)" },
} as const;

/** Rounded 4px data-end on vertical bars, anchored to the baseline. */
export const BAR_RADIUS: [number, number, number, number] = [4, 4, 0, 0];
export const HBAR_RADIUS: [number, number, number, number] = [0, 4, 4, 0];

export interface LegendItem {
  label: string;
  color: string;
  /** Line dash pattern, so the legend matches dashed series. */
  dash?: string;
}

export interface TableView {
  columns: string[];
  rows: (string | number)[][];
}

const LABELS = {
  chart: messages.pages.common.chartView,
  table: messages.pages.common.tableView,
  view: messages.pages.common.viewAs,
};

/**
 * Chart card: title, one-line summary, legend (>= 2 series) and a
 * chart/table toggle so the numbers are never only in the picture.
 */
export function ChartFrame({
  title,
  summary,
  legend,
  table,
  height = 260,
  children,
  className,
}: {
  title: string;
  summary?: string;
  legend?: LegendItem[];
  table?: TableView;
  height?: number;
  children: ReactNode;
  className?: string;
}) {
  const [view, setView] = useState<"chart" | "table">("chart");

  return (
    <section className={cn("surface flex min-w-0 flex-col gap-4 rounded-2xl p-5", className)}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="text-base font-semibold tracking-tight text-foreground">{title}</h2>
          {summary ? <p className="text-sm text-muted-foreground">{summary}</p> : null}
        </div>
        {table ? (
          <div
            role="radiogroup"
            aria-label={`${LABELS.view}: ${title}`}
            className="inline-flex gap-1 rounded-lg bg-foreground/5 p-0.5"
          >
            {(["chart", "table"] as const).map((v) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={view === v}
                aria-label={LABELS[v]}
                title={LABELS[v]}
                onClick={() => setView(v)}
                className={cn(
                  "inline-flex size-11 items-center justify-center rounded-md text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:size-8",
                  view === v && "bg-card text-foreground shadow-sm",
                )}
              >
                {v === "chart" ? <BarChart3 aria-hidden className="size-4" /> : <Table2 aria-hidden className="size-4" />}
              </button>
            ))}
          </div>
        ) : null}
      </header>

      {legend && legend.length >= 2 && view === "chart" ? (
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {legend.map((item) => (
            <li key={item.label} className="flex items-center gap-2 text-xs text-muted-foreground">
              {item.dash !== undefined ? (
                <svg aria-hidden width="20" height="4" className="shrink-0">
                  <line x1="0" y1="2" x2="20" y2="2" stroke={item.color} strokeWidth="2" strokeDasharray={item.dash || undefined} />
                </svg>
              ) : (
                <span aria-hidden className="size-2.5 rounded-[3px]" style={{ background: item.color }} />
              )}
              {item.label}
            </li>
          ))}
        </ul>
      ) : null}

      {view === "chart" || !table ? (
        <div style={{ height }} className="min-w-0">
          {children}
        </div>
      ) : (
        <div className="max-h-[22rem] overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                {table.columns.map((c, i) => (
                  <TableHead key={c} className={i > 0 ? "text-right" : undefined}>
                    {c}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {table.rows.map((row, r) => (
                <TableRow key={r}>
                  {row.map((cell, i) => (
                    <TableCell key={i} className={i > 0 ? "text-right tabular-nums" : undefined}>
                      {cell}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}

/** Horizontal proportion bars in plain HTML, for short categorical lists. */
export function ProportionList({
  items,
  color = SINGLE,
  emptyLabel,
}: {
  items: { key: string; label: ReactNode; value: number }[];
  color?: string;
  emptyLabel: string;
}) {
  const max = Math.max(0, ...items.map((i) => i.value));
  if (max === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">{emptyLabel}</p>;
  }
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) => (
        <li key={item.key} className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="min-w-0 text-foreground">{item.label}</span>
            <span className="font-semibold text-foreground tabular-nums">{item.value}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full"
              style={{ width: `${(item.value / max) * 100}%`, background: color }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
