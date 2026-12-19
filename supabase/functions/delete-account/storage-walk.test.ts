import { assertEquals } from 'jsr:@std/assert@1';

import { chunk, collectObjectPaths } from './storage-walk.ts';
import type { ListedEntry } from './storage-walk.ts';

function fakeBucket(paths: string[]) {
  return (prefix: string, offset: number, limit: number): Promise<ListedEntry[]> => {
    const children = new Map<string, boolean>();
    for (const path of paths) {
      if (!path.startsWith(`${prefix}/`)) {
        continue;
      }
      const rest = path.slice(prefix.length + 1);
      const [head, ...tail] = rest.split('/');
      children.set(head, tail.length > 0 || children.get(head) === true);
    }
    const entries = [...children.entries()]
      .toSorted(([left], [right]) => left.localeCompare(right))
      .map(([name, isFolder]) => ({ name, isFolder }));
    return Promise.resolve(entries.slice(offset, offset + limit));
  };
}

Deno.test('walks event folders under a club prefix', async () => {
  const bucket = fakeBucket([
    'club-a/event-1/one.jpg',
    'club-a/event-1/two.jpg',
    'club-a/event-2/three.jpg',
    'club-b/event-9/other.jpg',
  ]);
  const paths = await collectObjectPaths(bucket, 'club-a');
  assertEquals(paths, [
    'club-a/event-1/one.jpg',
    'club-a/event-1/two.jpg',
    'club-a/event-2/three.jpg',
  ]);
});

Deno.test('pages past the list limit', async () => {
  const many = Array.from(
    { length: 250 },
    (_, index) => `club/e/${String(index).padStart(3, '0')}.jpg`,
  );
  const paths = await collectObjectPaths(fakeBucket(many), 'club');
  assertEquals(paths.length, 250);
  assertEquals(new Set(paths).size, 250);
});

Deno.test('an empty club has nothing to remove', async () => {
  assertEquals(await collectObjectPaths(fakeBucket([]), 'club'), []);
});

Deno.test('splits removals into batches', () => {
  assertEquals(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
});
