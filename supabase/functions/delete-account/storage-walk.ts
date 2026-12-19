export type ListedEntry = {
  name: string;
  isFolder: boolean;
};

export type ListPage = (prefix: string, offset: number, limit: number) => Promise<ListedEntry[]>;

const PAGE_SIZE = 100;
const MAX_DEPTH = 4;

export async function collectObjectPaths(
  list: ListPage,
  prefix: string,
  depth = 0,
): Promise<string[]> {
  if (depth > MAX_DEPTH) {
    return [];
  }
  const paths: string[] = [];
  let offset = 0;
  for (;;) {
    const page = await list(prefix, offset, PAGE_SIZE);
    for (const entry of page) {
      const path = `${prefix}/${entry.name}`;
      if (entry.isFolder) {
        paths.push(...(await collectObjectPaths(list, path, depth + 1)));
      } else {
        paths.push(path);
      }
    }
    if (page.length < PAGE_SIZE) {
      return paths;
    }
    offset += PAGE_SIZE;
  }
}

export function chunk<T>(values: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < values.length; index += size) {
    chunks.push(values.slice(index, index + size));
  }
  return chunks;
}
