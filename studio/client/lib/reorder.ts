export function moveItem<T>(arr: T[], from: number, to: number): T[] {
  if (
    from === to ||
    from < 0 ||
    from >= arr.length ||
    to < 0 ||
    to >= arr.length
  ) {
    return arr;
  }
  const copy = [...arr];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

export function remapIndexedFlags(
  flags: Record<number, boolean>,
  length: number,
  from: number,
  to: number,
): Record<number, boolean> {
  if (
    from === to ||
    from < 0 ||
    from >= length ||
    to < 0 ||
    to >= length
  ) {
    return flags;
  }
  const list = Array.from({ length }, (_, i) => !!flags[i]);
  const reordered = moveItem(list, from, to);
  const next: Record<number, boolean> = {};
  reordered.forEach((val, idx) => {
    if (val) next[idx] = true;
  });
  return next;
}

export function removeIndexedFlag(
  flags: Record<number, boolean>,
  length: number,
  removedIdx: number,
): Record<number, boolean> {
  if (removedIdx < 0 || removedIdx >= length) {
    return flags;
  }
  const list = Array.from({ length }, (_, i) => !!flags[i]).filter(
    (_, i) => i !== removedIdx,
  );
  const next: Record<number, boolean> = {};
  list.forEach((val, idx) => {
    if (val) next[idx] = true;
  });
  return next;
}
