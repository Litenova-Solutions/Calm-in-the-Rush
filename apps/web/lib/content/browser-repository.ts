import { deleteDB, openDB, type DBSchema, type IDBPDatabase } from 'idb';

import {
  createExperienceId,
  experienceConfigSchema,
  galleryUploadKey,
  imageFileAccept,
  isGalleryScreen,
  personalizedTiles,
  seedExperience,
  visitorClearedSlotSchema,
  visitorCalmSchema,
  visitorOneLinerSchema,
  visitorPersonalizationSchema,
  visitorResponseSchema,
  visitorUploadSchema,
  type ExperienceConfig,
  type ExperienceMedia,
  type ExperienceTile,
  type GalleryScreen,
  type VisitorCalm,
  type VisitorClearedSlot,
  type VisitorPersonalization,
  type VisitorResponse,
  type VisitorUpload,
} from './experience';
import { repositoryStrings, resolveExperienceLocale, type ExperienceLocale } from './strings';

const DB_NAME = 'calm-in-the-rush-local-v4';
const DB_NAME_NL = 'calm-in-the-rush-local-v4-nl';
const LEGACY_DB_NAME = 'calm-in-the-rush-local-v3';
/**
 * Version 2 adds the `responses` store, the history of reflection-screen answers; version 3
 * adds `clearedSlots`, the bundled gallery photos the visitor took out while personalizing.
 */
const DB_VERSION = 3;

interface CalmDb extends DBSchema {
  experience: { key: string; value: ExperienceConfig };
  visitorUploads: { key: string; value: VisitorUpload };
  /**
   * Holds the visitor's own answers: 'current' is the one-liner, 'calm' the calm slider answer,
   * and 'personalized' whether they chose to add their own photos.
   */
  oneLiner: { key: string; value: { value: string } | VisitorCalm | VisitorPersonalization };
  media: { key: string; value: Blob };
  /** Past reflection-screen answers, keyed by response id. A new visit adds an entry. */
  responses: { key: string; value: VisitorResponse };
  /** Gallery slots whose bundled photo the visitor cleared, keyed by `galleryUploadKey`. */
  clearedSlots: { key: string; value: VisitorClearedSlot };
}

export interface StorageReport {
  usedBytes: number;
  quotaBytes: number | null;
}

function cloneExperience(config: ExperienceConfig): ExperienceConfig {
  return JSON.parse(JSON.stringify(config)) as ExperienceConfig;
}

function dbAvailable(): boolean {
  return typeof window !== 'undefined' && typeof indexedDB !== 'undefined';
}

async function openCalmDb(
  database: string,
  storageMessage = 'Browser storage is not available in this environment.',
): Promise<IDBPDatabase<CalmDb>> {
  if (!dbAvailable()) throw new Error(storageMessage);
  return openDB<CalmDb>(database, DB_VERSION, {
    upgrade(database) {
      if (!database.objectStoreNames.contains('experience'))
        database.createObjectStore('experience');
      if (!database.objectStoreNames.contains('visitorUploads'))
        database.createObjectStore('visitorUploads');
      if (!database.objectStoreNames.contains('oneLiner')) database.createObjectStore('oneLiner');
      if (!database.objectStoreNames.contains('media')) database.createObjectStore('media');
      if (!database.objectStoreNames.contains('responses')) database.createObjectStore('responses');
      if (!database.objectStoreNames.contains('clearedSlots'))
        database.createObjectStore('clearedSlots');
    },
  });
}

function localMedia(
  file: File,
  invalidMessage: string,
): Extract<ExperienceMedia, { kind: 'local' }> {
  if (!imageFileAccept.split(',').includes(file.type)) {
    throw new Error(invalidMessage);
  }
  return {
    kind: 'local',
    blobId: createExperienceId('media'),
    fileName: file.name || 'photo',
    mimeType: file.type as Extract<ExperienceMedia, { kind: 'local' }>['mimeType'],
    size: file.size,
  };
}

/** The slots of every personalized gallery: each can hold a photo of the visitor's own. */
function validUploadSlots(config: ExperienceConfig): Set<string> {
  return new Set(
    config.screens.flatMap((screen) =>
      isGalleryScreen(screen)
        ? personalizedTiles(screen).map((tile) => galleryUploadKey(screen.id, tile.id))
        : [],
    ),
  );
}

/** Whether a personalized gallery shows this tile as one of its slots. */
function isSlot(screen: GalleryScreen, tileId: string): boolean {
  return personalizedTiles(screen).some((tile) => tile.id === tileId);
}

function localMediaIds(config: ExperienceConfig, uploads: readonly VisitorUpload[]): Set<string> {
  const ids = new Set<string>();
  for (const screen of config.screens) {
    if (!isGalleryScreen(screen)) continue;
    for (const tile of screen.tiles) {
      if (tile.type === 'prefilled' && tile.media.kind === 'local') ids.add(tile.media.blobId);
    }
  }
  for (const upload of uploads) ids.add(upload.media.blobId);
  return ids;
}

/**
 * Asks the browser to keep this site's storage when the device runs low on space. Chrome and
 * Edge decide without a prompt, Firefox asks the visitor once, and Safari also stops clearing
 * it after a week without a visit. A refusal leaves storage best effort, as before.
 */
async function requestPersistentStorage(): Promise<void> {
  try {
    if (!navigator.storage?.persist || (await navigator.storage.persisted?.())) return;
    await navigator.storage.persist();
  } catch {
    // Persistence improves how long the history lasts; the app works without it.
  }
}

export class BrowserExperienceRepository {
  readonly locale: ExperienceLocale;
  private readonly dbName: string;
  private objectUrls = new Map<string, string>();

  constructor(options: { locale?: ExperienceLocale } = {}) {
    this.locale = resolveExperienceLocale(options.locale);
    this.dbName = this.locale === 'nl' ? DB_NAME_NL : DB_NAME;
  }

  private get copy() {
    return repositoryStrings[this.locale];
  }

  async readExperience(fallback: ExperienceConfig = seedExperience): Promise<ExperienceConfig> {
    if (!dbAvailable()) return cloneExperience(fallback);
    const db = await openCalmDb(this.dbName, this.copy.storageUnavailable);
    try {
      const local = await db.get('experience', 'current');
      return local ? experienceConfigSchema.parse(local) : cloneExperience(fallback);
    } finally {
      db.close();
    }
  }

  async readVisitorUploads(): Promise<VisitorUpload[]> {
    if (!dbAvailable()) return [];
    const db = await openCalmDb(this.dbName, this.copy.storageUnavailable);
    try {
      return (await db.getAll('visitorUploads')).map((upload) => visitorUploadSchema.parse(upload));
    } finally {
      db.close();
    }
  }

  async readOneLiner(): Promise<string> {
    if (!dbAvailable()) return '';
    const db = await openCalmDb(this.dbName, this.copy.storageUnavailable);
    try {
      const oneLiner = await db.get('oneLiner', 'current');
      return oneLiner ? visitorOneLinerSchema.parse(oneLiner).value : '';
    } finally {
      db.close();
    }
  }

  async saveExperience(input: ExperienceConfig): Promise<ExperienceConfig> {
    if (!dbAvailable()) throw new Error(this.copy.storageUnavailableShort);
    const config = experienceConfigSchema.parse(input);
    const db = await openCalmDb(this.dbName, this.copy.storageUnavailable);
    try {
      const slots = validUploadSlots(config);
      const uploads: VisitorUpload[] = [];
      for (const candidate of await db.getAll('visitorUploads')) {
        const upload = visitorUploadSchema.parse(candidate);
        const key = galleryUploadKey(upload.screenId, upload.tileId);
        if (!slots.has(key)) {
          await db.delete('visitorUploads', key);
          this.revokeObjectUrl(upload.media.blobId);
          continue;
        }
        uploads.push(upload);
      }
      for (const key of await db.getAllKeys('clearedSlots')) {
        if (!slots.has(key)) await db.delete('clearedSlots', key);
      }
      await db.put('experience', config, 'current');
      const retained = localMediaIds(config, uploads);
      for (const mediaId of await db.getAllKeys('media')) {
        if (typeof mediaId === 'string' && !retained.has(mediaId)) {
          await db.delete('media', mediaId);
          this.revokeObjectUrl(mediaId);
        }
      }
      return config;
    } finally {
      db.close();
    }
  }

  async addPrefilledTile(
    screenId: string,
    input: Pick<Extract<ExperienceTile, { type: 'prefilled' }>, 'title' | 'alt' | 'sentence'>,
    file: File,
  ): Promise<ExperienceConfig> {
    const current = await this.readExperience();
    const screen = current.screens.find((candidate) => candidate.id === screenId);
    if (!screen || !isGalleryScreen(screen)) throw new Error(this.copy.galleryGone);
    const title = input.title.trim();
    const alt = input.alt.trim() || title;
    const sentence = input.sentence.trim();
    if (!title || title.length > 60) throw new Error(this.copy.titleLength);
    if (!alt || alt.length > 160) throw new Error(this.copy.altLength);
    if (sentence.length > 160) throw new Error(this.copy.sentenceLength);
    const media = localMedia(file, this.copy.invalidImage);
    const next = experienceConfigSchema.parse({
      ...current,
      screens: current.screens.map((candidate) =>
        candidate.id === screenId
          ? {
              ...candidate,
              tiles: [
                ...screen.tiles,
                { id: createExperienceId('tile'), type: 'prefilled', title, alt, sentence, media },
              ],
            }
          : candidate,
      ),
    });
    const db = await openCalmDb(this.dbName, this.copy.storageUnavailable);
    try {
      await db.put('media', file, media.blobId);
    } finally {
      db.close();
    }
    try {
      return await this.saveExperience(next);
    } catch (error) {
      const cleanup = await openCalmDb(this.dbName, this.copy.storageUnavailable);
      try {
        await cleanup.delete('media', media.blobId);
      } finally {
        cleanup.close();
      }
      throw error;
    }
  }

  async updatePrefilledTile(
    screenId: string,
    tileId: string,
    input: Pick<Extract<ExperienceTile, { type: 'prefilled' }>, 'title' | 'alt' | 'sentence'>,
    file: File | null,
  ): Promise<ExperienceConfig> {
    const current = await this.readExperience();
    const screen = current.screens.find((candidate) => candidate.id === screenId);
    if (!screen || !isGalleryScreen(screen)) {
      throw new Error(this.copy.tileGone);
    }
    const tile = screen.tiles.find((candidate) => candidate.id === tileId);
    if (!tile || tile.type !== 'prefilled') {
      throw new Error(this.copy.tileGone);
    }
    const title = input.title.trim();
    const alt = input.alt.trim() || title;
    const sentence = input.sentence.trim();
    if (!title || title.length > 60) throw new Error(this.copy.titleLength);
    if (!alt || alt.length > 160) throw new Error(this.copy.altLength);
    if (sentence.length > 160) throw new Error(this.copy.sentenceLength);
    const replacement = file ? localMedia(file, this.copy.invalidImage) : null;
    const next = experienceConfigSchema.parse({
      ...current,
      screens: current.screens.map((candidate) =>
        candidate.id === screenId && candidate.type === 'gallery'
          ? {
              ...candidate,
              tiles: candidate.tiles.map((candidateTile) =>
                candidateTile.id === tileId && candidateTile.type === 'prefilled'
                  ? {
                      ...candidateTile,
                      title,
                      alt,
                      sentence,
                      media: replacement ?? candidateTile.media,
                      attribution: replacement ? undefined : candidateTile.attribution,
                    }
                  : candidateTile,
              ),
            }
          : candidate,
      ),
    });
    if (!replacement || !file) return this.saveExperience(next);
    const db = await openCalmDb(this.dbName, this.copy.storageUnavailable);
    try {
      await db.put('media', file, replacement.blobId);
    } finally {
      db.close();
    }
    try {
      return await this.saveExperience(next);
    } catch (error) {
      const cleanup = await openCalmDb(this.dbName, this.copy.storageUnavailable);
      try {
        await cleanup.delete('media', replacement.blobId);
      } finally {
        cleanup.close();
      }
      throw error;
    }
  }

  async saveVisitorUpload(screenId: string, tileId: string, file: File): Promise<VisitorUpload> {
    if (!dbAvailable()) throw new Error(this.copy.storageUnavailableShort);
    const config = await this.readExperience();
    const screen = config.screens.find((candidate) => candidate.id === screenId);
    if (!screen || !isGalleryScreen(screen)) {
      throw new Error(this.copy.uploadGone);
    }
    if (!isSlot(screen, tileId)) {
      throw new Error(this.copy.uploadGone);
    }
    const media = localMedia(file, this.copy.invalidImage);
    const upload = visitorUploadSchema.parse({ schemaVersion: 1, screenId, tileId, media });
    const key = galleryUploadKey(screenId, tileId);
    const db = await openCalmDb(this.dbName, this.copy.storageUnavailable);
    try {
      const previous = await db.get('visitorUploads', key);
      await db.put('media', file, media.blobId);
      await db.put('visitorUploads', upload, key);
      if (previous) {
        const old = visitorUploadSchema.parse(previous);
        await db.delete('media', old.media.blobId);
        this.revokeObjectUrl(old.media.blobId);
      }
      return upload;
    } catch (error) {
      await db.delete('media', media.blobId).catch(() => undefined);
      throw error;
    } finally {
      db.close();
    }
  }

  async saveVisitorUploadBatch(
    screenId: string,
    sourceTileId: string,
    files: File[],
  ): Promise<VisitorUpload[]> {
    if (!dbAvailable()) throw new Error(this.copy.storageUnavailableShort);
    if (files.length === 0) return [];
    const config = await this.readExperience();
    const screen = config.screens.find((candidate) => candidate.id === screenId);
    if (!screen || !isGalleryScreen(screen)) {
      throw new Error(this.copy.uploadGone);
    }
    if (!isSlot(screen, sourceTileId)) {
      throw new Error(this.copy.uploadGone);
    }
    // Further photos fill the gallery's other empty slots in order: an upload tile with no photo,
    // or a bundled photo's slot the visitor cleared.
    const filledTileIds = new Set(
      (await this.readVisitorUploads())
        .filter((upload) => upload.screenId === screenId)
        .map((upload) => upload.tileId),
    );
    const clearedKeys = new Set(await this.readClearedSlots());
    const emptyUploadTiles = personalizedTiles(screen).filter(
      (tile) =>
        tile.id !== sourceTileId &&
        !filledTileIds.has(tile.id) &&
        (tile.type === 'upload' || clearedKeys.has(galleryUploadKey(screenId, tile.id))),
    );
    const pairs: Array<{ file: File; tileId: string }> = [];
    if (files.length > 0) {
      pairs.push({ file: files[0]!, tileId: sourceTileId });
    }
    for (let index = 1; index < files.length && index - 1 < emptyUploadTiles.length; index += 1) {
      pairs.push({ file: files[index]!, tileId: emptyUploadTiles[index - 1]!.id });
    }
    if (pairs.length === 0) return [];
    const failedMedia: string[] = [];
    const db = await openCalmDb(this.dbName, this.copy.storageUnavailable);
    try {
      const saved: VisitorUpload[] = [];
      for (const { file, tileId } of pairs) {
        const media = localMedia(file, this.copy.invalidImage);
        const key = galleryUploadKey(screenId, tileId);
        try {
          const previous = await db.get('visitorUploads', key);
          await db.put('media', file, media.blobId);
          const upload = visitorUploadSchema.parse({
            schemaVersion: 1,
            screenId,
            tileId,
            media,
          });
          await db.put('visitorUploads', upload, key);
          if (previous) {
            const old = visitorUploadSchema.parse(previous);
            await db.delete('media', old.media.blobId).catch(() => undefined);
            this.revokeObjectUrl(old.media.blobId);
          }
          saved.push(upload);
        } catch (innerError) {
          failedMedia.push(media.blobId);
          throw innerError;
        }
      }
      return saved;
    } catch (error) {
      for (const blobId of failedMedia) {
        await db.delete('media', blobId).catch(() => undefined);
      }
      throw error;
    } finally {
      db.close();
    }
  }

  /**
   * Empties one gallery slot: the visitor's photo in it is deleted, and a bundled photo there is
   * cleared, so the slot waits empty for a new photo instead of showing the bundled one again.
   */
  async clearSlot(screenId: string, tileId: string): Promise<void> {
    if (!dbAvailable()) return;
    const config = await this.readExperience();
    const screen = config.screens.find((candidate) => candidate.id === screenId);
    const tile =
      screen && isGalleryScreen(screen) ? screen.tiles.find((t) => t.id === tileId) : null;
    const key = galleryUploadKey(screenId, tileId);
    const db = await openCalmDb(this.dbName, this.copy.storageUnavailable);
    try {
      const previous = await db.get('visitorUploads', key);
      if (previous) {
        const old = visitorUploadSchema.parse(previous);
        await db.delete('media', old.media.blobId).catch(() => undefined);
        this.revokeObjectUrl(old.media.blobId);
      }
      await db.delete('visitorUploads', key);
      if (tile?.type === 'prefilled') {
        await db.put('clearedSlots', visitorClearedSlotSchema.parse({ screenId, tileId }), key);
      }
    } finally {
      db.close();
    }
  }

  /** Reads the slots whose bundled photo the visitor cleared, as `galleryUploadKey` keys. */
  async readClearedSlots(): Promise<string[]> {
    if (!dbAvailable()) return [];
    const db = await openCalmDb(this.dbName, this.copy.storageUnavailable);
    try {
      return (await db.getAll('clearedSlots')).flatMap((entry) => {
        const parsed = visitorClearedSlotSchema.safeParse(entry);
        return parsed.success ? [galleryUploadKey(parsed.data.screenId, parsed.data.tileId)] : [];
      });
    } finally {
      db.close();
    }
  }

  async saveOneLiner(value: string): Promise<string> {
    if (!dbAvailable()) throw new Error(this.copy.storageUnavailableShort);
    const trimmed = value.trim();
    const db = await openCalmDb(this.dbName, this.copy.storageUnavailable);
    try {
      if (!trimmed) {
        await db.delete('oneLiner', 'current');
        return '';
      }
      const oneLiner = visitorOneLinerSchema.parse({ value: trimmed });
      await db.put('oneLiner', oneLiner, 'current');
      return oneLiner.value;
    } finally {
      db.close();
    }
  }

  /** Reads whether the visitor chose to personalize the galleries with their own photos. */
  async readPersonalized(): Promise<boolean> {
    if (!dbAvailable()) return false;
    const db = await openCalmDb(this.dbName, this.copy.storageUnavailable);
    try {
      const saved = visitorPersonalizationSchema.safeParse(
        await db.get('oneLiner', 'personalized'),
      );
      return saved.success && saved.data.personalized;
    } finally {
      db.close();
    }
  }

  async savePersonalized(personalized: boolean): Promise<boolean> {
    if (!dbAvailable()) throw new Error(this.copy.storageUnavailableShort);
    const choice = visitorPersonalizationSchema.parse({ personalized });
    const db = await openCalmDb(this.dbName, this.copy.storageUnavailable);
    try {
      await db.put('oneLiner', choice, 'personalized');
      return choice.personalized;
    } finally {
      db.close();
    }
  }

  /** Reads the calm slider answer, or null when the visitor has not answered. */
  async readCalm(): Promise<number | null> {
    if (!dbAvailable()) return null;
    const db = await openCalmDb(this.dbName, this.copy.storageUnavailable);
    try {
      const saved = visitorCalmSchema.safeParse(await db.get('oneLiner', 'calm'));
      return saved.success ? saved.data.calm : null;
    } finally {
      db.close();
    }
  }

  async saveCalm(calm: number): Promise<number> {
    if (!dbAvailable()) throw new Error(this.copy.storageUnavailableShort);
    const answer = visitorCalmSchema.parse({ calm: Math.round(calm) });
    const db = await openCalmDb(this.dbName, this.copy.storageUnavailable);
    try {
      await db.put('oneLiner', answer, 'calm');
      return answer.calm;
    } finally {
      db.close();
    }
  }

  /** Reads the visitor's past responses, newest first. Entries that no longer parse are skipped. */
  async readResponses(): Promise<VisitorResponse[]> {
    if (!dbAvailable()) return [];
    const db = await openCalmDb(this.dbName, this.copy.storageUnavailable);
    try {
      return (await db.getAll('responses'))
        .flatMap((entry) => {
          const parsed = visitorResponseSchema.safeParse(entry);
          return parsed.success ? [parsed.data] : [];
        })
        .sort((a, b) => b.answeredAt.localeCompare(a.answeredAt));
    } finally {
      db.close();
    }
  }

  /**
   * Writes the response for one visit to the reflection screen, or removes it when the visitor
   * took back everything they answered in that visit. The first write asks the browser to keep
   * this site's storage, so the history is not cleared to free space.
   */
  async saveResponse(input: {
    id: string;
    calm: number | null;
    oneLiner: string;
  }): Promise<VisitorResponse | null> {
    if (!dbAvailable()) throw new Error(this.copy.storageUnavailableShort);
    const oneLiner = input.oneLiner.trim();
    const db = await openCalmDb(this.dbName, this.copy.storageUnavailable);
    try {
      if (input.calm === null && !oneLiner) {
        await db.delete('responses', input.id);
        return null;
      }
      const previous = visitorResponseSchema.safeParse(await db.get('responses', input.id));
      const response = visitorResponseSchema.parse({
        id: input.id,
        answeredAt: previous.success ? previous.data.answeredAt : new Date().toISOString(),
        calm: input.calm === null ? null : Math.round(input.calm),
        oneLiner,
      });
      await db.put('responses', response, response.id);
      void requestPersistentStorage();
      return response;
    } finally {
      db.close();
    }
  }

  async getObjectUrl(media: ExperienceMedia): Promise<string | null> {
    if (media.kind === 'bundled' || media.kind === 'bundled-video') return media.src;
    const existing = this.objectUrls.get(media.blobId);
    if (existing) return existing;
    const db = await openCalmDb(this.dbName, this.copy.storageUnavailable);
    try {
      const blob = await db.get('media', media.blobId);
      if (!blob) return null;
      const url = URL.createObjectURL(blob);
      this.objectUrls.set(media.blobId, url);
      return url;
    } finally {
      db.close();
    }
  }

  async getStorageReport(): Promise<StorageReport> {
    let usedBytes = 0;
    if (dbAvailable()) {
      const db = await openCalmDb(this.dbName, this.copy.storageUnavailable);
      try {
        for (const mediaId of await db.getAllKeys('media')) {
          const blob = await db.get('media', mediaId);
          usedBytes += blob?.size ?? 0;
        }
      } finally {
        db.close();
      }
    }
    const estimate = await navigator.storage?.estimate?.();
    return { usedBytes, quotaBytes: estimate?.quota ?? null };
  }

  async reset(): Promise<void> {
    this.revokeObjectUrls();
    if (!dbAvailable()) return;
    await deleteDB(this.dbName);
    if (this.locale === 'en') await deleteDB(LEGACY_DB_NAME);
  }

  dispose(): void {
    this.revokeObjectUrls();
  }

  private revokeObjectUrl(blobId: string): void {
    const url = this.objectUrls.get(blobId);
    if (!url) return;
    URL.revokeObjectURL(url);
    this.objectUrls.delete(blobId);
  }

  private revokeObjectUrls(): void {
    for (const url of this.objectUrls.values()) URL.revokeObjectURL(url);
    this.objectUrls.clear();
  }
}
