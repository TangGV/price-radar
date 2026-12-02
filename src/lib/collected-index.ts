import { guides } from "@/content/guides";

import { readCollectedDocument } from "./collected-source";

export function findCollectedChannelGroup(id: string): { id: string; name: string; subtitle: string } | null {
  const doc = readQuiet();
  const group = doc?.channels.groups.find((item) => item.id === id);
  return group ? { id: group.id, name: group.name, subtitle: group.subtitle } : null;
}

export function findCollectedRelay(id: string): { id: string; name: string; software: string } | null {
  const doc = readQuiet();
  const station = doc?.relays.stations.find((item) => item.id === id);
  return station ? { id: station.id, name: station.name, software: station.software } : null;
}

const MAIN_PATHS = [
  { path: "/", priority: 1 },
  { path: "/channels", priority: 0.9 },
  { path: "/official-prices", priority: 0.8 },
  { path: "/official-api", priority: 0.9 },
  { path: "/api-transit", priority: 0.9 },
  { path: "/compare", priority: 0.7 },
  { path: "/calculator", priority: 0.6 },
  { path: "/pk", priority: 0.5 },
  { path: "/guides", priority: 0.7 },
  { path: "/benchmarks", priority: 0.4 },
];

export function sitemapEntries(): Array<{ path: string; priority: number; lastModified?: string }> {
  const guidesPaths = guides.map((guide) => ({ path: `/guides/${guide.slug}`, priority: 0.6 }));
  const doc = readQuiet();
  if (!doc) return [...MAIN_PATHS, ...guidesPaths];
  return [
    ...MAIN_PATHS,
    ...doc.channels.groups.map((group) => ({ path: `/channels/${group.id}`, priority: 0.6, lastModified: doc.generatedAt })),
    ...doc.relays.stations.map((station) => ({ path: `/api-transit/${station.id}`, priority: 0.4, lastModified: doc.generatedAt })),
    ...guidesPaths,
  ];
}

function readQuiet() {
  try {
    return readCollectedDocument();
  } catch {
    return null;
  }
}
