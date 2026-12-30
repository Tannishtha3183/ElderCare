"use client";

import React from "react";
import { useLanguage } from "./LanguageContext";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatMinutesToClock, formatShortDate } from "@/lib/utils";
import type { DailyActivitySummary, LotarAnalysis } from "@/lib/types";

const CHART_COLORS = {
  forest: "#654735",   /* Teak — primary observed line */
  sage: "#D8C2A0",     /* Sand — baseline band & secondary bar */
  teal: "#778568",     /* Tulsi — regularity & baseline median */
  sand: "#EFE6D5",
  amber: "#9E6E24",    /* Earthy ochre/amber */
  coral: "#A85E43",    /* Terracotta — restrained highlight/outliers */
  ink: "#3B281E",
  muted: "#665041",
  grid: "#E6DAC5",
};

export function LotarActivityChart({
  series,
  height = 280,
}: {
  series: LotarAnalysis["dailySeries"];
  height?: number;
}) {
  const { t } = useLanguage();
  const data = series.map((d) => ({
    date: formatShortDate(d.localDate),
    rawDate: d.localDate,
    eventCount: d.eventCount,
    baselineMedian: d.baselineMedian,
    iqrBand: [d.iqrLow, d.iqrHigh] as [number, number],
    iqrLow: d.iqrLow,
    iqrHigh: d.iqrHigh,
    outside: d.isOutsideIqr,
    segment: d.windowSegment,
  }));

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 10, right: 16, left: -12, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 4" stroke={CHART_COLORS.grid} vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 11, fill: CHART_COLORS.muted }}
            tickLine={false}
            axisLine={{ stroke: CHART_COLORS.grid }}
            minTickGap={22}
          />
          <YAxis
            tick={{ fontSize: 11, fill: CHART_COLORS.muted }}
            tickLine={false}
            axisLine={false}
            unit=""
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#FCF9F2",
              borderColor: "#DECDB3",
              borderRadius: 10,
              fontSize: 12,
              boxShadow: "0 4px 16px rgba(25,60,54,0.08)",
            }}
            formatter={(val, name) => {
              if (name === "Recent days") return [`${val} moments/day`, name];
              if (name === "Usual day") return [`${val} moments/day`, name];
              if (name === "Usual high") return [`${val} moments`, name];
              if (name === "Usual low") return [`${val} moments`, name];
              return [String(val), name];
            }}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Area
            type="monotone"
            dataKey="iqrHigh"
            name={t("rep.colUsual") + " ↑"}
            stroke="#D8C2A0"
            fill="#D8C2A0"
            fillOpacity={0.28}
            strokeWidth={1}
            isAnimationActive={false}
          />
          <Area
            type="monotone"
            dataKey="iqrLow"
            name={t("rep.colUsual") + " ↓"}
            stroke="#D8C2A0"
            fill="#FCF9F2"
            fillOpacity={1}
            strokeWidth={1}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="baselineMedian"
            name={t("rep.colUsual")}
            stroke={CHART_COLORS.teal}
            strokeDasharray="4 4"
            strokeWidth={1.75}
            dot={false}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="eventCount"
            name={t("rep.colRecent")}
            stroke={CHART_COLORS.forest}
            strokeWidth={2.25}
            isAnimationActive={false}
            dot={(props) => {
              const { cx, cy, payload } = props;
              if (cx === undefined || cy === undefined) return <g key={String(cx)} />;
              return (
                <circle
                  key={`${payload.rawDate}-dot`}
                  cx={cx}
                  cy={cy}
                  r={payload.outside ? 4.2 : 2.6}
                  fill={payload.outside ? CHART_COLORS.coral : CHART_COLORS.forest}
                  stroke="#FFFFFF"
                  strokeWidth={1.2}
                />
              );
            }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RegularityTrendChart({
  series,
  height = 230,
}: {
  series: LotarAnalysis["dailySeries"];
  height?: number;
}) {
  const data = series.map((d) => ({
    date: formatShortDate(d.localDate),
    regularity: d.regularityScore,
    segment: d.windowSegment,
  }));

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 16, left: -12, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 4" stroke={CHART_COLORS.grid} vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 11, fill: CHART_COLORS.muted }}
            tickLine={false}
            axisLine={{ stroke: CHART_COLORS.grid }}
            minTickGap={22}
          />
          <YAxis
            domain={[0, 100]}
            tick={{ fontSize: 11, fill: CHART_COLORS.muted }}
            tickLine={false}
            axisLine={false}
            unit="%"
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#FCF9F2",
              borderColor: "#DECDB3",
              borderRadius: 10,
              fontSize: 12,
            }}
            formatter={(val) => [`${val}% similarity`, "Routine regularity"]}
          />
          <Area
            type="monotone"
            dataKey="regularity"
            name="Routine regularity"
            stroke={CHART_COLORS.teal}
            fill={CHART_COLORS.sage}
            fillOpacity={0.32}
            strokeWidth={2}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function WakeDriftChart({
  series,
  height = 230,
}: {
  series: LotarAnalysis["dailySeries"];
  height?: number;
}) {
  const data = series
    .filter((d) => d.wakeMinute !== null)
    .map((d) => ({
      date: formatShortDate(d.localDate),
      wake: d.wakeMinute,
      baseline: d.baselineWakeMedian,
    }));

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 16, left: 4, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 4" stroke={CHART_COLORS.grid} vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 11, fill: CHART_COLORS.muted }}
            tickLine={false}
            axisLine={{ stroke: CHART_COLORS.grid }}
            minTickGap={22}
          />
          <YAxis
            domain={["auto", "auto"]}
            tick={{ fontSize: 11, fill: CHART_COLORS.muted }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) => formatMinutesToClock(Number(v)).replace(" AM", "a").replace(" PM", "p")}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#FCF9F2",
              borderColor: "#DECDB3",
              borderRadius: 10,
              fontSize: 12,
            }}
            formatter={(val, name) => [
              formatMinutesToClock(Number(val)),
              name,
            ]}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Line
            type="monotone"
            dataKey="baseline"
            name="Personal wake median"
            stroke={CHART_COLORS.teal}
            strokeDasharray="4 4"
            strokeWidth={1.75}
            dot={false}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="wake"
            name="Observed wake-up"
            stroke={CHART_COLORS.amber}
            strokeWidth={2.2}
            dot={{ r: 2.5 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function HourlyComparisonChart({
  baselineHourly,
  observedBuckets5Min,
  height = 240,
}: {
  baselineHourly: number[];
  observedBuckets5Min: number[];
  height?: number;
}) {
  const data = Array.from({ length: 24 }, (_, h) => {
    let observed = 0;
    for (let b = h * 12; b < (h + 1) * 12; b++) {
      observed += observedBuckets5Min[b] ?? 0;
    }
    return {
      hour: `${String(h).padStart(2, "0")}:00`,
      baseline: baselineHourly[h] ?? 0,
      observed,
    };
  });

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 4" stroke={CHART_COLORS.grid} vertical={false} />
          <XAxis
            dataKey="hour"
            tick={{ fontSize: 10, fill: CHART_COLORS.muted }}
            tickLine={false}
            axisLine={{ stroke: CHART_COLORS.grid }}
            interval={2}
          />
          <YAxis
            tick={{ fontSize: 11, fill: CHART_COLORS.muted }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#FCF9F2",
              borderColor: "#DECDB3",
              borderRadius: 10,
              fontSize: 12,
            }}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Bar
            dataKey="baseline"
            name="Baseline median/hr"
            fill={CHART_COLORS.sage}
            radius={[3, 3, 0, 0]}
            isAnimationActive={false}
          />
          <Bar
            dataKey="observed"
            name="Selected day/hr"
            fill={CHART_COLORS.forest}
            radius={[3, 3, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RoomDistributionChart({
  distributionPct,
  height = 230,
}: {
  distributionPct: Record<string, number>;
  height?: number;
}) {
  const palette = [
    CHART_COLORS.forest,  /* Teak */
    CHART_COLORS.teal,    /* Tulsi */
    CHART_COLORS.sage,    /* Sand */
    CHART_COLORS.coral,   /* Terracotta */
    "#9BA68B",            /* Lighter Tulsi */
    "#C9B18D",            /* Muted Sand */
  ];
  const data = Object.entries(distributionPct)
    .sort((a, b) => b[1] - a[1])
    .map(([room, pct]) => ({ room, pct }));

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 4, right: 20, left: 20, bottom: 4 }}
        >
          <CartesianGrid strokeDasharray="3 4" stroke={CHART_COLORS.grid} horizontal={false} />
          <XAxis
            type="number"
            tick={{ fontSize: 11, fill: CHART_COLORS.muted }}
            unit="%"
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="room"
            width={88}
            tick={{ fontSize: 11, fill: CHART_COLORS.ink }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "#FCF9F2",
              borderColor: "#DECDB3",
              borderRadius: 10,
              fontSize: 12,
            }}
            formatter={(val) => [`${val}% of events`, "Share"]}
          />
          <Bar dataKey="pct" radius={[0, 4, 4, 0]} isAnimationActive={false}>
            {data.map((_, i) => (
              <Cell key={i} fill={palette[i % palette.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/**
 * Days × 30-min-interval routine heatmap derived from 5-min temporal aggregation.
 */
export function ActivityHeatmapMatrix({
  summaries,
  maxDays = 15,
}: {
  summaries: DailyActivitySummary[];
  maxDays?: number;
}) {
  const rows = summaries.slice(-maxDays);
  if (rows.length === 0) return null;

  const cellColor = (count: number) => {
    if (count === 0) return "#EFE6D5";
    if (count === 1) return "#DFD5BD";
    if (count === 2) return "#B3BD9F";
    if (count === 3) return "#778568";
    return "#654735";
  };

  return (
    <div className="overflow-x-auto pb-2">
      <div className="min-w-[680px] space-y-1">
        {/* Time axis header */}
        <div className="flex items-center pl-16 pb-1">
          {[0, 3, 6, 9, 12, 15, 18, 21].map((h) => (
            <div
              key={h}
              className="flex-1 text-[10px] text-ec-muted font-medium"
            >
              {String(h).padStart(2, "0")}:00
            </div>
          ))}
        </div>

        {rows.map((day) => (
          <div key={day.localDate} className="flex items-center gap-2">
            <span className="w-14 text-[11px] text-ec-muted shrink-0 tabular-nums">
              {formatShortDate(day.localDate)}
            </span>
            <div className="flex-1 grid grid-cols-[repeat(48,minmax(0,1fr))] gap-[2px]">
              {day.buckets30Min.map((val, idx) => {
                const startMin = idx * 30;
                return (
                  <div
                    key={idx}
                    title={`${day.localDate} · ${formatMinutesToClock(startMin)} · ${val} event(s)`}
                    className="h-4 rounded-[2px] transition-opacity hover:opacity-80"
                    style={{ backgroundColor: cellColor(val) }}
                  />
                );
              })}
            </div>
          </div>
        ))}

        {/* Legend */}
        <div className="flex items-center justify-end gap-2 pt-2 text-[10px] text-ec-muted">
          <span>Quieter</span>
          {[0, 1, 2, 3, 4].map((v) => (
            <span
              key={v}
              className="h-3 w-3 rounded-[2px] inline-block border border-ec-border"
              style={{ backgroundColor: cellColor(v) }}
            />
          ))}
          <span>More active (events / 30 min)</span>
        </div>
      </div>
    </div>
  );
}
