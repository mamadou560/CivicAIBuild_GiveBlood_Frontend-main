import { ImageResponse } from "next/og";

export function renderBrandIcon({
  size,
  maskable = false,
}: {
  size: number;
  maskable?: boolean;
}) {
  const fontSize = Math.round(size * (maskable ? 0.42 : 0.52));

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#F01E2C",
          color: "#ffffff",
          fontFamily: "system-ui, sans-serif",
          fontWeight: 800,
          fontSize,
          letterSpacing: "-0.04em",
        }}
      >
        GB
      </div>
    ),
    { width: size, height: size },
  );
}
