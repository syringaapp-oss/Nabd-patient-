import React from "react";
import { View } from "react-native";
import Svg, { Polyline, Circle, Line, Text as SvgText } from "react-native-svg";
import { COLORS } from "@/src/theme";

// Tiny sparkline / line chart for vitals trend
export function Sparkline({
  data,
  width = 220,
  height = 70,
  color = COLORS.secondary,
  fill = "rgba(46,91,255,0.15)",
  showDots = true,
  showMinMax = true,
}: {
  data: number[];
  width?: number;
  height?: number;
  color?: string;
  fill?: string;
  showDots?: boolean;
  showMinMax?: boolean;
}) {
  if (!data || data.length < 2) {
    return (
      <View style={{ width, height, alignItems: "center", justifyContent: "center" }} />
    );
  }
  const pad = 8;
  const w = width - pad * 2;
  const h = height - pad * 2;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const stepX = w / (data.length - 1);
  const points = data.map((v, i) => ({
    x: pad + i * stepX,
    y: pad + h - ((v - min) / range) * h,
  }));
  const polyline = points.map((p) => `${p.x},${p.y}`).join(" ");
  return (
    <Svg width={width} height={height}>
      {/* Baseline */}
      <Line x1={pad} y1={height - pad} x2={width - pad} y2={height - pad} stroke="rgba(0,0,0,0.05)" strokeWidth={1} />
      {/* Fill area */}
      <Polyline
        points={`${pad},${height - pad} ${polyline} ${width - pad},${height - pad}`}
        fill={fill}
        stroke="none"
      />
      {/* Line */}
      <Polyline points={polyline} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      {/* Dots */}
      {showDots ? points.map((p, i) => (
        <Circle key={i} cx={p.x} cy={p.y} r={3} fill={color} />
      )) : null}
      {/* Min/Max labels */}
      {showMinMax ? (
        <>
          <SvgText x={pad} y={12} fill={color} fontSize={9} fontWeight="700">↑{max}</SvgText>
          <SvgText x={pad} y={height - 1} fill="rgba(0,0,0,0.4)" fontSize={9} fontWeight="700">↓{min}</SvgText>
        </>
      ) : null}
    </Svg>
  );
}
