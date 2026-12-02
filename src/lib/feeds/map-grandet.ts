import type { OfficialModel, RelayQuote, RelayStation } from "@/lib/types";

import { cnyPerMillion, collectedProvenance, familyFromText, hostOf, num, quoted, shortId, usdPerMillion } from "./common";

export interface GrandetCashRow {
  vendor?: string;
  providerCategory?: string;
  sourceId?: string;
  sourceUrl?: string;
  observedAt?: string;
  vendorModel?: string;
  modelGroupId?: string;
  currency?: string;
  unit?: string;
  input?: string | number | null;
  output?: string | number | null;
  cacheRead?: string | number | null;
  cacheWrite?: string | number | null;
  notes?: string | null;
  conditionNotes?: string[];
  freshness?: string;
  comparisonEligible?: boolean;
  entryId?: string;
}

export interface GrandetCreditRow {
  rank?: number;
  sourceId?: string;
  operator?: string;
  plan?: string;
  unit?: string;
  input?: string | number | null;
  output?: string | number | null;
  cacheRead?: string | number | null;
  cacheWrite?: string | number | null;
  observedAt?: string;
  freshness?: string;
  sourceUrl?: string;
  modelName?: string;
  rowId?: string;
  exposure?: string;
  riskSignals?: string[];
  reviewReasons?: string[];
}

export interface GrandetBoard {
  unit?: string;
  basis?: string;
  rows?: GrandetCreditRow[];
  listings?: { reference?: GrandetCreditRow[] };
}

export interface GrandetBoardResponse {
  evaluatedAt?: string;
  scope?: { model?: string; name?: string };
  official?: GrandetCashRow[];
  officialLastKnown?: { rows?: GrandetCashRow[]; inOfficialComparison?: boolean };
  listings?: { inference?: GrandetCashRow[] };
  boards?: GrandetBoard[];
}

export function mapGrandetBoard(
  board: GrandetBoardResponse,
  collectedAt: string,
): { models: OfficialModel[]; stations: RelayStation[]; quotes: RelayQuote[] } {
  const modelName = board.scope?.name || board.scope?.model || "unknown-model";
  const modelKey = board.scope?.model || modelName;
  const family = familyFromText(`${modelKey} ${modelName}`);
  const models: OfficialModel[] = [];
  const stations = new Map<string, RelayStation>();
  const quotes: RelayQuote[] = [];

  for (const row of board.official ?? []) {
    const mapped = mapCash(row, modelName, family, collectedAt, "official_cash", false);
    if (mapped) models.push(mapped);
  }
  if ((board.official ?? []).length === 0) {
    for (const row of board.officialLastKnown?.rows ?? []) {
      const mapped = mapCash(row, modelName, family, collectedAt, "official_cash", true);
      if (mapped) models.push(mapped);
    }
  }
  for (const row of board.listings?.inference ?? []) {
    const mapped = mapCash(row, modelName, family, collectedAt, "inference_cash", false);
    if (mapped) models.push(mapped);
  }

  for (const panel of board.boards ?? []) {
    const unit = panel.unit;
    if (unit !== "USD_CREDIT" && unit !== "CNY_CREDIT") continue;
    const quoteUnit = unit === "USD_CREDIT" ? "usd_credit" : "cny_credit";
    const kind = unit === "USD_CREDIT" ? "usd_credit" : "cny_credit";
    const seen = new Set<string>();
    const rows = [...(panel.rows ?? []), ...(panel.listings?.reference ?? [])];
    for (const row of rows) {
      const source = row.sourceId || row.operator;
      if (!source) continue;
      const dedupe = `${source}|${row.plan ?? ""}|${row.input ?? ""}|${row.output ?? ""}`;
      if (seen.has(dedupe)) continue;
      seen.add(dedupe);
      const input = num(row.input);
      const output = num(row.output);
      if (input == null && output == null) continue;
      if ((input != null && input < 0) || (output != null && output < 0)) continue;
      const stationId = shortId("gd", unit, source);
      const sourceUrl = row.sourceUrl && hostOf(row.sourceUrl) ? row.sourceUrl : null;
      if (!stations.has(stationId)) {
        stations.set(stationId, {
          id: stationId,
          name: row.operator || source,
          software: "Grandet 额度板",
          url: sourceUrl,
          minTopupCny: null,
          refundPolicy: null,
          balanceExpiry: null,
          sample: false,
          provenance: collectedProvenance({
            sourceSite: "grandet.ai",
            sourceUrl: "https://grandet.ai/public-data/price-finder.json",
            observedAt: row.observedAt,
            collectedAt,
            note: `${unit} 是站内额度，不是现金。`,
          }),
        });
      }
      const reference = row.exposure === "REFERENCE" || (row.reviewReasons?.length ?? 0) > 0 || (row.riskSignals?.length ?? 0) > 0;
      const observedAt = row.observedAt ?? board.evaluatedAt ?? collectedAt;
      quotes.push({
        id: shortId("gdq", row.rowId || "", modelKey, row.modelName || "", unit, source, row.plan ?? "", String(row.rank ?? ""), String(row.input ?? ""), String(row.output ?? "")),
        relayId: stationId,
        stationName: row.operator || source,
        groupName: row.plan?.trim() || "默认分组",
        modelFamily: family,
        modelName: row.modelName || modelName,
        topupRatio: null,
        modelRatio: null,
        blendedRatio: null,
        ratioBasis: unit === "CNY_CREDIT" ? "official_cny" : "official_usd",
        cacheReadRatio: null,
        cacheWriteRatio: null,
        cacheDisclosed: num(row.cacheRead) != null || num(row.cacheWrite) != null,
        upstream: "undisclosed",
        availability7d: null,
        sampleSize7d: null,
        updatedAt: observedAt,
        checkedAt: board.evaluatedAt ?? collectedAt,
        freshness: "unknown",
        disclosureScore: 0,
        missingFields: [],
        tier: "unmonitored",
        quoteKind: kind,
        inputQuote: quoted(input, quoteUnit),
        outputQuote: quoted(output, quoteUnit),
        cacheReadQuote: quoted(num(row.cacheRead), quoteUnit),
        cacheWriteQuote: quoted(num(row.cacheWrite), quoteUnit),
        sample: false,
        provenance: collectedProvenance({
          sourceSite: "grandet.ai",
          sourceUrl: sourceUrl ?? "https://grandet.ai/api/v1/board",
          observedAt,
          collectedAt,
          confidence: reference || row.freshness === "STALE" ? "low" : "medium",
          note: reference
            ? `${unit} 额度，Grandet 标为需复核。不能和官方 USD 现金价比谁更便宜。`
            : `${unit} 额度，不是现金。不能和官方 USD 现金价比谁更便宜。`,
        }),
      });
    }
  }

  return { models, stations: [...stations.values()], quotes };
}

function mapCash(
  row: GrandetCashRow,
  fallbackName: string,
  family: ReturnType<typeof familyFromText>,
  collectedAt: string,
  layer: "official_cash" | "inference_cash",
  lastKnown: boolean,
): OfficialModel | null {
  const currency = row.currency;
  const unit = row.unit ?? "";
  if (currency !== "USD" && currency !== "CNY") return null;
  if (!unit.includes("MILLION") && unit !== "PER_MILLION_TOKENS") return null;
  const input = num(row.input);
  const output = num(row.output);
  const cacheRead = num(row.cacheRead);
  const cacheWrite = num(row.cacheWrite);
  if ([input, output, cacheRead, cacheWrite].some((value) => value != null && value < 0)) return null;
  if (input == null && output == null) return null;
  const rate = currency === "CNY" ? cnyPerMillion : usdPerMillion;
  const name = row.vendorModel || fallbackName;
  const host = row.sourceId || row.vendor || null;
  const observedAt = row.observedAt ?? collectedAt;
  const staleNote = lastKnown || row.freshness === "STALE" || row.comparisonEligible === false;
  return {
    id: shortId("gdmod", layer, row.modelGroupId || name, host || "", row.entryId || observedAt),
    vendor: row.vendor || host || "unknown",
    family,
    model: name,
    inputPerMTok: rate(input),
    outputPerMTok: rate(output),
    cacheReadPerMTok: rate(cacheRead),
    cacheWritePerMTok: rate(cacheWrite),
    cacheDisclosed: cacheRead != null || cacheWrite != null,
    updatedAt: observedAt,
    freshness: "unknown",
    sourceUrl: row.sourceUrl || "https://grandet.ai/api/v1/board",
    notes: [
      layer === "official_cash" ? "Grandet 收录的厂商现金价。" : "Grandet 收录的推理云现金价，不是中转额度。",
      lastKnown ? "这是上次已知价格，Grandet 不把它放进当前官方比较。" : "",
      row.comparisonEligible === false ? "来源标记为不参与站内比较。" : "",
      row.notes ?? "",
      ...(row.conditionNotes ?? []),
    ]
      .filter(Boolean)
      .join(" "),
    priceLayer: layer,
    host,
    sample: false,
    provenance: collectedProvenance({
      sourceSite: "grandet.ai",
      sourceUrl: row.sourceUrl,
      observedAt,
      collectedAt,
      confidence: staleNote ? "low" : "medium",
          note: "现金报价。额度板写在中转模块，不进这张官方 API 表。",
    }),
  };
}
