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

function readQuiet() {
  try {
    return readCollectedDocument();
  } catch {
    return null;
  }
}
