import apiBe from "./axiosBe";

/**
 * Mengambil seluruh data dari endpoint Laravel yang menggunakan paginasi (`data` + `last_page`)
 * agar laporan keuangan dan daftar transaksi tidak terpotong diam-diam di halaman pertama.
 */
export async function fetchAllPaginated<T = any>(
  url: string,
  params: Record<string, any> = {},
  signal?: AbortSignal
): Promise<T[]> {
  const firstRes = await apiBe.get(url, {
    params: { ...params, page: 1 },
    signal,
  });

  const raw = firstRes.data;
  if (Array.isArray(raw)) {
    return raw as T[];
  }

  const firstRows: T[] = Array.isArray(raw?.data) ? raw.data : [];
  const lastPage = Number(raw?.last_page ?? 1);

  if (!Number.isFinite(lastPage) || lastPage <= 1) {
    return firstRows;
  }

  const allRows: T[] = [...firstRows];
  const BATCH_SIZE = 3;

  for (let startPage = 2; startPage <= lastPage; startPage += BATCH_SIZE) {
    if (signal?.aborted) break;

    const pages: number[] = [];
    for (let p = startPage; p < startPage + BATCH_SIZE && p <= lastPage; p++) {
      pages.push(p);
    }

    const batchResults = await Promise.all(
      pages.map(async (page) => {
        const res = await apiBe.get(url, {
          params: { ...params, page },
          signal,
        });
        const pageRaw = res.data;
        return Array.isArray(pageRaw)
          ? (pageRaw as T[])
          : Array.isArray(pageRaw?.data)
          ? (pageRaw.data as T[])
          : [];
      })
    );

    batchResults.forEach((rows) => {
      allRows.push(...rows);
    });
  }

  return allRows;
}
