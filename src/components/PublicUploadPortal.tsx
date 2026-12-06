import React, { useMemo, useState } from 'react';
import {
  UploadCloud,
  CheckCircle2,
  AlertTriangle,
  FileCheck2,
  Phone,
  History,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { api, fileToBase64 } from '../services/api';
import { formatDeadlineIndo } from '../utils/exportHelpers';
import type { PublicAppState } from '../types';

interface PublicUploadPortalProps {
  state: PublicAppState;
  onUploaded: () => Promise<void> | void;
}

export const PublicUploadPortal: React.FC<PublicUploadPortalProps> = ({ state, onUploaded }) => {
  const [kecamatanId, setKecamatanId] = useState<string>('');
  const [villageId, setVillageId] = useState<string>('');
  const [wantRevision, setWantRevision] = useState<boolean>(false);
  const [uploaderName, setUploaderName] = useState<string>('');
  const [nomorSkFinal, setNomorSkFinal] = useState<string>('');
  const [tanggalSkFinal, setTanggalSkFinal] = useState<string>('');
  const [revisionNote, setRevisionNote] = useState<string>('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const sortedKecamatan = useMemo(
    () => [...state.kecamatan].sort((a, b) => a.name.localeCompare(b.name, 'id')),
    [state.kecamatan]
  );

  const villagesInKec = useMemo(
    () =>
      state.villages
        .filter((v) => v.kecamatan_id === kecamatanId)
        .sort((a, b) => a.name.localeCompare(b.name, 'id')),
    [state.villages, kecamatanId]
  );

  const selectedVillage = useMemo(
    () => state.villages.find((v) => v.id === villageId) || null,
    [state.villages, villageId]
  );

  const villageHistory = useMemo(
    () =>
      (state.pdfSubmissions || [])
        .filter((p) => p.village_id === villageId)
        .sort((a, b) => a.version_number - b.version_number),
    [state.pdfSubmissions, villageId]
  );

  const hasPreviousSubmission = Boolean(
    selectedVillage && (villageHistory.length > 0 || selectedVillage.pdf_final_url)
  );

  const nextRevisionNumber = villageHistory.length > 0 ? villageHistory.length : 1;

  const handleSelectKecamatan = (nextKecId: string) => {
    setKecamatanId(nextKecId);
    setVillageId('');
    setWantRevision(false);
    setSelectedFile(null);
    setRevisionNote('');
    setErrorMsg('');
    setSuccessMsg('');
  };

  const handleSelectVillage = (nextVillageId: string) => {
    setVillageId(nextVillageId);
    const v = state.villages.find((item) => item.id === nextVillageId);
    setWantRevision(false);
    setSelectedFile(null);
    setRevisionNote('');
    setUploaderName(v?.operator_name || '');
    setNomorSkFinal(v?.nomor_sk_final || '');
    setTanggalSkFinal(v?.tanggal_sk_final || '');
    setErrorMsg('');
    setSuccessMsg('');
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    if (!selectedVillage || !selectedFile) {
      setErrorMsg('Pilih Kecamatan, Desa/Kelurahan, dan file PDF SK Final.');
      return;
    }
    if (selectedFile.size > 15 * 1024 * 1024) {
      setErrorMsg('Ukuran file melebihi batas aman 15 MB. Silakan kompres PDF terlebih dahulu.');
      return;
    }
    const isRevision = hasPreviousSubmission;
    if (isRevision && !wantRevision) {
      setErrorMsg('Klik opsi "Unggah Revisi SK Final (PDF)" terlebih dahulu.');
      return;
    }

    setUploading(true);
    try {
      const base64Data = await fileToBase64(selectedFile);
      const res = await api.publicUploadFinalPdf({
        villageId: selectedVillage.id,
        isRevision,
        revisionNote: revisionNote.trim(),
        uploaderName: uploaderName.trim(),
        nomorSkFinal: nomorSkFinal.trim(),
        tanggalSkFinal: tanggalSkFinal.trim(),
        fileName: selectedFile.name,
        mimeType: selectedFile.type || 'application/pdf',
        base64Data,
      });
      if (!res.ok || !res.village) {
        setErrorMsg(res.error || 'Gagal mengunggah PDF.');
      } else {
        setSelectedFile(null);
        setRevisionNote('');
        setWantRevision(false);
        const verLabel = res.submission?.label || (isRevision ? `Revisi ke-${nextRevisionNumber}` : 'SK Awal');
        setSuccessMsg(
          `Berhasil! Dokumen ${verLabel} untuk ${res.village.jenis} ${res.village.name} (Kec. ${res.village.kecamatan_name}) telah tersimpan ke database & Google Drive (${res.village.pdf_final_name}).`
        );
        await onUploaded();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Terjadi kesalahan saat mengunggah.');
    } finally {
      setUploading(false);
    }
  };

  const showUploadForm = Boolean(selectedVillage && (!hasPreviousSubmission || wantRevision));

  return (
    <div style={{ maxWidth: 860, margin: '0 auto' }} className="grid">
      <div className="card card-pad">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2 style={{ fontSize: 18, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
              <UploadCloud size={22} color="#059669" />
              Portal Pengiriman SK Final Satlinmas (PDF Bertanda Tangan & Stempel)
            </h2>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
              Pilih Kecamatan dan Desa/Kelurahan Anda, lalu unggah file PDF SK Final yang sudah dicetak, ditandatangani Kepala Desa/Lurah, dan distempel resmi.
            </p>
          </div>
          <div className="badge" style={{ background: '#fef3c7', color: '#92400e', borderColor: '#fde68a' }}>
            Batas Akhir Setor PDF: {formatDeadlineIndo(state.settings.pdf_deadline)}
          </div>
        </div>

        <div className="alert alert-info" style={{ marginTop: 14 }}>
          <Phone size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>PIC Bidang Linmas:</strong> {state.settings.pic_name || 'PIC Bidang Linmas Satpol PP Kab. Tangerang'}
            {state.settings.pic_phone && (
              <span> • WhatsApp PIC: <strong>{state.settings.pic_phone}</strong></span>
            )}
          </div>
        </div>
      </div>

      {/* Step 1: Select Kecamatan & Desa/Kelurahan */}
      <div className="card card-pad">
        <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12 }}>
          1. Pilih Wilayah Desa / Kelurahan
        </h3>
        <div className="grid grid-2">
          <div>
            <label className="field-label">Kecamatan</label>
            <select
              className="select"
              value={kecamatanId}
              onChange={(e) => handleSelectKecamatan(e.target.value)}
            >
              <option value="">-- Pilih Kecamatan --</option>
              {sortedKecamatan.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="field-label">Desa / Kelurahan</label>
            <select
              className="select"
              value={villageId}
              disabled={!kecamatanId}
              onChange={(e) => handleSelectVillage(e.target.value)}
            >
              <option value="">
                {kecamatanId ? '-- Pilih Desa / Kelurahan --' : '-- Pilih Kecamatan terlebih dahulu --'}
              </option>
              {villagesInKec.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.jenis} {v.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="alert alert-danger">
          <AlertTriangle size={18} style={{ flexShrink: 0 }} />
          <div>{errorMsg}</div>
        </div>
      )}

      {successMsg && (
        <div className="alert alert-success">
          <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
          <div>{successMsg}</div>
        </div>
      )}

      {/* Existing Submission History & Revision Option */}
      {selectedVillage && hasPreviousSubmission && (
        <div className="card card-pad">
          <div className="alert alert-warning" style={{ marginBottom: 14 }}>
            <FileCheck2 size={20} style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 800, fontSize: 14 }}>
                SK Final untuk {selectedVillage.jenis} {selectedVillage.name} sudah pernah dikirim.
              </div>
              <div style={{ marginTop: 3 }}>
                Seluruh berkas sebelumnya tetap tersimpan di database Bidang Linmas. Jika terdapat pembaruan atau perbaikan dokumen, Anda dapat mengunggah versi revisi di bawah ini.
              </div>
              {selectedVillage.status === 'REVISI_PDF' && selectedVillage.verif_notes && (
                <div style={{ marginTop: 6, color: '#f97316' }}>
                  <strong>Catatan Pemeriksa (PIC):</strong> {selectedVillage.verif_notes}
                </div>
              )}
            </div>
          </div>

          {/* List all historical submissions */}
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
              <History size={16} color="#0369a1" /> Riwayat File SK Final Tersimpan ({villageHistory.length || 1} berkas)
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Versi</th>
                    <th>Nama File</th>
                    <th>Nomor / Tgl SK</th>
                    <th>Waktu Unggah</th>
                    <th>Catatan Revisi</th>
                    <th>Lihat</th>
                  </tr>
                </thead>
                <tbody>
                  {villageHistory.length > 0 ? (
                    villageHistory.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <span
                            className="badge"
                            style={{
                              background: item.version_number === 1 ? '#eff6ff' : '#f5f3ff',
                              color: item.version_number === 1 ? '#1d4ed8' : '#6d28d9',
                            }}
                          >
                            {item.label}
                          </span>
                        </td>
                        <td style={{ fontWeight: 600 }}>{item.file_name}</td>
                        <td>
                          {item.nomor_sk || '-'}
                          {item.tanggal_sk ? ` (${item.tanggal_sk})` : ''}
                        </td>
                        <td style={{ whiteSpace: 'nowrap' }}>{item.uploaded_at}</td>
                        <td>{item.revision_note || '-'}</td>
                        <td>
                          <a href={item.file_url} target="_blank" rel="noreferrer" className="btn btn-sm">
                            <ExternalLink size={13} /> Buka
                          </a>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td>
                        <span className="badge" style={{ background: '#eff6ff', color: '#1d4ed8' }}>SK Awal</span>
                      </td>
                      <td style={{ fontWeight: 600 }}>{selectedVillage.pdf_final_name}</td>
                      <td>{selectedVillage.nomor_sk_final || '-'}</td>
                      <td>{selectedVillage.pdf_uploaded_at || '-'}</td>
                      <td>-</td>
                      <td>
                        {selectedVillage.pdf_final_url && (
                          <a href={selectedVillage.pdf_final_url} target="_blank" rel="noreferrer" className="btn btn-sm">
                            <ExternalLink size={13} /> Buka
                          </a>
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className={`btn ${wantRevision ? '' : 'btn-amber'}`}
              onClick={() => setWantRevision((v) => !v)}
            >
              <RefreshCw size={15} />
              {wantRevision
                ? 'Tutup Form Unggah Revisi'
                : `Unggah Revisi SK Final (Revisi ke-${nextRevisionNumber})`}
            </button>
          </div>
        </div>
      )}

      {/* Upload Form (Shown immediately if first time, or when user selects Unggah Revisi) */}
      {showUploadForm && selectedVillage && (
        <form onSubmit={handleUploadSubmit} className="card card-pad">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
            <h3 style={{ fontSize: 15, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 7 }}>
              <FileCheck2 size={18} color="#059669" />
              {hasPreviousSubmission
                ? `2. Unggah Revisi ke-${nextRevisionNumber} — ${selectedVillage.jenis} ${selectedVillage.name}`
                : `2. Unggah File SK Final (PDF) — ${selectedVillage.jenis} ${selectedVillage.name}`}
            </h3>
            <span className="badge" style={{ background: hasPreviousSubmission ? '#fef3c7' : '#ecfdf5', color: hasPreviousSubmission ? '#92400e' : '#047857' }}>
              {hasPreviousSubmission ? `Versi Revisi ke-${nextRevisionNumber}` : 'Pengiriman Pertama (SK Awal)'}
            </span>
          </div>

          <div className="grid grid-3" style={{ marginBottom: 12 }}>
            <div>
              <label className="field-label">Nama Pengirim / Operator (Opsional)</label>
              <input
                className="input"
                placeholder="Nama operator pengirim"
                value={uploaderName}
                onChange={(e) => setUploaderName(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label">Nomor SK Kepala Desa / Lurah (Opsional)</label>
              <input
                className="input"
                placeholder="Contoh: 140/SK-12/2026"
                value={nomorSkFinal}
                onChange={(e) => setNomorSkFinal(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label">Tanggal Ditetapkan SK (Opsional)</label>
              <input
                type="date"
                className="input"
                value={tanggalSkFinal}
                onChange={(e) => setTanggalSkFinal(e.target.value)}
              />
            </div>
          </div>

          {hasPreviousSubmission && (
            <div style={{ marginBottom: 12 }}>
              <label className="field-label">Keterangan Revisi (Opsional)</label>
              <input
                className="input"
                placeholder="Misal: Perbaikan scan stempel lebih jelas / perbaikan data anggota..."
                value={revisionNote}
                onChange={(e) => setRevisionNote(e.target.value)}
              />
            </div>
          )}

          <div style={{ marginBottom: 14 }}>
            <label className="field-label">Pilih File PDF SK Final (Sudah TTD Kades/Lurah & Stempel, maks. 15 MB)</label>
            <input
              type="file"
              accept="application/pdf,.pdf"
              className="input"
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              required
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="submit" className="btn btn-emerald" disabled={uploading || !selectedFile}>
              <UploadCloud size={16} />
              {uploading
                ? 'Mengunggah...'
                : hasPreviousSubmission
                ? `Kirim Revisi ke-${nextRevisionNumber} (PDF)`
                : 'Kirim SK Final (PDF)'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
