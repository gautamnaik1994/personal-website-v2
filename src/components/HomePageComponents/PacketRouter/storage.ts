import type { PacketRouterPreferences } from './types';

export const PACKET_ROUTER_STORAGE_KEY = `gautamnaik_packet_router_v1`;
export const PREVIEW_SEED = `packet-router-preview-v1`;
const DAILY_SEED_PATTERN = /^daily-(\d{4}-\d{2}-\d{2})$/;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function createDefaultPreferences(
  seed: string = PREVIEW_SEED
): PacketRouterPreferences {
  return {
    version: 1,
    seed,
  };
}

export function isPacketRouterPreferences(
  value: unknown
): value is PacketRouterPreferences {
  if (!isRecord(value)) {
    return false;
  }

  const keys = Object.keys(value);
  return (
    keys.length === 2 &&
    keys.includes(`version`) &&
    keys.includes(`seed`) &&
    value.version === 1 &&
    isValidSeed(value.seed)
  );
}

export function loadPreferences(
  storage: StorageLike | null,
  fallbackSeed: string = PREVIEW_SEED
): PacketRouterPreferences {
  const fallback = createDefaultPreferences(fallbackSeed);

  if (storage === null) {
    return fallback;
  }

  try {
    const rawValue = storage.getItem(PACKET_ROUTER_STORAGE_KEY);

    if (rawValue === null) {
      return fallback;
    }

    const parsed: unknown = JSON.parse(rawValue);

    if (!isPacketRouterPreferences(parsed)) {
      console.warn(
        `Packet Router ignored invalid saved preferences and restored a fresh seed.`
      );
      return fallback;
    }

    return parsed;
  } catch (error: unknown) {
    console.warn(
      `Packet Router could not read its saved seed; using a temporary seed.`,
      error
    );
    return fallback;
  }
}

export function savePreferences(
  storage: StorageLike | null,
  preferences: PacketRouterPreferences
): boolean {
  if (!isPacketRouterPreferences(preferences)) {
    throw new Error(`Packet Router refused to persist invalid preferences.`);
  }

  if (storage === null) {
    return false;
  }

  try {
    storage.setItem(PACKET_ROUTER_STORAGE_KEY, JSON.stringify(preferences));
    return true;
  } catch (error: unknown) {
    console.warn(
      `Packet Router could not save its seed; this session will continue in memory.`,
      error
    );
    return false;
  }
}

export function getDailySeed(date: Date): string {
  const year = date.getFullYear().toString().padStart(4, `0`);
  const month = (date.getMonth() + 1).toString().padStart(2, `0`);
  const day = date.getDate().toString().padStart(2, `0`);
  return `daily-${year}-${month}-${day}`;
}

export function refreshExpiredDailySeed(
  preferences: PacketRouterPreferences,
  dailySeed: string
): PacketRouterPreferences {
  if (
    DAILY_SEED_PATTERN.test(preferences.seed) &&
    preferences.seed !== dailySeed
  ) {
    return {
      ...preferences,
      seed: dailySeed,
    };
  }

  return preferences;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === `object` && value !== null && !Array.isArray(value);
}

function isValidSeed(value: unknown): value is string {
  return (
    typeof value === `string` &&
    value.length > 0 &&
    value.length <= 120 &&
    !/[\u0000-\u001f\u007f]/.test(value)
  );
}
