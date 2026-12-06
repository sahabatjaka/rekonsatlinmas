import React, { useEffect, useMemo, useState } from 'react';
import {
  Users,
  UserX,
  ClipboardCheck,
  FileCheck2,
  ShieldCheck,
  MapPin,
  Search,
  Copy,
  Check,
  Monitor,
  RefreshCw,
  Building2,
  Laptop,
  FileText,
  CreditCard,
  IdCard,
  ExternalLink,
  X,
} from 'lucide-react';
import { TangerangSvgMap } from './TangerangSvgMap';
import { PaginationBar, paginateList, type PageSizeOption } from './PaginationBar';
import {
  countKelengkapan,
  formatDeadlineIndo,
  formatWilayahDateIndo,
  getDeskNumbers,
  missingKelengkapanLabels,
} from '../utils/exportHelpers';
import { STATUS_META, type PublicAppState, type VillageRecord, type VillageStatus } from '../types';

interface PublicDashboardProps {
  state: PublicAppState;
  selectedWilayah: string;
  onChangeWilayah: (val: string) => void;
  projectorMode: boolean;
  onToggleProjector: () => void;
  autoRefresh: boolean;
  onToggleAutoRefresh: () => void;
  onRefresh: () => void;
  refreshing: boolean;
  onGoToUploadPortal: () => void;
  theme?: 'light' | 'dark';
}

type MonitorTab = 'belum_hadir' | 'kurang_berkas' | 'semua' | 'kasi_desk';

export const PublicDashboard: React.FC<PublicDashboardProps> = ({
  state,
  selectedWilayah,
  onChangeWilayah,
  projectorMode,
  onToggleProjector,
  autoRefresh,
  onToggleAutoRefresh,
  onRefresh,
  refreshing,
  onGoToUploadPortal,
  theme = 'light',
}) => {
  const [selectedKecId, setSelectedKecId] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [monitorTab, setMonitorTab] = useState<MonitorTab>('belum_hadir');
  const [copiedWa, setCopiedWa] = useState(false);
  const [detailVillage, setDetailVillage] = useState<VillageRecord | null>(null);
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedWilayah, selectedKecId, searchTerm, statusFilter, monitorTab]);

  const selectedWilayahNum = selectedWilayah === 'ALL' ? null : Number(selectedWilayah);
  const activeWilayahObj = useMemo(
    () => (selectedWilayahNum ? state.wilayah.find((w) => w.id === selectedWilayahNum) || null : null),
    [state.wilayah, selectedWilayahNum]
  );

  const scopedKecamatan = useMemo(
    () =>
      state.kecamatan.filter(
        (k) => !selectedWilayahNum || k.wilayah_id === selectedWilayahNum
      ),
    [state.kecamatan, selectedWilayahNum]
  );

  const scopedVillages = useMemo(
    () =>
      state.villages.filter(
        (v) =>
          (!selectedWilayahNum || v.wilayah_id === selectedWilayahNum) &&
          (!selectedKecId || v.kecamatan_id === selectedKecId)
      ),
    [state.villages, selectedWilayahNum, selectedKecId]
  );

  const metrics = useMemo(() => {
    const total = scopedVillages.length;
    const hadirList = scopedVillages.filter((v) => v.hadir);
    const belumHadirList = scopedVillages.filter((v) => !v.hadir);

    const laptopCount = hadirList.filter((v) => v.bawa_laptop).length;
    const skLamaCount = hadirList.filter((v) => v.bawa_sk_terakhir).length;
    const fcKtpCount = hadirList.filter((v) => v.bawa_fc_ktp).length;
    const fcAslinmasCount = hadirList.filter((v) => v.bawa_fc_aslinmas).length;
    const lengkap4Count = hadirList.filter((v) => countKelengkapan(v) === 4).length;
    const kurangBerkasList = hadirList.filter((v) => countKelengkapan(v) < 4);

    const drafAwalCount = scopedVillages.filter((v) => v.draf_awal_dibagikan).length;
    const pendampinganCount = scopedVillages.filter((v) => v.status === 'PENDAMPINGAN_DESK').length;
    const drafTerkumpulCount = scopedVillages.filter((v) =>
      ['DRAF_TERKUMPUL', 'PDF_TERKIRIM', 'REVISI_PDF', 'TERVERIFIKASI'].includes(v.status)
    ).length;
    const pdfTerkirimCount = scopedVillages.filter((v) =>
      ['PDF_TERKIRIM', 'REVISI_PDF', 'TERVERIFIKASI'].includes(v.status)
    ).length;
    const terverifikasiCount = scopedVillages.filter((v) => v.status === 'TERVERIFIKASI').length;
    const revisiCount = scopedVillages.filter((v) => v.status === 'REVISI_PDF').length;

    const kasiHadir = scopedKecamatan.filter((k) => k.kasi_trantib_hadir).length;
    const totalAnggotaBaru = scopedVillages.reduce((acc, v) => acc + (v.anggota_sk_baru || 0), 0);
    const totalAslinmas = scopedVillages.reduce((acc, v) => acc + (v.anggota_aslinmas || 0), 0);

    return {
      total,
      hadirCount: hadirList.length,
      belumHadirCount: belumHadirList.length,
      hadirList,
      belumHadirList,
      laptopCount,
      skLamaCount,
      fcKtpCount,
      fcAslinmasCount,
      lengkap4Count,
      kurangBerkasList,
      drafAwalCount,
      pendampinganCount,
      drafTerkumpulCount,
      pdfTerkirimCount,
      terverifikasiCount,
      revisiCount,
      kasiHadir,
      totalKec: scopedKecamatan.length,
      totalAnggotaBaru,
      totalAslinmas,
    };
  }, [scopedVillages, scopedKecamatan]);

  const filteredVillages = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return scopedVillages.filter((v) => {
      if (monitorTab === 'belum_hadir' && v.hadir) return false;
      if (monitorTab === 'kurang_berkas' && (!v.hadir || countKelengkapan(v) === 4)) return false;
      if (monitorTab === 'semua' && statusFilter !== 'ALL' && v.status !== statusFilter) return false;
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        v.kecamatan_name.toLowerCase().includes(q) ||
        v.operator_name.toLowerCase().includes(q)
      );
    });
  }, [scopedVillages, monitorTab, statusFilter, searchTerm]);

  const deskNumbers = useMemo(
    () => getDeskNumbers(state.settings.desk_count),
    [state.settings.desk_count]
  );

  const deskSummaries = useMemo(() => {
    return deskNumbers.map((deskNo) => {
      const list = scopedVillages.filter((v) => v.desk_assigned === deskNo);
      const kecNames = Array.from(new Set(list.map((v) => v.kecamatan_name)));
      const officerNames = state.deskOfficers.find((d) => d.desk_number === deskNo)?.names || [];
      return {
        deskNo,
        officerNames,
        kecNames,
        total: list.length,
        hadir: list.filter((v) => v.hadir).length,
        sedang: list.filter((v) => v.status === 'PENDAMPINGAN_DESK').length,
        drafDone: list.filter((v) =>
          ['DRAF_TERKUMPUL', 'PDF_TERKIRIM', 'REVISI_PDF', 'TERVERIFIKASI'].includes(v.status)
        ).length,
        verified: list.filter((v) => v.status === 'TERVERIFIKASI').length,
      };
    });
  }, [scopedVillages, state.deskOfficers, deskNumbers]);

  const pagedVillages = useMemo(
    () => paginateList(filteredVillages, pageSize, currentPage),
    [filteredVillages, pageSize, currentPage]
  );

  const pagedKecamatan = useMemo(
    () => paginateList(scopedKecamatan, pageSize, currentPage),
    [scopedKecamatan, pageSize, currentPage]
  );

  const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

  const handleCopyBelumHadirWa = () => {
    const grouped = new Map<string, VillageRecord[]>();
    metrics.belumHadirList.forEach((v) => {
      const arr = grouped.get(v.kecamatan_name) || [];
      arr.push(v);
      grouped.set(v.kecamatan_name, arr);
    });
    const title = activeWilayahObj
      ? `*DAFTAR DESA/KELURAHAN BELUM HADIR — ${activeWilayahObj.name.toUpperCase()} (${formatWilayahDateIndo(activeWilayahObj)})*`
      : `*DAFTAR DESA/KELURAHAN BELUM HADIR — KABUPATEN TANGERANG*`;
    const lines = [title, `Total Belum Hadir: ${metrics.belumHadirCount} dari ${metrics.total} Desa/Kelurahan`, ''];
    grouped.forEach((arr, kecName) => {
      lines.push(`*Kec. ${kecName} (${arr.length}):*`);
      lines.push(arr.map((v, i) => `${i + 1}. ${v.jenis} ${v.name}`).join('\n'));
      lines.push('');
    });
    lines.push('Mohon bantuan Kasi Trantib Kecamatan untuk menghadirkan operator desa/kelurahan tersebut.');
    navigator.clipboard.writeText(lines.join('\n'));
    setCopiedWa(true);
    setTimeout(() => setCopiedWa(false), 2500);
  };

  return (
    <div className="grid" style={{ gap: 16 }}>
      {/* Event Context & Filter Strip */}
      <div className="card card-pad">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 12 }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#059669', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Dashboard Monitoring Terbuka (Real-Time • Tanpa Login)
            </div>
            <h2 style={{ fontSize: projectorMode ? 20 : 17, fontWeight: 800, color: 'var(--text-main)' }}>
              {state.settings.event_title}
            </h2>
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2, display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              <span>
                <MapPin size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />
                {activeWilayahObj
                  ? `${activeWilayahObj.name}: ${formatWilayahDateIndo(activeWilayahObj)} • ${activeWilayahObj.venue}`
                  : 'Seluruh Wilayah I s.d. V (7–11 Desember 2026)'}
              </span>
              <span>• Tenggat PDF Final: <strong>{formatDeadlineIndo(state.settings.pdf_deadline)}</strong></span>
              {state.settings.pic_phone && (
                <span>• PIC Linmas: <strong>{state.settings.pic_name} ({state.settings.pic_phone})</strong></span>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }} className="no-print">
            <button type="button" className="btn btn-emerald btn-sm" onClick={onGoToUploadPortal}>
              <FileCheck2 size={14} /> Kirim SK Final (PDF)
            </button>
            <button
              type="button"
              className={`btn btn-sm ${autoRefresh ? 'btn-primary' : ''}`}
              onClick={onToggleAutoRefresh}
              title="Segarkan data otomatis setiap 25 detik"
            >
              <RefreshCw size={14} className={refreshing ? 'spin' : ''} />
              {autoRefresh ? 'Auto 25d ON' : 'Auto Refresh OFF'}
            </button>
            <button type="button" className="btn btn-sm" onClick={onRefresh} disabled={refreshing}>
              <RefreshCw size={14} /> {refreshing ? 'Memuat...' : 'Segarkan'}
            </button>
            <button
              type="button"
              className={`btn btn-sm ${projectorMode ? 'btn-amber' : ''}`}
              onClick={onToggleProjector}
            >
              <Monitor size={14} /> {projectorMode ? 'Keluar Mode Layar' : 'Mode Proyektor'}
            </button>
          </div>
        </div>

        {/* Wilayah Selector Strip */}
        <div className="wilayah-strip">
          <button
            type="button"
            className={`wilayah-chip ${selectedWilayah === 'ALL' ? 'active' : ''}`}
            onClick={() => {
              onChangeWilayah('ALL');
              setSelectedKecId('');
            }}
          >
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>SEMUA WILAYAH</div>
            <div style={{ fontSize: 14, fontWeight: 800 }}>Kab. Tangerang</div>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>29 Kec • {state.villages.length} Desa/Kel</div>
          </button>

          {state.wilayah.map((w) => {
            const wVillages = state.villages.filter((v) => v.wilayah_id === w.id);
            const wHadir = wVillages.filter((v) => v.hadir).length;
            return (
              <button
                type="button"
                key={w.id}
                className={`wilayah-chip ${selectedWilayah === String(w.id) ? 'active' : ''}`}
                onClick={() => {
                  onChangeWilayah(String(w.id));
                  setSelectedKecId('');
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 11, fontWeight: 800, color: '#2563eb' }}>{w.name.toUpperCase()}</span>
                  <span style={{ fontSize: 11, fontWeight: 700, color: '#059669' }}>
                    {wHadir}/{wVillages.length}
                  </span>
                </div>
                <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 1 }}>{formatWilayahDateIndo(w)}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {w.venue}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 5 Main KPI Cards */}
      <div className="grid grid-5">
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Desa/Kelurahan Hadir</span>
            <Users size={18} color="#2563eb" />
          </div>
          <div className="kpi-value" style={{ color: '#1d4ed8' }}>
            {metrics.hadirCount} <span style={{ fontSize: 15, fontWeight: 600, color: '#64748b' }}>/ {metrics.total}</span>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${pct(metrics.hadirCount, metrics.total)}%`, background: '#2563eb' }} />
          </div>
          <div className="kpi-sub">
            <strong>{pct(metrics.hadirCount, metrics.total)}%</strong> hadir • Belum hadir: <strong style={{ color: '#dc2626' }}>{metrics.belumHadirCount}</strong>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Kasi Trantib Kecamatan</span>
            <Building2 size={18} color="#0284c7" />
          </div>
          <div className="kpi-value" style={{ color: '#0369a1' }}>
            {metrics.kasiHadir} <span style={{ fontSize: 15, fontWeight: 600, color: '#64748b' }}>/ {metrics.totalKec}</span>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${pct(metrics.kasiHadir, metrics.totalKec)}%`, background: '#0284c7' }} />
          </div>
          <div className="kpi-sub">
            <strong>{pct(metrics.kasiHadir, metrics.totalKec)}%</strong> kecamatan terwakili
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Kelengkapan 4/4 Lengkap</span>
            <ClipboardCheck size={18} color="#d97706" />
          </div>
          <div className="kpi-value" style={{ color: '#b45309' }}>
            {metrics.lengkap4Count} <span style={{ fontSize: 15, fontWeight: 600, color: '#64748b' }}>/ {metrics.hadirCount}</span>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${pct(metrics.lengkap4Count, metrics.hadirCount)}%`, background: '#f59e0b' }} />
          </div>
          <div className="kpi-sub">
            Kurang berkas: <strong style={{ color: '#b45309' }}>{metrics.kurangBerkasList.length}</strong> peserta hadir
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Draf SK Terkumpul (Desk)</span>
            <FileCheck2 size={18} color="#7c3aed" />
          </div>
          <div className="kpi-value" style={{ color: '#6d28d9' }}>
            {metrics.drafTerkumpulCount} <span style={{ fontSize: 15, fontWeight: 600, color: '#64748b' }}>/ {metrics.total}</span>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${pct(metrics.drafTerkumpulCount, metrics.total)}%`, background: '#7c3aed' }} />
          </div>
          <div className="kpi-sub">
            Pendampingan berlangsung: <strong>{metrics.pendampinganCount}</strong>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">SK Final PDF Terverifikasi</span>
            <ShieldCheck size={18} color="#059669" />
          </div>
          <div className="kpi-value" style={{ color: '#047857' }}>
            {metrics.terverifikasiCount} <span style={{ fontSize: 15, fontWeight: 600, color: '#64748b' }}>/ {metrics.total}</span>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${pct(metrics.terverifikasiCount, metrics.total)}%`, background: '#059669' }} />
          </div>
          <div className="kpi-sub">
            PDF masuk: <strong>{metrics.pdfTerkirimCount}</strong> • Revisi: <strong style={{ color: '#c2410c' }}>{metrics.revisiCount}</strong>
          </div>
        </div>
      </div>

      {/* Pipeline Progress + Kelengkapan 4 Dokumen + Map */}
      <div className="grid grid-dashboard-split">
        <div className="grid" style={{ gap: 14 }}>
          {/* Pipeline Progres Pengerjaan */}
          <div className="card card-pad">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              <h3 className="card-title">Progres Pengerjaan Pemutakhiran & Rekonsiliasi Data Satlinmas</h3>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                Total Anggota SK Baru: <strong>{metrics.totalAnggotaBaru.toLocaleString('id-ID')}</strong> • Kartu ASLINMAS:{' '}
                <strong style={{ color: '#10b981' }}>{metrics.totalAslinmas.toLocaleString('id-ID')}</strong>
              </div>
            </div>

            <div className="grid" style={{ gap: 9 }}>
              {[
                { label: '1. Draf SK Awal Dibagikan', val: metrics.drafAwalCount, color: '#2563eb' },
                { label: '2. Sedang Pendampingan Desk', val: metrics.pendampinganCount, color: '#d97706' },
                { label: '3. Draf SK Sesuai & Dikumpulkan', val: metrics.drafTerkumpulCount, color: '#7c3aed' },
                { label: '4. SK Final (PDF) Sudah Dikirim', val: metrics.pdfTerkirimCount, color: '#0284c7' },
                { label: '5. Selesai & Terverifikasi PIC', val: metrics.terverifikasiCount, color: '#059669' },
              ].map((step) => (
                <div key={step.label}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 3 }}>
                    <span style={{ fontWeight: 600 }}>{step.label}</span>
                    <span>
                      <strong>{step.val}</strong> / {metrics.total} ({pct(step.val, metrics.total)}%)
                    </span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${pct(step.val, metrics.total)}%`, background: step.color }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Rincian 4 Kelengkapan yang Dibawa */}
          <div className="card card-pad">
            <h3 className="card-title" style={{ marginBottom: 12 }}>
              Monitoring 4 Kelengkapan Wajib Peserta Hadir ({metrics.hadirCount} Desa/Kelurahan)
            </h3>
            <div className="grid grid-2">
              {[
                { label: 'Laptop', count: metrics.laptopCount, icon: Laptop, color: '#2563eb' },
                { label: 'SK Satlinmas Terakhir', count: metrics.skLamaCount, icon: FileText, color: '#7c3aed' },
                { label: 'Fotokopi KTP Anggota', count: metrics.fcKtpCount, icon: IdCard, color: '#0284c7' },
                { label: 'Fotokopi Kartu ASLINMAS', count: metrics.fcAslinmasCount, icon: CreditCard, color: '#059669' },
              ].map((item) => {
                const Icon = item.icon;
                const p = pct(item.count, metrics.hadirCount);
                return (
                  <div
                    key={item.label}
                    style={{
                      padding: 12,
                      borderRadius: 10,
                      border: '1px solid var(--border)',
                      background: 'var(--bg-subtle)',
                      color: 'var(--text-main)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                      <span style={{ fontSize: 12.5, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Icon size={15} color={item.color} /> {item.label}
                      </span>
                      <span style={{ fontSize: 12.5, fontWeight: 800 }}>
                        {item.count}/{metrics.hadirCount} ({p}%)
                      </span>
                    </div>
                    <div className="progress-track">
                      <div className="progress-fill" style={{ width: `${p}%`, background: item.color }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Monitor 4 Desk Petugas */}
          <div className="card card-pad">
            <h3 className="card-title" style={{ marginBottom: 10 }}>
              Pembagian & Progres 4 Desk Petugas Bidang Linmas
            </h3>
            <div className="grid grid-2">
              {deskSummaries.map((d) => (
                <div
                  key={d.deskNo}
                  style={{ padding: 11, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg-subtle)' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: 13.5, color: 'var(--text-main)' }}>DESK {d.deskNo}</strong>
                    <span className="badge" style={{ background: 'var(--blue-bg)', color: '#3b82f6' }}>
                      {d.drafDone}/{d.total} Draf Selesai
                    </span>
                  </div>
                  <div style={{ fontSize: 11.5, color: '#10b981', fontWeight: 600, marginTop: 2 }}>
                    Petugas: {d.officerNames.length ? d.officerNames.join(', ') : `Petugas Desk ${d.deskNo}`}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                    Kecamatan: <strong>{d.kecNames.join(', ') || '-'}</strong>
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                    Hadir: <strong>{d.hadir}/{d.total}</strong> • Sedang Proses: <strong>{d.sedang}</strong> • PDF Terverifikasi: <strong>{d.verified}</strong>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Map Card */}
        <div className="card card-pad" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h3 className="card-title">
                <MapPin size={17} color="#059669" /> Peta Progres 29 Kecamatan
              </h3>
              {selectedKecId && (
                <button type="button" className="btn btn-sm" onClick={() => setSelectedKecId('')}>
                  Reset Filter Kecamatan
                </button>
              )}
            </div>
            <p style={{ fontSize: 12, color: '#64748b', marginBottom: 10 }}>
              Klik kecamatan pada peta untuk menyaring daftar hadir & progres desa/kelurahan di bawah.
            </p>
            <TangerangSvgMap
              kecamatanList={state.kecamatan}
              villages={state.villages}
              selectedWilayahId={selectedWilayahNum}
              selectedKecamatanId={selectedKecId}
              onSelectKecamatan={(id) => setSelectedKecId(id)}
              theme={theme}
            />
          </div>
        </div>
      </div>

      {/* Monitoring Lists & Filters */}
      <div className="card">
        <div className="card-header">
          <div className="tab-bar" style={{ borderBottom: 'none', paddingBottom: 0 }}>
            <button
              type="button"
              className={`tab-btn ${monitorTab === 'belum_hadir' ? 'active' : ''}`}
              onClick={() => setMonitorTab('belum_hadir')}
            >
              <UserX size={15} /> Belum Hadir ({metrics.belumHadirCount})
            </button>
            <button
              type="button"
              className={`tab-btn ${monitorTab === 'kurang_berkas' ? 'active' : ''}`}
              onClick={() => setMonitorTab('kurang_berkas')}
            >
              <ClipboardCheck size={15} /> Kurang Kelengkapan ({metrics.kurangBerkasList.length})
            </button>
            <button
              type="button"
              className={`tab-btn ${monitorTab === 'semua' ? 'active' : ''}`}
              onClick={() => setMonitorTab('semua')}
            >
              <FileText size={15} /> Semua Desa & Progres ({metrics.total})
            </button>
            <button
              type="button"
              className={`tab-btn ${monitorTab === 'kasi_desk' ? 'active' : ''}`}
              onClick={() => setMonitorTab('kasi_desk')}
            >
              <Building2 size={15} /> Kasi Trantib Kec. ({metrics.kasiHadir}/{metrics.totalKec})
            </button>
          </div>

          {monitorTab === 'belum_hadir' && metrics.belumHadirCount > 0 && (
            <button type="button" className="btn btn-amber btn-sm no-print" onClick={handleCopyBelumHadirWa}>
              {copiedWa ? <Check size={14} /> : <Copy size={14} />}
              {copiedWa ? 'Tersalin untuk WA!' : 'Salin Daftar Belum Hadir (WA)'}
            </button>
          )}
        </div>

        <div className="card-pad">
          {monitorTab !== 'kasi_desk' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 12 }} className="no-print">
              <div style={{ flex: '1 1 240px', position: 'relative' }}>
                <Search size={15} style={{ position: 'absolute', left: 10, top: 10, color: '#94a3b8' }} />
                <input
                  className="input"
                  style={{ paddingLeft: 32 }}
                  placeholder="Cari nama desa, kelurahan, kecamatan, atau operator..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>

              <select
                className="select"
                style={{ width: 220 }}
                value={selectedKecId}
                onChange={(e) => setSelectedKecId(e.target.value)}
              >
                <option value="">Semua Kecamatan ({scopedKecamatan.length})</option>
                {scopedKecamatan.map((k) => (
                  <option key={k.id} value={k.id}>
                    Kec. {k.name}
                  </option>
                ))}
              </select>

              {monitorTab === 'semua' && (
                <select
                  className="select"
                  style={{ width: 220 }}
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="ALL">Semua Status Progres</option>
                  {(Object.keys(STATUS_META) as VillageStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {STATUS_META[st].label}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {monitorTab === 'kasi_desk' ? (
            <>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>No</th>
                      <th>Wilayah</th>
                      <th>Kecamatan</th>
                      <th>Desk</th>
                      <th>Kehadiran Kasi Trantib</th>
                      <th>Nama Kasi Trantib</th>
                      <th>Jam Hadir</th>
                      <th>Progres Desa</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedKecamatan.pagedItems.map((k, idx) => {
                      const dv = state.villages.filter((v) => v.kecamatan_id === k.id);
                      const dvHadir = dv.filter((v) => v.hadir).length;
                      const dvDraf = dv.filter((v) =>
                        ['DRAF_TERKUMPUL', 'PDF_TERKIRIM', 'REVISI_PDF', 'TERVERIFIKASI'].includes(v.status)
                      ).length;
                      return (
                        <tr key={k.id}>
                          <td>{pagedKecamatan.startIndex + idx}</td>
                          <td>Wilayah {k.wilayah_id}</td>
                          <td><strong>{k.name}</strong></td>
                          <td><span className="badge" style={{ background: 'var(--blue-bg)', color: '#3b82f6' }}>Desk {k.desk_number}</span></td>
                          <td>
                            {k.kasi_trantib_hadir ? (
                              <span className="check-pill ok">Hadir</span>
                            ) : (
                              <span className="check-pill no">Belum Hadir</span>
                            )}
                          </td>
                          <td>{k.kasi_trantib_name || '-'}</td>
                          <td>{k.kasi_trantib_checkin_at || '-'}</td>
                          <td>
                            Hadir <strong>{dvHadir}/{dv.length}</strong> • Draf <strong>{dvDraf}/{dv.length}</strong>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <PaginationBar
                totalItems={scopedKecamatan.length}
                pageSize={pageSize}
                currentPage={pagedKecamatan.safePage}
                onPageSizeChange={setPageSize}
                onPageChange={setCurrentPage}
              />
            </>
          ) : (
            <>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>No</th>
                      <th>Kecamatan</th>
                      <th>Desa / Kelurahan</th>
                      <th>Desk</th>
                      <th>Kehadiran & Operator</th>
                      <th>Kelengkapan Dibawa</th>
                      <th>Status Progres</th>
                      <th>Data Anggota</th>
                      <th>Detail</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedVillages.pagedItems.length === 0 ? (
                      <tr>
                        <td colSpan={9} style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>
                          {monitorTab === 'belum_hadir'
                            ? 'Seluruh desa/kelurahan pada cakupan ini sudah hadir!'
                            : 'Tidak ada data yang sesuai filter.'}
                        </td>
                      </tr>
                    ) : (
                      pagedVillages.pagedItems.map((v, idx) => {
                        const sm = STATUS_META[v.status];
                        const missing = missingKelengkapanLabels(v);
                        return (
                          <tr key={v.id}>
                            <td>{pagedVillages.startIndex + idx}</td>
                            <td>
                              <div style={{ fontWeight: 700 }}>{v.kecamatan_name}</div>
                              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Wilayah {v.wilayah_id}</div>
                            </td>
                            <td>
                              <div style={{ fontWeight: 700 }}>{v.jenis} {v.name}</div>
                            </td>
                            <td>
                              <span className="badge" style={{ background: 'var(--bg-subtle)', color: 'var(--text-secondary)', borderColor: 'var(--border)' }}>
                                Desk {v.desk_assigned}
                              </span>
                            </td>
                            <td>
                              {v.hadir ? (
                                <div>
                                  <span className="check-pill ok">Hadir</span>
                                  <div style={{ fontSize: 12, fontWeight: 600, marginTop: 2 }}>{v.operator_name || '-'}</div>
                                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{v.checkin_at}</div>
                                </div>
                              ) : (
                                <span className="check-pill no">Belum Hadir</span>
                              )}
                            </td>
                            <td>
                              {!v.hadir ? (
                                <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>-</span>
                              ) : (
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                  <span className={`check-pill ${v.bawa_laptop ? 'ok' : 'no'}`}>Laptop</span>
                                  <span className={`check-pill ${v.bawa_sk_terakhir ? 'ok' : 'no'}`}>SK Lama</span>
                                  <span className={`check-pill ${v.bawa_fc_ktp ? 'ok' : 'no'}`}>FC KTP</span>
                                  <span className={`check-pill ${v.bawa_fc_aslinmas ? 'ok' : 'no'}`}>ASLINMAS</span>
                                  {missing.length > 0 && (
                                    <div style={{ width: '100%', fontSize: 11, color: '#f59e0b', marginTop: 2 }}>
                                      Kurang: {missing.join(', ')}
                                    </div>
                                  )}
                                </div>
                              )}
                            </td>
                            <td>
                              <span
                                className="badge"
                                style={{ background: sm.bg, color: sm.color, borderColor: sm.border }}
                              >
                                {sm.label}
                              </span>
                              {v.draf_awal_dibagikan && (
                                <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 3 }}>
                                  Draf awal: Sudah dibagi
                                </div>
                              )}
                            </td>
                            <td>
                              {v.anggota_sk_baru > 0 || v.anggota_aslinmas > 0 ? (
                                <div style={{ fontSize: 12 }}>
                                  SK Baru: <strong>{v.anggota_sk_baru}</strong>
                                  <br />
                                  ASLINMAS: <strong style={{ color: '#10b981' }}>{v.anggota_aslinmas}</strong>
                                </div>
                              ) : (
                                <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>-</span>
                              )}
                            </td>
                            <td>
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() => setDetailVillage(v)}
                              >
                                Rincian
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              <PaginationBar
                totalItems={filteredVillages.length}
                pageSize={pageSize}
                currentPage={pagedVillages.safePage}
                onPageSizeChange={setPageSize}
                onPageChange={setCurrentPage}
              />
            </>
          )}
        </div>
      </div>

      {/* Modal Detail Progres Desa */}
      {detailVillage && (
        <div className="modal-backdrop" onClick={() => setDetailVillage(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="card-header">
              <div className="card-title">
                Rincian Progres — {detailVillage.jenis} {detailVillage.name}, Kec. {detailVillage.kecamatan_name}
              </div>
              <button type="button" className="btn btn-sm" onClick={() => setDetailVillage(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="card-pad grid" style={{ gap: 12 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <span className="badge" style={{ background: STATUS_META[detailVillage.status].bg, color: STATUS_META[detailVillage.status].color }}>
                  {STATUS_META[detailVillage.status].label}
                </span>
                <span className="badge" style={{ background: 'var(--bg-subtle)', color: 'var(--text-secondary)', borderColor: 'var(--border)' }}>
                  Wilayah {detailVillage.wilayah_id} • Desk {detailVillage.desk_assigned}
                </span>
              </div>

              <div className="grid grid-2" style={{ fontSize: 13 }}>
                <div style={{ padding: 10, background: 'var(--bg-subtle)', border: '1px solid var(--border)', borderRadius: 8 }}>
                  <strong>Kehadiran & Operator</strong>
                  <div style={{ marginTop: 4 }}>Status: {detailVillage.hadir ? 'Hadir' : 'Belum Hadir'}</div>
                  <div>Nama: {detailVillage.operator_name || '-'}</div>
                  <div>Jabatan: {detailVillage.operator_jabatan || '-'}</div>
                  <div>Kontak: {detailVillage.operator_phone || '-'}</div>
                  <div>Waktu Check-in: {detailVillage.checkin_at || '-'}</div>
                </div>
                <div style={{ padding: 10, background: 'var(--bg-subtle)', border: '1px solid var(--border)', borderRadius: 8 }}>
                  <strong>Kelengkapan & Draf Awal</strong>
                  <div style={{ marginTop: 4 }}>Laptop: {detailVillage.bawa_laptop ? 'Bawa' : 'Tidak'}</div>
                  <div>SK Satlinmas Terakhir: {detailVillage.bawa_sk_terakhir ? 'Bawa' : 'Tidak'}</div>
                  <div>FC KTP Anggota: {detailVillage.bawa_fc_ktp ? 'Bawa' : 'Tidak'}</div>
                  <div>FC Kartu ASLINMAS: {detailVillage.bawa_fc_aslinmas ? 'Bawa' : 'Tidak'}</div>
                  <div>Draf Awal Dibagikan: {detailVillage.draf_awal_dibagikan ? `Ya (${detailVillage.draf_awal_at})` : 'Belum'}</div>
                </div>
              </div>

              <div style={{ padding: 10, background: 'var(--bg-subtle)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 13 }}>
                <strong>Hasil Pendampingan Desk & Rekonsiliasi Data</strong>
                <div className="grid grid-4" style={{ marginTop: 6 }}>
                  <div>SK Lama: <strong>{detailVillage.anggota_sk_lama}</strong></div>
                  <div>SK Baru: <strong>{detailVillage.anggota_sk_baru}</strong></div>
                  <div>Kartu ASLINMAS: <strong style={{ color: '#10b981' }}>{detailVillage.anggota_aslinmas}</strong></div>
                  <div>Kendala NIK: <strong style={{ color: '#ef4444' }}>{detailVillage.anggota_kendala_nik}</strong></div>
                </div>
                <div style={{ marginTop: 6 }}>Petugas Pendamping: {detailVillage.desk_petugas_name || '-'}</div>
                <div>Waktu Draf Terkumpul: {detailVillage.draf_dikumpulkan_at || '-'}</div>
                {detailVillage.rekon_notes && <div>Catatan Desk: {detailVillage.rekon_notes}</div>}
              </div>

              <div style={{ padding: 10, background: 'var(--bg-subtle)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 13 }}>
                <strong>Dokumen SK Final (PDF) & Verifikasi PIC</strong>
                <div style={{ marginTop: 4 }}>Nomor SK Final: {detailVillage.nomor_sk_final || '-'}</div>
                <div>Tanggal SK: {detailVillage.tanggal_sk_final || '-'}</div>
                <div>Diunggah Terbaru: {detailVillage.pdf_uploaded_at || 'Belum diunggah'}</div>
                <div>Verifikasi TTD Kades/Lurah: {detailVillage.verif_ttd_kades ? 'Sah' : 'Belum'} • Stempel: {detailVillage.verif_stempel ? 'Sah' : 'Belum'}</div>
                {detailVillage.verif_notes && (
                  <div style={{ marginTop: 4, color: '#c2410c' }}>Catatan Verifikasi PIC: {detailVillage.verif_notes}</div>
                )}
                {(() => {
                  const history = (state.pdfSubmissions || [])
                    .filter((p) => p.village_id === detailVillage.id)
                    .sort((a, b) => a.version_number - b.version_number);
                  if (history.length > 0) {
                    return (
                      <div style={{ marginTop: 8 }}>
                        <div style={{ fontWeight: 700, fontSize: 12, marginBottom: 4 }}>
                          Riwayat File Terkirim ({history.length} versi):
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                          {history.map((item) => (
                            <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '5px 8px', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 6, fontSize: 12 }}>
                              <div>
                                <strong>{item.label}</strong> • {item.file_name} ({item.uploaded_at})
                                {item.revision_note ? ` — "${item.revision_note}"` : ''}
                              </div>
                              <a href={item.file_url} target="_blank" rel="noreferrer" className="btn btn-sm">
                                <ExternalLink size={12} /> Buka
                              </a>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  }
                  return detailVillage.pdf_final_url ? (
                    <div style={{ marginTop: 8 }}>
                      <a
                        href={detailVillage.pdf_final_url}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-sm btn-primary"
                      >
                        <ExternalLink size={14} /> Lihat Dokumen PDF Final
                      </a>
                    </div>
                  ) : null;
                })()}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
