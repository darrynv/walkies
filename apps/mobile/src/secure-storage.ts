import * as SecureStore from "expo-secure-store";

const chunkSize = 1_800;
const metadataSuffix = ".chunks";

interface ChunkMetadata {
  generation: string;
  count: number;
}

function chunkKey(key: string, generation: string, index: number): string {
  return `${key}.${generation}.${index}`;
}

function parseMetadata(value: string | null): ChunkMetadata | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as Partial<ChunkMetadata>;
    return typeof parsed.generation === "string" &&
      Number.isSafeInteger(parsed.count) &&
      (parsed.count ?? 0) > 0
      ? { generation: parsed.generation, count: parsed.count as number }
      : null;
  } catch {
    return null;
  }
}

async function removeChunks(key: string, metadata: ChunkMetadata | null): Promise<void> {
  if (!metadata) return;
  await Promise.all(
    Array.from({ length: metadata.count }, (_, index) =>
      SecureStore.deleteItemAsync(chunkKey(key, metadata.generation, index)),
    ),
  );
}

export const secureSessionStorage = {
  async getItem(key: string): Promise<string | null> {
    const metadata = parseMetadata(await SecureStore.getItemAsync(`${key}${metadataSuffix}`));
    if (!metadata) {
      return SecureStore.getItemAsync(key);
    }

    const chunks = await Promise.all(
      Array.from({ length: metadata.count }, (_, index) =>
        SecureStore.getItemAsync(chunkKey(key, metadata.generation, index)),
      ),
    );
    return chunks.every((chunk): chunk is string => chunk !== null) ? chunks.join("") : null;
  },

  async setItem(key: string, value: string): Promise<void> {
    const previousMetadata = parseMetadata(
      await SecureStore.getItemAsync(`${key}${metadataSuffix}`),
    );
    const chunks = value.match(new RegExp(`.{1,${chunkSize}}`, "gs")) ?? [];
    const metadata = {
      generation: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
      count: chunks.length,
    };

    await Promise.all(
      chunks.map((chunk, index) =>
        SecureStore.setItemAsync(chunkKey(key, metadata.generation, index), chunk, {
          keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
        }),
      ),
    );
    await SecureStore.setItemAsync(`${key}${metadataSuffix}`, JSON.stringify(metadata), {
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    });
    await SecureStore.deleteItemAsync(key);
    await removeChunks(key, previousMetadata);
  },

  async removeItem(key: string): Promise<void> {
    const metadata = parseMetadata(
      await SecureStore.getItemAsync(`${key}${metadataSuffix}`),
    );
    await Promise.all([
      SecureStore.deleteItemAsync(key),
      SecureStore.deleteItemAsync(`${key}${metadataSuffix}`),
      removeChunks(key, metadata),
    ]);
  },
};