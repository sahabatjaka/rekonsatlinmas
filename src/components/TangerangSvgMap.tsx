import React, { useMemo, useState } from 'react';
import { KECAMATAN_SVG_DATA, TANGERANG_MAP_VIEWBOX } from '../data/tangerangMapSvg';
import type { KecamatanRecord, VillageRecord } from '../types';

interface TangerangSvgMapProps {
  kecamatanList: KecamatanRecord[];
  villages: VillageRecord[];
  selectedWilayahId: number | null;
  selectedKecamatanId: string;
  onSelectKecamatan: (kecId: string) => void;
  theme?: 'light' | 'dark';
}

export const TangerangSvgMap: React.FC<TangerangSvgMapProps> = ({
  kecamatanList,
  villages,
  selectedWilayahId,
  selectedKecamatanId,
  onSelectKecamatan,
  theme = 'light',
}) => {
  const [hoveredName, setHoveredName] = useState<string | null>(null);

  const statsByName = useMemo(() => {
    const map = new Map<
      string,
      {
        kec: KecamatanRecord;
        total: number;
        hadir: number;
        drafDone: number;
        verified: number;
      }
    >();
    const vByKec = new Map<string, VillageRecord[]>();
    villages.forEach((v) => {
      const arr = vByKec.get(v.kecamatan_id) || [];
      arr.push(v);
      vByKec.set(v.kecamatan_id, arr);
    });
    kecamatanList.forEach((k) => {
      const list = vByKec.get(k.id) || [];
      const hadir = list.filter((v) => v.hadir).length;
      const drafDone = list.filter((v) =>
        ['DRAF_TERKUMPUL', 'PDF_TERKIRIM', 'REVISI_PDF', 'TERVERIFIKASI'].includes(v.status)
      ).length;
      const verified = list.filter((v) => v.status === 'TERVERIFIKASI').length;
      map.set(k.name.toLowerCase(), {
        kec: k,
        total: list.length,
        hadir,
        drafDone,
        verified,
      });
    });
    return map;
  }, [kecamatanList, villages]);

  const hoveredStats = hoveredName ? statsByName.get(hoveredName.toLowerCase()) : null;

  return (
    <div style={{ position: 'relative' }}>
      <svg
        viewBox={TANGERANG_MAP_VIEWBOX}
        style={{
          width: '100%',
          height: 'auto',
          maxHeight: '380px',
          background: theme === 'dark' ? '#0f172a' : '#f8fafc',
          borderRadius: '10px',
          border: '1px solid var(--border)',
        }}
      >
        {KECAMATAN_SVG_DATA.map((item) => {
          const st = statsByName.get(item.nama.toLowerCase());
          const kec = st?.kec;
          const isInWilayah = !selectedWilayahId || (kec && kec.wilayah_id === selectedWilayahId);
          const isSelected = kec && selectedKecamatanId === kec.id;
          const pctHadir = st && st.total > 0 ? st.hadir / st.total : 0;

          let fill = theme === 'dark' ? '#1e293b' : '#e2e8f0';
          if (!isInWilayah) {
            fill = theme === 'dark' ? '#172033' : '#f1f5f9';
          } else if (st && st.hadir === 0) {
            fill = theme === 'dark' ? '#7f1d1d' : '#fee2e2';
          } else if (pctHadir < 0.5) {
            fill = theme === 'dark' ? '#78350f' : '#fef3c7';
          } else if (pctHadir < 1) {
            fill = theme === 'dark' ? '#1e40af' : '#bfdbfe';
          } else {
            fill = theme === 'dark' ? '#065f46' : '#a7f3d0';
          }

          if (st && st.total > 0 && st.verified === st.total) {
            fill = '#10b981';
          }

          return (
            <g
              key={item.nama}
              style={{ cursor: 'pointer', transition: 'all 0.15s ease' }}
              onMouseEnter={() => setHoveredName(item.nama)}
              onMouseLeave={() => setHoveredName(null)}
              onClick={() => {
                if (kec) {
                  onSelectKecamatan(selectedKecamatanId === kec.id ? '' : kec.id);
                }
              }}
            >
              <path
                d={item.d}
                fill={fill}
                stroke={isSelected ? '#3b82f6' : isInWilayah ? (theme === 'dark' ? '#94a3b8' : '#475569') : (theme === 'dark' ? '#334155' : '#cbd5e1')}
                strokeWidth={isSelected ? 2.6 : hoveredName === item.nama ? 2 : 0.9}
                opacity={isInWilayah ? 1 : 0.45}
              />
              <text
                x={item.cx}
                y={item.cy}
                textAnchor="middle"
                fontSize="8.5"
                fontWeight={isSelected ? '800' : '600'}
                fill={isInWilayah ? (theme === 'dark' ? '#f8fafc' : '#0f172a') : (theme === 'dark' ? '#64748b' : '#94a3b8')}
                pointerEvents="none"
              >
                {item.nama}
              </text>
            </g>
          );
        })}
      </svg>

      {hoveredStats && (
        <div
          style={{
            position: 'absolute',
            top: 10,
            right: 10,
            background: 'rgba(15, 23, 42, 0.94)',
            color: '#ffffff',
            padding: '10px 12px',
            borderRadius: '10px',
            fontSize: '12px',
            minWidth: '200px',
            pointerEvents: 'none',
            boxShadow: '0 8px 20px rgba(0,0,0,0.2)',
          }}
        >
          <div style={{ fontWeight: 800, fontSize: '13px', marginBottom: 4 }}>
            Kec. {hoveredStats.kec.name} (Wilayah {hoveredStats.kec.wilayah_id} • Desk {hoveredStats.kec.desk_number})
          </div>
          <div>Hadir: <strong>{hoveredStats.hadir} / {hoveredStats.total}</strong> Desa/Kel</div>
          <div>Draf Terkumpul+: <strong>{hoveredStats.drafDone} / {hoveredStats.total}</strong></div>
          <div>SK Final Terverifikasi: <strong>{hoveredStats.verified} / {hoveredStats.total}</strong></div>
          <div style={{ marginTop: 3, color: hoveredStats.kec.kasi_trantib_hadir ? '#6ee7b7' : '#fca5a5' }}>
            Kasi Trantib: {hoveredStats.kec.kasi_trantib_hadir ? 'Hadir' : 'Belum Hadir'}
          </div>
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 8, fontSize: 11.5, color: 'var(--text-secondary)' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <span style={{ width: 12, height: 12, borderRadius: 3, background: '#fee2e2', border: '1px solid #fca5a5' }} /> Belum Hadir (0%)
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <span style={{ width: 12, height: 12, borderRadius: 3, background: '#fef3c7', border: '1px solid #fcd34d' }} /> Hadir &lt;50%
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <span style={{ width: 12, height: 12, borderRadius: 3, background: '#bfdbfe', border: '1px solid #93c5fd' }} /> Hadir 50–99%
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <span style={{ width: 12, height: 12, borderRadius: 3, background: '#a7f3d0', border: '1px solid #34d399' }} /> Hadir 100%
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <span style={{ width: 12, height: 12, borderRadius: 3, background: '#10b981', border: '1px solid #047857' }} /> Selesai Terverifikasi
        </span>
      </div>
    </div>
  );
};
