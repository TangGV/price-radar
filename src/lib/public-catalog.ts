import channels from "../../data/fixtures/channels.json";
import officialPrices from "../../data/fixtures/official-prices.json";
import relays from "../../data/fixtures/relays.json";
import { guides } from "@/content/guides";

export interface PublicChannelGroup {
  id: string;
  name: string;
  subtitle: string;
}

export interface PublicOfficialPlan {
  id: string;
  name: string;
  vendor: string;
}

export interface PublicRelay {
  id: string;
  name: string;
  software: string;
}

const channelGroups = channels.groups as PublicChannelGroup[];
const officialPlans = officialPrices.plans as PublicOfficialPlan[];
const relayStations = relays.stations as PublicRelay[];

export function findChannelGroup(id: string) {
  return channelGroups.find((group) => group.id === id) ?? null;
}

export function findOfficialPlan(id: string) {
  return officialPlans.find((plan) => plan.id === id) ?? null;
}

export function findRelay(id: string) {
  return relayStations.find((station) => station.id === id) ?? null;
}

export function indexablePaths(): Array<{ path: string; priority: number }> {
  const staticPaths = [
    { path: "/", priority: 1 },
    { path: "/channels", priority: 0.9 },
    { path: "/official-prices", priority: 0.9 },
    { path: "/official-api", priority: 0.9 },
    { path: "/api-transit", priority: 0.9 },
    { path: "/compare", priority: 0.7 },
    { path: "/calculator", priority: 0.6 },
    { path: "/pk", priority: 0.5 },
    { path: "/guides", priority: 0.8 },
    { path: "/signals", priority: 0.4 },
    { path: "/benchmarks", priority: 0.4 },
  ];
  return [
    ...staticPaths,
    ...channelGroups.map((group) => ({ path: `/channels/${group.id}`, priority: 0.6 })),
    ...officialPlans.map((plan) => ({ path: `/official-prices/${plan.id}`, priority: 0.6 })),
    ...relayStations.map((station) => ({ path: `/api-transit/${station.id}`, priority: 0.5 })),
    ...guides.map((guide) => ({ path: `/guides/${guide.slug}`, priority: 0.7 })),
  ];
}
