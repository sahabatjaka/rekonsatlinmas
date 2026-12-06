import React from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';

export type PageSizeOption = 5 | 10 | 20 | 50 | 100 | 'ALL';

export const PAGE_SIZE_OPTIONS: { value: PageSizeOption; label: string }[] = [
  { value: 5, label: '5' },
  { value: 10, label: '10' },
  { value: 20, label: '20' },
  { value: 50, label: '50' },
  { value: 100, label: '100' },
  { value: 'ALL', label: 'Semua' },
];

interface PaginationBarProps {
  totalItems: number;
  pageSize: PageSizeOption;
  currentPage: number;
  onPageSizeChange: (nextSize: PageSizeOption) => void;
  onPageChange: (nextPage: number) => void;
  compact?: boolean;
}

export function paginateList<T>(
  items: T[],
  pageSize: PageSizeOption,
  currentPage: number
): { pagedItems: T[]; safePage: number; totalPages: number; startIndex: number; endIndex: number } {
  const total = items.length;
  if (total === 0) {
    return { pagedItems: [], safePage: 1, totalPages: 1, startIndex: 0, endIndex: 0 };
  }
  if (pageSize === 'ALL') {
    return {
      pagedItems: items,
      safePage: 1,
      totalPages: 1,
      startIndex: 1,
      endIndex: total,
    };
  }
  const size = Math.max(1, Number(pageSize) || 10);
  const totalPages = Math.max(1, Math.ceil(total / size));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const offset = (safePage - 1) * size;
  const pagedItems = items.slice(offset, offset + size);
  return {
    pagedItems,
    safePage,
    totalPages,
    startIndex: offset + 1,
    endIndex: Math.min(total, offset + pagedItems.length),
  };
}

export const PaginationBar: React.FC<PaginationBarProps> = ({
  totalItems,
  pageSize,
  currentPage,
  onPageSizeChange,
  onPageChange,
  compact = false,
}) => {
  const numericSize = pageSize === 'ALL' ? Math.max(1, totalItems) : pageSize;
  const totalPages = pageSize === 'ALL' ? 1 : Math.max(1, Math.ceil(totalItems / numericSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const start = totalItems === 0 ? 0 : (safePage - 1) * numericSize + 1;
  const end = pageSize === 'ALL' ? totalItems : Math.min(totalItems, safePage * numericSize);

  return (
    <div
      className="pagination-bar"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        padding: compact ? '10px 12px' : '12px 16px',
        borderTop: '1px solid var(--border)',
        background: 'var(--bg-subtle)',
        fontSize: 12.5,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <span style={{ color: 'var(--text-secondary)' }}>Tampilkan per</span>
        <select
          className="select"
          aria-label="Jumlah baris per halaman"
          style={{ width: 'auto', minWidth: 82, padding: '4px 10px', fontSize: 12.5, fontWeight: 700 }}
          value={String(pageSize)}
          onChange={(e) => {
            const v = e.target.value;
            onPageSizeChange(v === 'ALL' ? 'ALL' : (Number(v) as PageSizeOption));
            onPageChange(1);
          }}
        >
          {PAGE_SIZE_OPTIONS.map((opt) => (
            <option key={String(opt.value)} value={String(opt.value)}>
              {opt.label}
            </option>
          ))}
        </select>
        <span style={{ color: 'var(--text-muted)' }}>
          {totalItems === 0
            ? '0 data'
            : `Menampilkan ${start}–${end} dari ${totalItems} data`}
        </span>
      </div>

      {pageSize !== 'ALL' && totalPages > 1 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <button
            type="button"
            className="btn btn-sm"
            disabled={safePage <= 1}
            onClick={() => onPageChange(1)}
            title="Halaman Pertama"
          >
            <ChevronsLeft size={14} />
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
            title="Sebelumnya"
          >
            <ChevronLeft size={14} />
          </button>
          <span
            style={{
              padding: '0 8px',
              fontWeight: 700,
              fontSize: 12.5,
              color: 'var(--text-main)',
            }}
          >
            Hal. {safePage} / {totalPages}
          </span>
          <button
            type="button"
            className="btn btn-sm"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(safePage + 1)}
            title="Berikutnya"
          >
            <ChevronRight size={14} />
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(totalPages)}
            title="Halaman Terakhir"
          >
            <ChevronsRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
};
