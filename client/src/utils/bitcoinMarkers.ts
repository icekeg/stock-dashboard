import { BitcoinMarkerKind, BitcoinPriceMarker } from '@shared/bitcoin';

export const MARKERS_STORAGE_KEY = 'bitcoin-ahr999-markers-v1';

export function parseStoredBitcoinMarkers(raw: string | null): BitcoinPriceMarker[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((marker): marker is { date: string; kind: BitcoinMarkerKind; price: number } => (
        Boolean(marker) && typeof marker === 'object' &&
        typeof (marker as any).date === 'string' &&
        ((marker as any).kind === 'high' || (marker as any).kind === 'low' || (marker as any).kind === 'custom') &&
        Number.isFinite((marker as any).price) && (marker as any).price > 0
      ))
      .map((marker) => ({
        id: `${marker.date}-${marker.kind}`,
        date: marker.date,
        kind: marker.kind,
        price: marker.price,
        ahr999: null,
      }));
  } catch {
    return [];
  }
}

export function serializeBitcoinMarkers(markers: BitcoinPriceMarker[]): string {
  return JSON.stringify(markers.map(({ date, kind, price }) => ({ date, kind, price })));
}

export function removeBitcoinMarker(markers: BitcoinPriceMarker[], id: string): BitcoinPriceMarker[] {
  return markers.filter((marker) => marker.id !== id);
}

export function removeBitcoinMarkersByDate(markers: BitcoinPriceMarker[], date: string): BitcoinPriceMarker[] {
  return markers.filter((marker) => marker.date !== date);
}

export function getBitcoinMarkersByDate(markers: BitcoinPriceMarker[], date: string): BitcoinPriceMarker[] {
  return markers.filter((marker) => marker.date === date);
}
