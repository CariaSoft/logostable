export interface PageWindowResult {
  pages: number[];
  showLeadingEllipsis: boolean;
  showTrailingEllipsis: boolean;
  start: number;
  end: number;
}

export function computePageWindow(
  currentPage: number,
  totalPages: number,
  windowSize = 11,
): PageWindowResult {
  const total = Number.isFinite(totalPages) ? Math.floor(totalPages) : 0;
  if (total <= 0) {
    return {
      pages: [],
      showLeadingEllipsis: false,
      showTrailingEllipsis: false,
      start: 0,
      end: 0,
    };
  }

  const requestedSize = Number.isFinite(windowSize) ? Math.floor(windowSize) : 11;
  const size = Math.max(1, Math.min(requestedSize, total));
  const requestedPage = Number.isFinite(currentPage) ? Math.floor(currentPage) : 1;
  const clampedPage = Math.max(1, Math.min(requestedPage, total));
  const halfBefore = Math.floor((size - 1) / 2);

  let start = clampedPage - halfBefore;
  let end = start + size - 1;

  if (start < 1) {
    start = 1;
    end = Math.min(total, size);
  }

  if (end > total) {
    end = total;
    start = Math.max(1, total - size + 1);
  }

  const pages = Array.from({ length: end - start + 1 }, (_, index) => start + index);

  return {
    pages,
    showLeadingEllipsis: start > 2,
    showTrailingEllipsis: end < total - 1,
    start,
    end,
  };
}
