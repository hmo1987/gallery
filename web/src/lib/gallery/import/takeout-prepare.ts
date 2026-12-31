import type { TakeoutMediaItem } from '#lib/utils/google-takeout-parser.ts';
import { hashFile } from '#lib/utils/file-uploader.ts';
import { AssetUploadAction, checkBulkUpload } from '@immich/sdk';

/** Photos asked about in one request. Their contents are held until they are uploaded, so the size is limited too. */
export const WINDOW_ITEMS = 20;
export const WINDOW_BYTES = 64 * 1024 * 1024;
/** A photo above this is prepared alone. */
export const LARGE_ITEM_BYTES = 32 * 1024 * 1024;

/** A photo that has been read, and what the server already knows about it. */
export interface PreparedTakeoutItem {
  item: TakeoutMediaItem;
  file?: File;
  checksum?: string;
  /** The copy on the server, when there is one. */
  duplicate?: { assetId: string; isTrashed: boolean };
  /** The photo could not be read. */
  error?: unknown;
}

/** The photos at the start of the queue that are prepared together. Their order is kept: a .tgz is only read forwards. */
export function nextWindow(queue: TakeoutMediaItem[]): TakeoutMediaItem[] {
  const window: TakeoutMediaItem[] = [];
  let bytes = 0;
  for (const item of queue) {
    const isLarge = item.size > LARGE_ITEM_BYTES;
    if (window.length > 0 && (isLarge || window.length === WINDOW_ITEMS || bytes + item.size > WINDOW_BYTES)) {
      break;
    }
    window.push(item);
    bytes += item.size;
    if (isLarge) {
      break;
    }
  }
  return window;
}

/** Read and hash photos one after the other, then ask the server about all of them at once. */
export async function prepareTakeoutItems(
  items: TakeoutMediaItem[],
  onRead?: (item: TakeoutMediaItem) => boolean,
): Promise<PreparedTakeoutItem[]> {
  const prepared: PreparedTakeoutItem[] = [];
  for (const item of items) {
    if (onRead?.(item) === false) {
      break;
    }
    const entry: PreparedTakeoutItem = { item };
    prepared.push(entry);
    try {
      entry.file = await item.getFile();
    } catch (error) {
      entry.error = error;
      continue;
    }
    try {
      entry.checksum = await hashFile(entry.file);
    } catch (error) {
      console.error('Error hashing the file', error);
    }
  }

  await checkForDuplicates(prepared);
  return prepared;
}

/**
Ask the server which of the photos it has. The server turns duplicates away as well; asking first saves sending the
file. Called again for photos that waited through a pause, since the library may have changed.
*/
export async function checkForDuplicates(prepared: PreparedTakeoutItem[]): Promise<void> {
  // The position is the id, since two photos can have the same name.
  const assets = prepared.flatMap(({ checksum }, index) => (checksum ? [{ id: String(index), checksum }] : []));
  for (const entry of prepared) {
    entry.duplicate = undefined;
  }
  if (assets.length === 0) {
    return;
  }
  try {
    const { results } = await checkBulkUpload({ assetBulkUploadCheckDto: { assets } });
    for (const { id, action, assetId, isTrashed } of results) {
      if (action === AssetUploadAction.Reject && assetId) {
        prepared[Number(id)].duplicate = { assetId, isTrashed: isTrashed === true };
      }
    }
  } catch (error) {
    console.error('Error checking duplicate', error);
  }
}
