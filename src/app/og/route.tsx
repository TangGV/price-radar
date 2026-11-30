import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export async function GET() {
  const [han, latin] = await Promise.all([
    readFile(join(process.cwd(), "src/fonts/og-han.ttf")),
    readFile(join(process.cwd(), "src/fonts/og-latin.ttf")),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: "#f4efe4",
          color: "#241c14",
          padding: "72px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%" }}>
          <div style={{ display: "flex", alignItems: "center" }}>
            <div
              style={{
                width: 84,
                height: 84,
                borderRadius: 24,
                background: "#1f6b56",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <div
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: 999,
                  border: "4px solid #f6f1e6",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <div style={{ width: 14, height: 14, borderRadius: 999, background: "#f6f1e6" }} />
              </div>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 92, fontWeight: 700, fontFamily: "Og", lineHeight: 1.05 }}>比价雷达</div>
            <div style={{ marginTop: 12, fontSize: 36, color: "#1f6b56", fontFamily: "Og" }}>PriceRadar</div>
            <div style={{ marginTop: 28, fontSize: 40, fontFamily: "Og" }}>价格对照，不是商店</div>
          </div>
          <div style={{ display: "flex", fontSize: 28, color: "#5c5146", fontFamily: "Og" }}>
            官方订阅 · 卡网 · 官方 API · 中转
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "Og", data: han, weight: 700, style: "normal" },
        { name: "Og", data: latin, weight: 700, style: "normal" },
      ],
    },
  );
}
