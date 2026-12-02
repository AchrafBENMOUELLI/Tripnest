/** One page of a list, from a ?page= value (anything invalid means page 1, too high means the last page). */
export function paginate<T>(items: T[], pageParam: string | undefined, pageSize: number) {
  const total = items.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const requested = Number.parseInt(pageParam ?? "1", 10);
  const page = Math.min(Math.max(Number.isFinite(requested) ? requested : 1, 1), pageCount);
  const start = (page - 1) * pageSize;
  return { items: items.slice(start, start + pageSize), page, pageCount, total, pageSize };
}

/**
 * The page numbers to show: always the first and last, the current one and its neighbours,
 * and "gap" where pages are skipped. pageList(6, 12) -> [1, "gap", 5, 6, 7, "gap", 12]
 */
export function pageList(page: number, pageCount: number): (number | "gap")[] {
  const keep = new Set([1, pageCount, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pageCount));
  const sorted = [...keep].sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  for (const p of sorted) {
    const prev = out.at(-1);
    if (typeof prev === "number" && p - prev === 2) out.push(prev + 1); // a single hidden page: just show it
    else if (typeof prev === "number" && p - prev > 2) out.push("gap");
    out.push(p);
  }
  return out;
}
