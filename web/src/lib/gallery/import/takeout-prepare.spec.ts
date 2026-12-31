import {
  LARGE_ITEM_BYTES,
  nextWindow,
  prepareTakeoutItems,
  WINDOW_BYTES,
  WINDOW_ITEMS,
} from '#lib/gallery/import/takeout-prepare.ts';
import { hashFile } from '#lib/utils/file-uploader.ts';
import type { TakeoutMediaItem } from '#lib/utils/google-takeout-parser.ts';
import { test } from '#test/unit/fixtures.ts';
import { AssetRejectReason, AssetUploadAction } from '@immich/sdk';

vi.mock('#lib/utils/file-uploader.ts', { spy: true });

const item = (path: string, size = 1): TakeoutMediaItem => {
  const name = path.split('/').at(-1)!;
  return { path, name, size, lastModified: 0, getFile: () => Promise.resolve(new File([path], name)) };
};
const items = (count: number, size = 1) => Array.from({ length: count }, (_, index) => item(`${index}.jpg`, size));

test.beforeEach(() => {
  vi.mocked(hashFile).mockImplementation((file) => Promise.resolve(file.text()));
});

test.describe('nextWindow', () => {
  test('is limited by the number of photos and by their size', () => {
    expect(nextWindow([])).toEqual([]);
    expect(nextWindow(items(45))).toHaveLength(WINDOW_ITEMS);
    expect(nextWindow(items(10, WINDOW_BYTES / 4))).toHaveLength(4);
  });

  test('takes a large photo alone, and in its place', () => {
    const large = item('large.mp4', LARGE_ITEM_BYTES + 1);
    expect(nextWindow([large, ...items(3)])).toEqual([large]);
    const [first, second] = items(2);
    expect(nextWindow([first, second, large])).toEqual([first, second]);
  });
});

test.describe('prepareTakeoutItems', () => {
  test('tells two photos of the same name apart', async ({ api }) => {
    api.on({
      checkBulkUpload: () => ({
        json: {
          results: [
            { id: '0', action: AssetUploadAction.Accept },
            {
              id: '1',
              action: AssetUploadAction.Reject,
              reason: AssetRejectReason.Duplicate,
              assetId: 'known',
              isTrashed: true,
            },
          ],
        },
      }),
    });
    const prepared = await prepareTakeoutItems([item('Trip/1.jpg'), item('Family/1.jpg')]);
    expect(prepared.map(({ duplicate }) => duplicate)).toEqual([undefined, { assetId: 'known', isTrashed: true }]);
    expect(api.checkBulkUpload).toHaveBeenCalled();
    expect(api.checkBulkUpload.calls).toHaveLength(1);
  });

  test('carries on past a photo that cannot be read', async ({ api }) => {
    const broken = { ...item('broken.jpg'), getFile: () => Promise.reject(new Error('cut off')) };
    api.on({
      checkBulkUpload: () => ({
        json: { results: [{ id: '1', action: AssetUploadAction.Reject, assetId: 'known' }] },
      }),
    });
    const [first, second] = await prepareTakeoutItems([broken, item('1.jpg')]);
    expect(first).toMatchObject({ error: new Error('cut off') });
    expect(first.file).toBeUndefined();
    expect(second.duplicate).toEqual({ assetId: 'known', isTrashed: false });
  });

  test('leaves the decision to the upload when the check fails', async ({ api, logger }) => {
    api.on({ checkBulkUpload: () => ({ status: 503, json: { message: 'Busy' } }) });
    const [prepared] = await prepareTakeoutItems(items(1));
    expect(logger.error).toHaveBeenCalledWith(/Error checking duplicate/);
    expect(prepared.duplicate).toBeUndefined();
    expect(prepared.file).toBeDefined();
  });
});
