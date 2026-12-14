/** The only file that imports Recharts, so the library stays in the Dashboard's chunk. */
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type BarShapeProps,
} from "recharts";
import { formatCount } from "@/lib/format";
import { statusToneVar } from "@/lib/status";
import { BucketTooltip } from "./BucketTooltip";
import { chartTicks, type ChartDatum } from "./chart-data";
import type { StatsBucket } from "./filters";
import { EVENTS_COLOUR, STACK, type Series } from "./series";

const HEIGHT = 220;
const PARTIAL_OPACITY = 0.45;
const SEGMENT_GAP = 2;

function segment({ key, tone }: Series) {
  return function Segment({ x, y, width, height, payload }: BarShapeProps) {
    if (!(height > 0)) return <g />;
    const { partial } = payload as ChartDatum;
    // The gap is taken from below, between a segment and the one it sits on.
    const gap = key !== STACK[0]!.key && height > SEGMENT_GAP + 1 ? SEGMENT_GAP : 0;
    return (
      <rect
        data-series={key}
        data-partial={partial || undefined}
        x={x}
        y={y}
        width={width}
        height={height - gap}
        fill={statusToneVar(tone)}
        fillOpacity={partial ? PARTIAL_OPACITY : 1}
      />
    );
  };
}

const SHAPES = STACK.map((series) => ({ key: series.key, shape: segment(series) }));

interface TickProps {
  x?: number | string;
  y?: number | string;
  payload?: { value: string };
}

interface DeliveriesChartProps {
  data: ChartDatum[];
  bucket: StatsBucket;
  /** Accessible name of the chart. */
  label: string;
  /** A fixed size renders without the responsive container (tests). */
  width?: number;
  height?: number;
}

export function DeliveriesChart({ data, bucket, label, width, height }: DeliveriesChartProps) {
  const ticks = chartTicks(data, bucket);
  const labels = new Map(ticks.map((t) => [t.start, t.label]));

  function renderTick({ x, y, payload }: TickProps) {
    const start = payload?.value ?? "";
    // Hourly end labels are wider than their bar, so they grow inwards.
    const anchor =
      bucket === "hour" && start === data[0]?.start
        ? "start"
        : bucket === "hour" && start === data.at(-1)?.start
          ? "end"
          : "middle";
    return (
      <text
        x={x}
        y={y}
        dy="0.8em"
        textAnchor={anchor}
        className="fill-fg-faint font-mono text-label"
      >
        {labels.get(start)}
      </text>
    );
  }

  const chart = (
    <ComposedChart
      data={data}
      width={width}
      height={height}
      aria-label={label}
      margin={{ top: 4, right: 8, bottom: 0, left: 0 }}
    >
      <CartesianGrid vertical={false} stroke="var(--wo-border-subtle)" />
      <XAxis
        dataKey="start"
        ticks={ticks.map((t) => t.start)}
        interval={0}
        tickLine={false}
        axisLine={{ stroke: "var(--wo-border-strong)" }}
        tick={renderTick}
      />
      <YAxis
        allowDecimals={false}
        width={40}
        tickLine={false}
        axisLine={false}
        tickFormatter={(n: number) => formatCount(n)}
        tick={{ fill: "var(--wo-text-faint)", fontSize: 11 }}
      />
      <Tooltip
        isAnimationActive={false}
        cursor={{ fill: "var(--wo-surface-hover)" }}
        content={({ active, payload }) => (
          <BucketTooltip
            datum={active ? (payload?.[0]?.payload as ChartDatum | undefined) : undefined}
            bucket={bucket}
          />
        )}
      />
      {SHAPES.map((series) => (
        <Bar
          key={series.key}
          dataKey={series.key}
          stackId="deliveries"
          shape={series.shape}
          isAnimationActive={false}
        />
      ))}
      <Line
        dataKey="events"
        stroke={EVENTS_COLOUR}
        strokeWidth={1.5}
        // A line through one or two buckets is invisible without its points.
        dot={data.length < 3}
        isAnimationActive={false}
      />
    </ComposedChart>
  );

  if (width && height) return chart;
  return (
    <ResponsiveContainer
      width="100%"
      height={HEIGHT}
      initialDimension={{ width: 1, height: HEIGHT }}
    >
      {chart}
    </ResponsiveContainer>
  );
}
