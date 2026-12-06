import React, { useState } from 'react';
import { Printer, X } from 'lucide-react';
import { TangerangShieldLogo } from './EmblemLogo';
import {
  countKelengkapan,
  formatMarginsLabel,
  formatWilayahDateIndo,
  getDocumentMarginsCm,
  isValidImageDataUrl,
} from '../utils/exportHelpers';
import { STATUS_META, type PublicAppState, type VillageRecord } from '../types';

export type PrintDocKind = 'daftar_hadir' | 'rekap_progres' | 'riwayat_pdf';

interface PrintReportViewProps {
  state: PublicAppState;
  wilayahFilter: string;
  kind: PrintDocKind;
  onClose: () => void;
}

export const PrintReportView: React.FC<PrintReportViewProps> = ({
  state,
  wilayahFilter,
  kind,
  onClose,
}) => {
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const wilayahNum = wilayahFilter === 'ALL' ? null : Number(wilayahFilter);
  const wilayahObj = wilayahNum ? state.wilayah.find((w) => w.id === wilayahNum) : null;

  const villages: VillageRecord[] = state.villages.filter(
    (v) => !wilayahNum || v.wilayah_id === wilayahNum
  );
  const kecamatans = state.kecamatan.filter((k) => !wilayahNum || k.wilayah_id === wilayahNum);

  const titleMap: Record<PrintDocKind, string> = {
    daftar_hadir: 'DAFTAR HADIR & KELENGKAPAN PESERTA RAKOR SATLINMAS',
    rekap_progres: 'REKAPITULASI PROGRES PEMUTAKHIRAN & REKONSILIASI DATA SATLINMAS',
    riwayat_pdf: 'RIWAYAT PENGIRIMAN & REVISI SK FINAL SATLINMAS (PDF)',
  };

  const pangkatLines = String(state.settings.pimpinan_pangkat_nip || '')
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const margins = getDocumentMarginsCm(state.settings);
  const marginLabel = formatMarginsLabel(margins);

  return (
    <div style={{ background: '#e2e8f0', minHeight: '100vh', padding: '16px 24px', color: '#000000' }}>
      <style>{`@media print { @page { size: A4 ${orientation}; margin: ${margins.top}cm ${margins.right}cm ${margins.bottom}cm ${margins.left}cm; } }`}</style>

      <div
        className="no-print"
        style={{
          maxWidth: '297mm',
          margin: '0 auto 14px auto',
          background: '#ffffff',
          color: '#0f172a',
          padding: '12px 16px',
          borderRadius: 10,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
          border: '1px solid #cbd5e1',
        }}
      >
        <div>
          <strong style={{ fontSize: 15 }}>Pratinjau Cetak Resmi (A4 • Arial 11pt • Margin {marginLabel})</strong>
          <div style={{ fontSize: 12, color: '#64748b' }}>
            {titleMap[kind]} —{' '}
            {wilayahObj ? `${wilayahObj.name} (${formatWilayahDateIndo(wilayahObj)})` : 'Seluruh Wilayah (274 Desa/Kelurahan)'}
          </div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <select
            className="select"
            style={{ width: 'auto', fontSize: 12.5 }}
            value={orientation}
            onChange={(e) => setOrientation(e.target.value as 'portrait' | 'landscape')}
          >
            <option value="portrait">A4 Portrait (Tegak)</option>
            <option value="landscape">A4 Landscape (Mendatar)</option>
          </select>
          <button type="button" className="btn btn-primary" onClick={() => window.print()}>
            <Printer size={15} /> Cetak / Simpan PDF (A4, Margin {marginLabel})
          </button>
          <button type="button" className="btn" onClick={onClose}>
            <X size={15} /> Tutup Pratinjau
          </button>
        </div>
      </div>

      <div
        className={`print-sheet ${orientation === 'landscape' ? 'landscape' : ''}`}
        style={{
          padding: `${margins.top}cm ${margins.right}cm ${margins.bottom}cm ${margins.left}cm`,
        }}
      >
        {/* Kop Surat Resmi */}
        {isValidImageDataUrl(state.settings.kop_surat_data_url) ? (
          <div style={{ marginBottom: 14, borderBottom: '2px solid #000000', paddingBottom: 8 }}>
            <img
              src={state.settings.kop_surat_data_url}
              alt="Kop Surat Resmi"
              style={{ width: '100%', maxHeight: 130, objectFit: 'contain', display: 'block' }}
            />
          </div>
        ) : (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 16,
              borderBottom: '3px double #000000',
              paddingBottom: 10,
              marginBottom: 14,
              fontFamily: 'Arial, Helvetica, sans-serif',
            }}
          >
            {isValidImageDataUrl(state.settings.app_logo_data_url) ? (
              <img
                src={state.settings.app_logo_data_url}
                alt="Logo"
                style={{ width: 58, height: 58, objectFit: 'contain' }}
              />
            ) : (
              <TangerangShieldLogo size={58} />
            )}
            <div style={{ flex: 1, textAlign: 'center' }}>
              <div style={{ fontSize: '12pt', fontWeight: 700, letterSpacing: '0.04em' }}>
                PEMERINTAH KABUPATEN TANGERANG
              </div>
              <div style={{ fontSize: '14pt', fontWeight: 900, letterSpacing: '0.03em' }}>
                SATUAN POLISI PAMONG PRAJA
              </div>
              <div style={{ fontSize: '11pt' }}>
                Jl. M. Atik Soeardi No. 28 Tigaraksa, Tangerang, Banten 15720 • satpolpp.tangerangkab.go.id
              </div>
            </div>
          </div>
        )}

        <div style={{ textAlign: 'center', marginBottom: 14, fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '11pt' }}>
          <div style={{ fontWeight: 700, textDecoration: 'underline' }}>{titleMap[kind]}</div>
          <div style={{ marginTop: 3 }}>{state.settings.event_title}</div>
          <div style={{ marginTop: 2 }}>
            {wilayahObj
              ? `${wilayahObj.name} • ${formatWilayahDateIndo(wilayahObj)} • ${wilayahObj.venue}`
              : 'Seluruh Wilayah I s.d. V (7 s.d. 11 Desember 2026) — Kabupaten Tangerang'}
          </div>
          {state.settings.surat_nomor && (
            <div>Dasar Surat Nomor: {state.settings.surat_nomor}</div>
          )}
        </div>

        {kind === 'riwayat_pdf' ? (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '11pt' }}>
            <thead>
              <tr>
                <th style={{ border: '1px solid #000000', padding: 4 }}>No</th>
                <th style={{ border: '1px solid #000000', padding: 4 }}>Kecamatan</th>
                <th style={{ border: '1px solid #000000', padding: 4 }}>Desa / Kel.</th>
                <th style={{ border: '1px solid #000000', padding: 4 }}>Versi</th>
                <th style={{ border: '1px solid #000000', padding: 4 }}>Nomor / Tgl SK</th>
                <th style={{ border: '1px solid #000000', padding: 4 }}>Nama File & Waktu</th>
              </tr>
            </thead>
            <tbody>
              {(state.pdfSubmissions || [])
                .filter((p) => !wilayahNum || p.wilayah_id === wilayahNum)
                .map((p, idx) => (
                  <tr key={p.id}>
                    <td style={{ border: '1px solid #334155', padding: 4, textAlign: 'center' }}>{idx + 1}</td>
                    <td style={{ border: '1px solid #334155', padding: 4 }}>{p.kecamatan_name}</td>
                    <td style={{ border: '1px solid #334155', padding: 4 }}>{p.village_name}</td>
                    <td style={{ border: '1px solid #334155', padding: 4, textAlign: 'center' }}>{p.label}</td>
                    <td style={{ border: '1px solid #334155', padding: 4 }}>
                      {p.nomor_sk || '-'} {p.tanggal_sk ? `(${p.tanggal_sk})` : ''}
                    </td>
                    <td style={{ border: '1px solid #334155', padding: 4, wordBreak: 'break-word' }}>
                      {p.file_name}
                      <br />
                      {p.uploaded_at}
                      {p.revision_note ? ` | ${p.revision_note}` : ''}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        ) : (
          <>
            {kind === 'daftar_hadir' && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontWeight: 700, marginBottom: 6 }}>A. Kehadiran Kasi Trantib Kecamatan</div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '11pt' }}>
                  <thead>
                    <tr>
                      <th style={{ border: '1px solid #000000', padding: 4 }}>No</th>
                      <th style={{ border: '1px solid #000000', padding: 4 }}>Kecamatan</th>
                      <th style={{ border: '1px solid #000000', padding: 4 }}>Desk</th>
                      <th style={{ border: '1px solid #000000', padding: 4 }}>Status</th>
                      <th style={{ border: '1px solid #000000', padding: 4 }}>Nama & No. HP/WA</th>
                      <th style={{ border: '1px solid #000000', padding: 4 }}>Jam Hadir</th>
                    </tr>
                  </thead>
                  <tbody>
                    {kecamatans.map((k, idx) => (
                      <tr key={k.id}>
                        <td style={{ border: '1px solid #334155', padding: 4, textAlign: 'center' }}>{idx + 1}</td>
                        <td style={{ border: '1px solid #334155', padding: 4 }}>{k.name}</td>
                        <td style={{ border: '1px solid #334155', padding: 4, textAlign: 'center' }}>Desk {k.desk_number}</td>
                        <td style={{ border: '1px solid #334155', padding: 4, textAlign: 'center' }}>
                          {k.kasi_trantib_hadir ? 'Hadir' : 'Belum'}
                        </td>
                        <td style={{ border: '1px solid #334155', padding: 4 }}>
                          {k.kasi_trantib_name || '-'}
                          {k.kasi_trantib_phone ? ` (${k.kasi_trantib_phone})` : ''}
                        </td>
                        <td style={{ border: '1px solid #334155', padding: 4 }}>
                          {k.kasi_trantib_checkin_at ? k.kasi_trantib_checkin_at.slice(11, 16) : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div style={{ fontWeight: 700, marginBottom: 6 }}>
              {kind === 'daftar_hadir'
                ? 'B. Daftar Hadir & Kelengkapan Operator Desa/Kelurahan'
                : 'Rekapitulasi Progres per Desa/Kelurahan'}
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '11pt' }}>
              <thead>
                <tr>
                  <th style={{ border: '1px solid #000000', padding: 4 }}>No</th>
                  <th style={{ border: '1px solid #000000', padding: 4 }}>Kecamatan</th>
                  <th style={{ border: '1px solid #000000', padding: 4 }}>Desa / Kelurahan</th>
                  <th style={{ border: '1px solid #000000', padding: 4 }}>Desk</th>
                  <th style={{ border: '1px solid #000000', padding: 4 }}>Hadir & Operator</th>
                  <th style={{ border: '1px solid #000000', padding: 4 }}>Berkas</th>
                  <th style={{ border: '1px solid #000000', padding: 4 }}>Status</th>
                  <th style={{ border: '1px solid #000000', padding: 4 }}>SK Baru / ASLINMAS</th>
                </tr>
              </thead>
              <tbody>
                {villages.map((v, idx) => (
                  <tr key={v.id}>
                    <td style={{ border: '1px solid #334155', padding: 4, textAlign: 'center' }}>{idx + 1}</td>
                    <td style={{ border: '1px solid #334155', padding: 4 }}>{v.kecamatan_name}</td>
                    <td style={{ border: '1px solid #334155', padding: 4 }}>
                      {v.jenis} {v.name}
                    </td>
                    <td style={{ border: '1px solid #334155', padding: 4, textAlign: 'center' }}>{v.desk_assigned}</td>
                    <td style={{ border: '1px solid #334155', padding: 4 }}>
                      {v.hadir ? 'Hadir' : 'Belum'}
                      {v.operator_name ? ` — ${v.operator_name}` : ''}
                      {v.operator_phone ? ` (${v.operator_phone})` : ''}
                    </td>
                    <td style={{ border: '1px solid #334155', padding: 4, textAlign: 'center' }}>
                      {v.hadir ? `${countKelengkapan(v)}/4` : '-'}
                    </td>
                    <td style={{ border: '1px solid #334155', padding: 4 }}>{STATUS_META[v.status].shortLabel}</td>
                    <td style={{ border: '1px solid #334155', padding: 4, textAlign: 'center' }}>
                      {v.anggota_sk_baru} / {v.anggota_aslinmas}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 28, fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '11pt', breakInside: 'avoid' }}>
          <div style={{ textAlign: 'center', minWidth: 260 }}>
            <div>
              Tigaraksa,{' '}
              {new Date().toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </div>
            <div style={{ fontWeight: 700, marginTop: 2 }}>
              {state.settings.pimpinan_jabatan || 'Kepala Satuan Polisi Pamong Praja Kabupaten Tangerang'}
            </div>
            <div style={{ height: 60 }} />
            <div style={{ fontWeight: 700, textDecoration: 'underline' }}>
              {state.settings.pimpinan_name || 'AJI JANUARDHI NUROGO, S.E., M.M.'}
            </div>
            {pangkatLines.map((line, i) => (
              <div key={i}>{line}</div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

