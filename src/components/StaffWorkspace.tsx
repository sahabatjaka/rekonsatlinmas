import React, { useEffect, useMemo, useState } from 'react';
import {
  UserCheck,
  ClipboardList,
  FileCheck2,
  Search,
  Check,
  Copy,
  UploadCloud,
  ExternalLink,
  X,
  Building2,
  AlertTriangle,
  CheckCircle2,
  FileText,
  MessageCircle,
} from 'lucide-react';
import { api, fileToBase64 } from '../services/api';
import { PaginationBar, paginateList, type PageSizeOption } from './PaginationBar';
import {
  buildOperatorWaMessage,
  buildProgressWhatsAppReport,
  buildWaDirectLink,
  countKelengkapan,
  formatWilayahDateIndo,
  getDeskNumbers,
} from '../utils/exportHelpers';
import {
  STATUS_META,
  type AppUser,
  type KecamatanRecord,
  type PublicAppState,
  type VillageRecord,
} from '../types';

interface StaffWorkspaceProps {
  token: string;
  user: AppUser;
  state: PublicAppState;
  selectedWilayah: string;
  onChangeWilayah: (w: string) => void;
  onRefreshState: () => Promise<void>;
}

type StaffTab = 'registrasi' | 'desk' | 'verifikasi';

export const StaffWorkspace: React.FC<StaffWorkspaceProps> = ({
  token,
  user,
  state,
  selectedWilayah,
  onChangeWilayah,
  onRefreshState,
}) => {
  const deskNumbers = useMemo(
    () => getDeskNumbers(state.settings.desk_count),
    [state.settings.desk_count]
  );
  const maxDesk = deskNumbers[deskNumbers.length - 1] || 4;
  const isDeskOfficer = user.desk_number >= 1 && user.desk_number <= maxDesk;

  const defaultTab: StaffTab = isDeskOfficer ? 'desk' : 'registrasi';
  const [activeTab, setActiveTab] = useState<StaffTab>(defaultTab);
  const [searchTerm, setSearchTerm] = useState('');
  const [kecFilter, setKecFilter] = useState('');
  const [deskScope, setDeskScope] = useState<'mine' | 'all'>(isDeskOfficer ? 'mine' : 'all');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [copiedReport, setCopiedReport] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, selectedWilayah, kecFilter, deskScope, statusFilter, searchTerm]);

  // Modals
  const [checkinModalVillage, setCheckinModalVillage] = useState<VillageRecord | null>(null);
  const [kasiModalKec, setKasiModalKec] = useState<KecamatanRecord | null>(null);
  const [deskModalVillage, setDeskModalVillage] = useState<VillageRecord | null>(null);
  const [verifyModalVillage, setVerifyModalVillage] = useState<VillageRecord | null>(null);
  const [manualPdfVillage, setManualPdfVillage] = useState<VillageRecord | null>(null);

  // Form States: Check-in
  const [ciHadir, setCiHadir] = useState(true);
  const [ciOpName, setCiOpName] = useState('');
  const [ciOpPhone, setCiOpPhone] = useState('');
  const [ciOpJabatan, setCiOpJabatan] = useState('Operator Desa/Kelurahan');
  const [ciLaptop, setCiLaptop] = useState(true);
  const [ciSkLama, setCiSkLama] = useState(true);
  const [ciFcKtp, setCiFcKtp] = useState(true);
  const [ciFcAslinmas, setCiFcAslinmas] = useState(true);
  const [ciDrafAwal, setCiDrafAwal] = useState(true);
  const [ciNotes, setCiNotes] = useState('');

  // Form States: Kasi Trantib
  const [ktHadir, setKtHadir] = useState(true);
  const [ktName, setKtName] = useState('');
  const [ktPhone, setKtPhone] = useState('');
  const [ktNotes, setKtNotes] = useState('');

  // Form States: Desk
  const [dkDeskNo, setDkDeskNo] = useState(1);
  const [dkSkLama, setDkSkLama] = useState(0);
  const [dkSkBaru, setDkSkBaru] = useState(0);
  const [dkAslinmas, setDkAslinmas] = useState(0);
  const [dkKendalaNik, setDkKendalaNik] = useState(0);
  const [dkNotes, setDkNotes] = useState('');
  const [dkDraftFile, setDkDraftFile] = useState<File | null>(null);
  const [copiedGuidanceId, setCopiedGuidanceId] = useState<string>('');

  // Form States: Verification & Manual Upload
  const [vfTtd, setVfTtd] = useState(false);
  const [vfStempel, setVfStempel] = useState(false);
  const [vfSesuai, setVfSesuai] = useState(false);
  const [vfNotes, setVfNotes] = useState('');
  const [mpNomorSk, setMpNomorSk] = useState('');
  const [mpTanggalSk, setMpTanggalSk] = useState('');
  const [mpRevisionNote, setMpRevisionNote] = useState('');
  const [mpFile, setMpFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');

  const selectedWilayahNum = selectedWilayah === 'ALL' ? null : Number(selectedWilayah);

  const scopedKecamatan = useMemo(
    () => state.kecamatan.filter((k) => !selectedWilayahNum || k.wilayah_id === selectedWilayahNum),
    [state.kecamatan, selectedWilayahNum]
  );

  const scopedVillages = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return state.villages.filter((v) => {
      if (selectedWilayahNum && v.wilayah_id !== selectedWilayahNum) return false;
      if (kecFilter && v.kecamatan_id !== kecFilter) return false;
      if (activeTab === 'desk') {
        if (deskScope === 'mine' && isDeskOfficer && v.desk_assigned !== user.desk_number) {
          return false;
        }
        if (statusFilter !== 'ALL' && v.status !== statusFilter) return false;
      }
      if (activeTab === 'verifikasi' && statusFilter !== 'ALL' && v.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        v.kecamatan_name.toLowerCase().includes(q) ||
        v.operator_name.toLowerCase().includes(q)
      );
    });
  }, [state.villages, selectedWilayahNum, kecFilter, activeTab, deskScope, user.desk_number, statusFilter, searchTerm]);

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const pagedVillages = useMemo(
    () => paginateList(scopedVillages, pageSize, currentPage),
    [scopedVillages, pageSize, currentPage]
  );

  const handleCopyStaffWaReport = () => {
    const roleLabel =
      activeTab === 'registrasi'
        ? 'Petugas Meja Registrasi'
        : activeTab === 'desk'
        ? isDeskOfficer
          ? `Petugas Desk ${user.desk_number}`
          : 'Petugas Desk Pendampingan'
        : 'PIC Verifikasi SK Final';
    const text = buildProgressWhatsAppReport({
      state,
      roleLabel,
      actorName: user.full_name,
      selectedWilayahId: selectedWilayahNum || 'ALL',
      deskFilter: activeTab === 'desk' && deskScope === 'mine' && isDeskOfficer ? user.desk_number : 'ALL',
    });
    navigator.clipboard.writeText(text);
    setCopiedReport(true);
    setTimeout(() => setCopiedReport(false), 2500);
    showNotice('ok', 'Laporan progres siap WhatsApp berhasil disalin!');
  };

  const openCheckInModal = (v: VillageRecord) => {
    setCheckinModalVillage(v);
    setCiHadir(true);
    setCiOpName(v.operator_name || '');
    setCiOpPhone(v.operator_phone || '');
    setCiOpJabatan(v.operator_jabatan || 'Operator Desa/Kelurahan');
    setCiLaptop(v.hadir ? v.bawa_laptop : true);
    setCiSkLama(v.hadir ? v.bawa_sk_terakhir : true);
    setCiFcKtp(v.hadir ? v.bawa_fc_ktp : true);
    setCiFcAslinmas(v.hadir ? v.bawa_fc_aslinmas : true);
    setCiDrafAwal(v.hadir ? v.draf_awal_dibagikan : true);
    setCiNotes(v.kelengkapan_notes || '');
  };

  const handleSaveCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkinModalVillage) return;
    setSaving(true);
    try {
      await api.staffCheckInVillage(token, {
        villageId: checkinModalVillage.id,
        hadir: ciHadir,
        operator_name: ciOpName,
        operator_phone: ciOpPhone,
        operator_jabatan: ciOpJabatan,
        bawa_laptop: ciLaptop,
        bawa_sk_terakhir: ciSkLama,
        bawa_fc_ktp: ciFcKtp,
        bawa_fc_aslinmas: ciFcAslinmas,
        kelengkapan_notes: ciNotes,
        draf_awal_dibagikan: ciDrafAwal,
      });
      await onRefreshState();
      showNotice('ok', `Kehadiran & kelengkapan ${checkinModalVillage.jenis} ${checkinModalVillage.name} berhasil disimpan.`);
      setCheckinModalVillage(null);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal menyimpan check-in.');
    } finally {
      setSaving(false);
    }
  };

  const openKasiModal = (k: KecamatanRecord) => {
    setKasiModalKec(k);
    setKtHadir(true);
    setKtName(k.kasi_trantib_name || '');
    setKtPhone(k.kasi_trantib_phone || '');
    setKtNotes(k.kasi_trantib_notes || '');
  };

  const handleSaveKasi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kasiModalKec) return;
    setSaving(true);
    try {
      await api.staffCheckInKasiTrantib(token, {
        kecamatanId: kasiModalKec.id,
        kasi_trantib_hadir: ktHadir,
        kasi_trantib_name: ktName,
        kasi_trantib_phone: ktPhone,
        kasi_trantib_notes: ktNotes,
      });
      await onRefreshState();
      showNotice('ok', `Kehadiran Kasi Trantib Kec. ${kasiModalKec.name} berhasil disimpan.`);
      setKasiModalKec(null);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal menyimpan kehadiran Kasi Trantib.');
    } finally {
      setSaving(false);
    }
  };

  const openDeskModal = (v: VillageRecord) => {
    setDeskModalVillage(v);
    setDkDeskNo(v.desk_assigned || (user.desk_number >= 1 && user.desk_number <= 4 ? user.desk_number : 1));
    setDkSkLama(v.anggota_sk_lama || 0);
    setDkSkBaru(v.anggota_sk_baru || 0);
    setDkAslinmas(v.anggota_aslinmas || 0);
    setDkKendalaNik(v.anggota_kendala_nik || 0);
    setDkNotes(v.rekon_notes || '');
    setDkDraftFile(null);
  };

  const handleSaveDesk = async (targetStatus: 'PENDAMPINGAN_DESK' | 'DRAF_TERKUMPUL') => {
    if (!deskModalVillage) return;
    setSaving(true);
    try {
      let base64Data = '';
      let fileName = '';
      let mimeType = '';
      if (dkDraftFile) {
        if (dkDraftFile.size > 15 * 1024 * 1024) {
          throw new Error('Ukuran file draf maksimal 15 MB.');
        }
        base64Data = await fileToBase64(dkDraftFile);
        fileName = dkDraftFile.name;
        mimeType = dkDraftFile.type || 'application/octet-stream';
      }
      const res = await api.staffUpdateDeskProgress(token, {
        villageId: deskModalVillage.id,
        status: targetStatus,
        desk_assigned: dkDeskNo,
        anggota_sk_lama: dkSkLama,
        anggota_sk_baru: dkSkBaru,
        anggota_aslinmas: dkAslinmas,
        anggota_kendala_nik: dkKendalaNik,
        rekon_notes: dkNotes,
        fileName,
        mimeType,
        base64Data,
      });
      await onRefreshState();
      setDeskModalVillage(res.village);
      showNotice(
        'ok',
        targetStatus === 'DRAF_TERKUMPUL'
          ? `Draf SK ${res.village.jenis} ${res.village.name} selesai & dikumpulkan.`
          : `Status ${res.village.jenis} ${res.village.name} diperbarui ke Sedang Pendampingan.`
      );
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal memperbarui progres desk.');
    } finally {
      setSaving(false);
    }
  };

  const portalUrl = typeof window !== 'undefined' ? window.location.href.split('#')[0] : '';

  const handleCopyOperatorGuide = (v: VillageRecord, overrides?: { skBaru?: number; verifNotes?: string }) => {
    const msg = buildOperatorWaMessage(v, state.settings, portalUrl, overrides);
    navigator.clipboard.writeText(msg);
    setCopiedGuidanceId(v.id);
    setTimeout(() => setCopiedGuidanceId(''), 2500);
  };

  const openVerifyModal = (v: VillageRecord) => {
    setVerifyModalVillage(v);
    setPreviewUrl(v.pdf_final_url || '');
    setVfTtd(v.verif_ttd_kades);
    setVfStempel(v.verif_stempel);
    setVfSesuai(v.verif_sesuai_draf);
    setVfNotes(v.verif_notes || '');
  };

  const handleSaveVerification = async (decision: 'TERVERIFIKASI' | 'REVISI_PDF') => {
    if (!verifyModalVillage) return;
    if (decision === 'REVISI_PDF' && !vfNotes.trim()) {
      showNotice('err', 'Isi catatan revisi agar operator desa mengetahui bagian yang harus diperbaiki.');
      return;
    }
    setSaving(true);
    try {
      await api.staffVerifyFinalPdf(token, {
        villageId: verifyModalVillage.id,
        decision,
        verif_ttd_kades: vfTtd,
        verif_stempel: vfStempel,
        verif_sesuai_draf: vfSesuai,
        verif_notes: vfNotes,
      });
      await onRefreshState();
      showNotice('ok', `Status verifikasi ${verifyModalVillage.jenis} ${verifyModalVillage.name} diperbarui.`);
      setVerifyModalVillage(null);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal menyimpan verifikasi.');
    } finally {
      setSaving(false);
    }
  };

  const handleManualUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualPdfVillage || !mpFile) return;
    setSaving(true);
    try {
      if (mpFile.size > 15 * 1024 * 1024) throw new Error('Ukuran file PDF maksimal 15 MB.');
      const base64Data = await fileToBase64(mpFile);
      const res = await api.staffUploadFinalPdfManual(token, {
        villageId: manualPdfVillage.id,
        revisionNote: mpRevisionNote,
        nomorSkFinal: mpNomorSk,
        tanggalSkFinal: mpTanggalSk,
        fileName: mpFile.name,
        mimeType: mpFile.type || 'application/pdf',
        base64Data,
      });
      if (!res.ok) throw new Error(res.error || 'Gagal mengunggah PDF.');
      await onRefreshState();
      showNotice('ok', `PDF SK Final ${manualPdfVillage.jenis} ${manualPdfVillage.name} berhasil diunggah oleh PIC.`);
      setManualPdfVillage(null);
      setMpRevisionNote('');
      setMpFile(null);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal mengunggah PDF.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid" style={{ gap: 14 }}>
      {toast && (
        <div className={`alert ${toast.type === 'ok' ? 'alert-success' : 'alert-danger'}`}>
          {toast.type === 'ok' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
          <div>{toast.text}</div>
        </div>
      )}

      {/* Staff Toolbar & Role Info */}
      <div className="card card-pad">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#2563eb' }}>
              PANEL KERJA PETUGAS BIDANG LINMAS • {user.full_name}
              {isDeskOfficer ? ` (DESK ${user.desk_number})` : user.desk_number === 0 ? ' (MEJA REGISTRASI)' : ''}
            </div>
            <div className="tab-bar" style={{ borderBottom: 'none', paddingBottom: 0, marginTop: 8 }}>
              <button
                type="button"
                className={`tab-btn ${activeTab === 'registrasi' ? 'active' : ''}`}
                onClick={() => {
                  setActiveTab('registrasi');
                  setStatusFilter('ALL');
                }}
              >
                <UserCheck size={15} /> 1. Meja Registrasi & Kelengkapan
              </button>
              <button
                type="button"
                className={`tab-btn ${activeTab === 'desk' ? 'active' : ''}`}
                onClick={() => {
                  setActiveTab('desk');
                  setStatusFilter('ALL');
                }}
              >
                <ClipboardList size={15} /> 2. Desk Pendampingan (1–{maxDesk})
              </button>
              <button
                type="button"
                className={`tab-btn ${activeTab === 'verifikasi' ? 'active' : ''}`}
                onClick={() => {
                  setActiveTab('verifikasi');
                  setStatusFilter('PDF_TERKIRIM');
                }}
              >
                <FileCheck2 size={15} /> 3. Verifikasi SK Final PDF (PIC)
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <button
              type="button"
              className="btn btn-sm"
              style={{ background: '#16a34a', color: '#ffffff', borderColor: '#15803d' }}
              onClick={handleCopyStaffWaReport}
              title="Salin rekap laporan progres dalam format pesan WhatsApp"
            >
              {copiedReport ? <Check size={14} /> : <Copy size={14} />}
              {copiedReport ? 'Laporan Tersalin!' : 'Salin Laporan via WhatsApp'}
            </button>
            <select
              className="select"
              style={{ width: 220 }}
              value={selectedWilayah}
              onChange={(e) => {
                onChangeWilayah(e.target.value);
                setKecFilter('');
              }}
            >
              <option value="ALL">Semua Wilayah (I–V)</option>
              {state.wilayah.map((w) => (
                <option key={w.id} value={String(w.id)}>
                  {w.name} ({formatWilayahDateIndo(w)})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Kasi Trantib Quick Strip (on Registrasi Tab) */}
      {activeTab === 'registrasi' && (
        <div className="card card-pad">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
            <h3 className="card-title">
              <Building2 size={17} color="#0284c7" /> Kehadiran Kasi Trantib Kecamatan ({scopedKecamatan.filter((k) => k.kasi_trantib_hadir).length}/{scopedKecamatan.length})
            </h3>
            <span style={{ fontSize: 12, color: '#64748b' }}>Klik kecamatan untuk mencatat / memperbarui kehadiran Kasi Trantib</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {scopedKecamatan.map((k) => (
              <button
                type="button"
                key={k.id}
                onClick={() => openKasiModal(k)}
                className="btn btn-sm"
                style={{
                  background: k.kasi_trantib_hadir ? '#ecfdf5' : '#fef2f2',
                  borderColor: k.kasi_trantib_hadir ? '#6ee7b7' : '#fecaca',
                  color: k.kasi_trantib_hadir ? '#065f46' : '#991b1b',
                }}
              >
                {k.kasi_trantib_hadir ? <Check size={13} /> : null}
                Kec. {k.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Action Table */}
      <div className="card card-pad">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 12, alignItems: 'center' }}>
          <div style={{ flex: '1 1 240px', position: 'relative' }}>
            <Search size={15} style={{ position: 'absolute', left: 10, top: 10, color: '#94a3b8' }} />
            <input
              className="input"
              style={{ paddingLeft: 32 }}
              placeholder="Cari desa, kelurahan, kecamatan, atau nama operator..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <select
            className="select"
            style={{ width: 200 }}
            value={kecFilter}
            onChange={(e) => setKecFilter(e.target.value)}
          >
            <option value="">Semua Kecamatan</option>
            {scopedKecamatan.map((k) => (
              <option key={k.id} value={k.id}>
                Kec. {k.name}
              </option>
            ))}
          </select>

          {activeTab === 'desk' && isDeskOfficer && (
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                type="button"
                className={`btn btn-sm ${deskScope === 'mine' ? 'btn-primary' : ''}`}
                onClick={() => setDeskScope('mine')}
              >
                Desk Saya (Desk {user.desk_number})
              </button>
              <button
                type="button"
                className={`btn btn-sm ${deskScope === 'all' ? 'btn-primary' : ''}`}
                onClick={() => setDeskScope('all')}
              >
                Semua Desk
              </button>
            </div>
          )}

          {(activeTab === 'desk' || activeTab === 'verifikasi') && (
            <select
              className="select"
              style={{ width: 210 }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">Semua Status ({scopedVillages.length})</option>
              {activeTab === 'desk' ? (
                <>
                  <option value="HADIR">Menunggu Pendampingan (Hadir)</option>
                  <option value="PENDAMPINGAN_DESK">Sedang Pendampingan</option>
                  <option value="DRAF_TERKUMPUL">Draf SK Terkumpul</option>
                  <option value="BELUM_HADIR">Belum Hadir</option>
                </>
              ) : (
                <>
                  <option value="PDF_TERKIRIM">Menunggu Verifikasi PIC</option>
                  <option value="REVISI_PDF">Perlu Revisi PDF</option>
                  <option value="TERVERIFIKASI">Sudah Terverifikasi</option>
                  <option value="DRAF_TERKUMPUL">Draf Terkumpul (Belum Setor PDF)</option>
                </>
              )}
            </select>
          )}
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>No</th>
                <th>Kecamatan / Desk</th>
                <th>Desa / Kelurahan</th>
                <th>Operator & Kontak</th>
                <th>Kelengkapan</th>
                <th>Status & Rekap</th>
                <th>Riwayat PDF Final</th>
                <th>Aksi Petugas</th>
              </tr>
            </thead>
            <tbody>
              {pagedVillages.pagedItems.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: 20, color: 'var(--text-muted)' }}>
                    Tidak ada desa/kelurahan yang sesuai filter.
                  </td>
                </tr>
              ) : (
                pagedVillages.pagedItems.map((v, idx) => {
                  const sm = STATUS_META[v.status];
                  const kCount = countKelengkapan(v);
                  return (
                    <tr key={v.id}>
                      <td>{pagedVillages.startIndex + idx}</td>
                      <td>
                        <div style={{ fontWeight: 700 }}>{v.kecamatan_name}</div>
                        <span className="badge" style={{ background: 'var(--blue-bg)', color: '#3b82f6', marginTop: 2 }}>
                          Desk {v.desk_assigned}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 700 }}>{v.jenis} {v.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Wilayah {v.wilayah_id}</div>
                      </td>
                      <td>
                        {v.hadir ? (
                          <div>
                            <div style={{ fontWeight: 600 }}>{v.operator_name || '(Tanpa Nama)'}</div>
                            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{v.operator_phone || '-'}</div>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{v.checkin_at}</div>
                          </div>
                        ) : (
                          <span className="check-pill no">Belum Hadir</span>
                        )}
                      </td>
                      <td>
                        {v.hadir ? (
                          <div>
                            <span className={`check-pill ${kCount === 4 ? 'ok' : 'no'}`}>{kCount}/4 Berkas</span>
                            <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 3 }}>
                              Draf Awal: <strong>{v.draf_awal_dibagikan ? 'Sudah' : 'Belum'}</strong>
                            </div>
                          </div>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td>
                        <span className="badge" style={{ background: sm.bg, color: sm.color, borderColor: sm.border }}>
                          {sm.label}
                        </span>
                        {(v.anggota_sk_baru > 0 || v.anggota_aslinmas > 0) && (
                          <div style={{ fontSize: 11.5, marginTop: 3, color: 'var(--text-secondary)' }}>
                            SK Baru: <strong>{v.anggota_sk_baru}</strong> • ASLINMAS: <strong style={{ color: '#10b981' }}>{v.anggota_aslinmas}</strong>
                          </div>
                        )}
                      </td>
                      <td>
                        {(() => {
                          const subs = (state.pdfSubmissions || []).filter((p) => p.village_id === v.id);
                          if (subs.length === 0 && !v.pdf_final_url) {
                            return <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Belum kirim</span>;
                          }
                          return (
                            <div style={{ fontSize: 12 }}>
                              <div>
                                <strong>{subs.length || 1} versi</strong>{' '}
                                {subs.length > 1 ? `(${subs[subs.length - 1].label})` : '(SK Awal)'}
                              </div>
                              {v.pdf_final_url && (
                                <a
                                  href={v.pdf_final_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  style={{ fontSize: 11.5, color: '#38bdf8', display: 'inline-flex', alignItems: 'center', gap: 3, marginTop: 2 }}
                                >
                                  <ExternalLink size={12} /> PDF Terbaru
                                </a>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                          {activeTab === 'registrasi' && (
                            <button
                              type="button"
                              className={`btn btn-sm ${v.hadir ? '' : 'btn-primary'}`}
                              onClick={() => openCheckInModal(v)}
                            >
                              {v.hadir ? 'Edit Hadir/Berkas' : 'Check-In Hadir'}
                            </button>
                          )}
                          {activeTab === 'desk' && (
                            <>
                              <button
                                type="button"
                                className="btn btn-sm btn-primary"
                                onClick={() => openDeskModal(v)}
                              >
                                {v.status === 'DRAF_TERKUMPUL' ? 'Edit Desk' : 'Dampingi'}
                              </button>
                              {['DRAF_TERKUMPUL', 'REVISI_PDF'].includes(v.status) && (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-amber"
                                  onClick={() => handleCopyOperatorGuide(v)}
                                  title="Salin pesan panduan WA ke operator"
                                >
                                  {copiedGuidanceId === v.id ? <Check size={13} /> : <Copy size={13} />}
                                  {copiedGuidanceId === v.id ? 'Tersalin' : 'WA Panduan'}
                                </button>
                              )}
                            </>
                          )}
                          {activeTab === 'verifikasi' && (
                            <>
                              {v.pdf_final_url && (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-emerald"
                                  onClick={() => openVerifyModal(v)}
                                >
                                  Periksa PDF
                                </button>
                              )}
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() => {
                                  setManualPdfVillage(v);
                                  setMpNomorSk(v.nomor_sk_final || '');
                                  setMpTanggalSk(v.tanggal_sk_final || '');
                                  setMpRevisionNote('');
                                  setMpFile(null);
                                }}
                                title="Unggah manual PDF yang dikirim operator lewat WhatsApp PIC"
                              >
                                <UploadCloud size={13} /> Upload Manual
                              </button>
                            </>
                          )}
                          {(v.hadir || v.operator_phone) && (
                            <a
                              href={buildWaDirectLink(
                                v.operator_phone,
                                buildOperatorWaMessage(v, state.settings, portalUrl)
                              )}
                              target="_blank"
                              rel="noreferrer"
                              className="btn btn-sm"
                              style={{ background: '#16a34a', color: '#ffffff', borderColor: '#15803d' }}
                              title={
                                v.operator_phone
                                  ? `Hubungi ${v.operator_name || 'Operator'} (${v.operator_phone}) via WhatsApp`
                                  : 'Buka WhatsApp dengan template pesan panduan'
                              }
                            >
                              <MessageCircle size={13} /> WhatsApp
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar
          totalItems={scopedVillages.length}
          pageSize={pageSize}
          currentPage={pagedVillages.safePage}
          onPageSizeChange={setPageSize}
          onPageChange={setCurrentPage}
        />
      </div>

      {/* Modal 1: Check-In Operator & 4 Kelengkapan */}
      {checkinModalVillage && (
        <div className="modal-backdrop" onClick={() => setCheckinModalVillage(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="card-header">
              <div className="card-title">
                Check-In & Kelengkapan — {checkinModalVillage.jenis} {checkinModalVillage.name} (Kec. {checkinModalVillage.kecamatan_name})
              </div>
              <button type="button" className="btn btn-sm" onClick={() => setCheckinModalVillage(null)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveCheckIn} className="card-pad grid" style={{ gap: 12 }}>
              <div className="alert alert-info">
                <div>
                  Arahkan operator setelah registrasi ke <strong>Desk {checkinModalVillage.desk_assigned}</strong>.
                </div>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 14 }}>
                <input type="checkbox" checked={ciHadir} onChange={(e) => setCiHadir(e.target.checked)} />
                Peserta / Operator Hadir di Lokasi Kegiatan
              </label>

              {ciHadir && (
                <>
                  <div className="grid grid-3">
                    <div>
                      <label className="field-label">Nama Operator</label>
                      <input className="input" value={ciOpName} onChange={(e) => setCiOpName(e.target.value)} placeholder="Nama lengkap operator" required />
                    </div>
                    <div>
                      <label className="field-label">No. HP / WhatsApp</label>
                      <input className="input" value={ciOpPhone} onChange={(e) => setCiOpPhone(e.target.value)} placeholder="08xxxxxxxxxx" />
                    </div>
                    <div>
                      <label className="field-label">Jabatan</label>
                      <input className="input" value={ciOpJabatan} onChange={(e) => setCiOpJabatan(e.target.value)} />
                    </div>
                  </div>

                  <div style={{ padding: 12, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg-subtle)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <strong style={{ fontSize: 13 }}>Kelengkapan Wajib yang Dibawa (4 Item)</strong>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => {
                          setCiLaptop(true);
                          setCiSkLama(true);
                          setCiFcKtp(true);
                          setCiFcAslinmas(true);
                        }}
                      >
                        Centang Semua 4/4
                      </button>
                    </div>
                    <div className="grid grid-2" style={{ gap: 8, fontSize: 13 }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <input type="checkbox" checked={ciLaptop} onChange={(e) => setCiLaptop(e.target.checked)} /> Laptop
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <input type="checkbox" checked={ciSkLama} onChange={(e) => setCiSkLama(e.target.checked)} /> SK Satlinmas Terakhir
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <input type="checkbox" checked={ciFcKtp} onChange={(e) => setCiFcKtp(e.target.checked)} /> Fotokopi KTP Anggota Satlinmas
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <input type="checkbox" checked={ciFcAslinmas} onChange={(e) => setCiFcAslinmas(e.target.checked)} /> Fotokopi Kartu ASLINMAS
                      </label>
                    </div>
                  </div>

                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 13.5, color: '#3b82f6' }}>
                    <input type="checkbox" checked={ciDrafAwal} onChange={(e) => setCiDrafAwal(e.target.checked)} />
                    Draf SK Awal dari Bidang Linmas Sudah Dibagikan ke Operator
                  </label>

                  <div>
                    <label className="field-label">Catatan Kelengkapan (opsional jika berkas kurang)</label>
                    <input className="input" value={ciNotes} onChange={(e) => setCiNotes(e.target.value)} placeholder="Misal: KTP kurang 2 anggota, menyusul saat di Desk" />
                  </div>
                </>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setCheckinModalVillage(null)}>Batal</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Menyimpan...' : 'Simpan Kehadiran & Kelengkapan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Kasi Trantib Kecamatan */}
      {kasiModalKec && (
        <div className="modal-backdrop" onClick={() => setKasiModalKec(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="card-header">
              <div className="card-title">Kehadiran Kasi Trantib — Kec. {kasiModalKec.name}</div>
              <button type="button" className="btn btn-sm" onClick={() => setKasiModalKec(null)}><X size={16} /></button>
            </div>
            <form onSubmit={handleSaveKasi} className="card-pad grid" style={{ gap: 12 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                <input type="checkbox" checked={ktHadir} onChange={(e) => setKtHadir(e.target.checked)} />
                Kasi Trantib / Perwakilan Kecamatan Hadir
              </label>
              {ktHadir && (
                <div className="grid grid-2">
                  <div>
                    <label className="field-label">Nama Kasi Trantib</label>
                    <input className="input" value={ktName} onChange={(e) => setKtName(e.target.value)} required />
                  </div>
                  <div>
                    <label className="field-label">No. HP / WA</label>
                    <input className="input" value={ktPhone} onChange={(e) => setKtPhone(e.target.value)} />
                  </div>
                </div>
              )}
              <div>
                <label className="field-label">Catatan</label>
                <input className="input" value={ktNotes} onChange={(e) => setKtNotes(e.target.value)} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setKasiModalKec(null)}>Batal</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 3: Pendampingan Desk & Pengumpulan Draf SK */}
      {deskModalVillage && (
        <div className="modal-backdrop" onClick={() => setDeskModalVillage(null)}>
          <div className="modal-box wide" onClick={(e) => e.stopPropagation()}>
            <div className="card-header">
              <div className="card-title">
                Pendampingan Desk — {deskModalVillage.jenis} {deskModalVillage.name} (Kec. {deskModalVillage.kecamatan_name})
              </div>
              <button type="button" className="btn btn-sm" onClick={() => setDeskModalVillage(null)}><X size={16} /></button>
            </div>
            <div className="card-pad grid" style={{ gap: 12 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between', padding: 10, borderRadius: 8, background: 'var(--bg-subtle)', border: '1px solid var(--border)' }}>
                <div style={{ fontSize: 13 }}>
                  Operator: <strong>{deskModalVillage.operator_name || '-'}</strong> ({deskModalVillage.operator_phone || '-'}) •{' '}
                  Kelengkapan: <strong>{countKelengkapan(deskModalVillage)}/4</strong>
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  Wilayah {deskModalVillage.wilayah_id} • Desk {deskModalVillage.desk_assigned}
                </div>
              </div>

              <div className="grid grid-5">
                <div>
                  <label className="field-label">Desk Penanganan</label>
                  <select className="select" value={dkDeskNo} onChange={(e) => setDkDeskNo(Number(e.target.value))}>
                    {deskNumbers.map((n) => <option key={n} value={n}>Desk {n}</option>)}
                  </select>
                </div>
                <div>
                  <label className="field-label">Anggota SK Lama</label>
                  <input type="number" min={0} className="input" value={dkSkLama} onChange={(e) => setDkSkLama(Number(e.target.value))} />
                </div>
                <div>
                  <label className="field-label">Anggota SK Baru</label>
                  <input type="number" min={0} className="input" value={dkSkBaru} onChange={(e) => setDkSkBaru(Number(e.target.value))} />
                </div>
                <div>
                  <label className="field-label">Kartu ASLINMAS</label>
                  <input type="number" min={0} className="input" value={dkAslinmas} onChange={(e) => setDkAslinmas(Number(e.target.value))} />
                </div>
                <div>
                  <label className="field-label">Kendala NIK/KTP</label>
                  <input type="number" min={0} className="input" value={dkKendalaNik} onChange={(e) => setDkKendalaNik(Number(e.target.value))} />
                </div>
              </div>

              <div>
                <label className="field-label">Catatan Pendampingan / Rekonsiliasi Data</label>
                <textarea className="textarea" rows={2} value={dkNotes} onChange={(e) => setDkNotes(e.target.value)} placeholder="Misal: 3 anggota diganti karena meninggal/pindah; data NIK sudah diverifikasi..." />
              </div>

              <div>
                <label className="field-label">
                  Unggah Softcopy Draf SK Hasil Pendampingan (Opsional .docx / .pdf sebagai arsip di Google Drive)
                </label>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  className="input"
                  onChange={(e) => setDkDraftFile(e.target.files?.[0] || null)}
                />
                {deskModalVillage.draf_file_url && (
                  <div style={{ marginTop: 4, fontSize: 12 }}>
                    Arsip Draf saat ini:{' '}
                    <a href={deskModalVillage.draf_file_url} target="_blank" rel="noreferrer">
                      {deskModalVillage.draf_file_name}
                    </a>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, paddingTop: 8, borderTop: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <a
                    href={buildWaDirectLink(
                      deskModalVillage.operator_phone,
                      buildOperatorWaMessage(deskModalVillage, state.settings, portalUrl, { skBaru: dkSkBaru, forceMode: 'panduan' })
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="btn"
                    style={{ background: '#16a34a', color: '#ffffff', borderColor: '#15803d' }}
                  >
                    <MessageCircle size={15} /> Hubungi via WhatsApp
                  </a>
                  <button
                    type="button"
                    className="btn btn-amber"
                    onClick={() => handleCopyOperatorGuide(deskModalVillage, { skBaru: dkSkBaru })}
                  >
                    {copiedGuidanceId === deskModalVillage.id ? <Check size={15} /> : <Copy size={15} />}
                    {copiedGuidanceId === deskModalVillage.id ? 'Tersalin!' : 'Salin Pesan WA'}
                  </button>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn"
                    disabled={saving}
                    onClick={() => handleSaveDesk('PENDAMPINGAN_DESK')}
                  >
                    Simpan (Sedang Pendampingan)
                  </button>
                  <button
                    type="button"
                    className="btn btn-emerald"
                    disabled={saving}
                    onClick={() => handleSaveDesk('DRAF_TERKUMPUL')}
                  >
                    <FileText size={15} /> Draf Sesuai & Dikumpulkan
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal 4: Verifikasi SK Final PDF (PIC) */}
      {verifyModalVillage && (
        <div className="modal-backdrop" onClick={() => setVerifyModalVillage(null)}>
          <div className="modal-box wide" onClick={(e) => e.stopPropagation()}>
            <div className="card-header">
              <div className="card-title">
                Verifikasi SK Final (PDF) — {verifyModalVillage.jenis} {verifyModalVillage.name} (Kec. {verifyModalVillage.kecamatan_name})
              </div>
              <button type="button" className="btn btn-sm" onClick={() => setVerifyModalVillage(null)}><X size={16} /></button>
            </div>
            <div className="card-pad grid" style={{ gap: 12 }}>
              {(() => {
                const subs = (state.pdfSubmissions || [])
                  .filter((p) => p.village_id === verifyModalVillage.id)
                  .sort((a, b) => b.version_number - a.version_number);
                if (subs.length === 0) return null;
                return (
                  <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-subtle)', border: '1px solid var(--border)' }}>
                    <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>
                      Riwayat Unggahan ({subs.length} versi tersimpan — klik untuk pratinjau):
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {subs.map((item) => (
                        <button
                          type="button"
                          key={item.id}
                          className={`btn btn-sm ${previewUrl === item.file_url ? 'btn-primary' : ''}`}
                          onClick={() => setPreviewUrl(item.file_url)}
                        >
                          {item.label} ({item.uploaded_at})
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()}

              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontSize: 13 }}>
                <div>
                  File Terbaru: <strong>{verifyModalVillage.pdf_final_name}</strong> • Diunggah: {verifyModalVillage.pdf_uploaded_at} ({verifyModalVillage.pdf_upload_source})
                </div>
                {(previewUrl || verifyModalVillage.pdf_final_url) && (
                  <a href={previewUrl || verifyModalVillage.pdf_final_url} target="_blank" rel="noreferrer" className="btn btn-sm">
                    <ExternalLink size={14} /> Buka di Tab Baru
                  </a>
                )}
              </div>

              {(previewUrl || verifyModalVillage.pdf_final_url) && (
                <iframe
                  title="Pratinjau PDF SK Final"
                  src={previewUrl || verifyModalVillage.pdf_final_url}
                  style={{ width: '100%', height: 360, border: '1px solid var(--border)', borderRadius: 8, background: 'var(--bg-subtle)' }}
                />
              )}

              <div style={{ padding: 12, borderRadius: 8, background: 'var(--bg-subtle)', border: '1px solid var(--border)' }}>
                <strong style={{ fontSize: 13 }}>Checklist Validasi PIC Bidang Linmas:</strong>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 8, fontSize: 13 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <input type="checkbox" checked={vfTtd} onChange={(e) => setVfTtd(e.target.checked)} /> Ada TTD Kepala Desa / Lurah
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <input type="checkbox" checked={vfStempel} onChange={(e) => setVfStempel(e.target.checked)} /> Ada Stempel Resmi
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <input type="checkbox" checked={vfSesuai} onChange={(e) => setVfSesuai(e.target.checked)} /> Data Anggota Sesuai Draf Terkumpul ({verifyModalVillage.anggota_sk_baru} Org)
                  </label>
                </div>
              </div>

              <div>
                <label className="field-label">Catatan Verifikasi / Alasan Revisi</label>
                <textarea className="textarea" rows={2} value={vfNotes} onChange={(e) => setVfNotes(e.target.value)} placeholder="Isi catatan jika sah atau alasan perbaikan jika dikembalikan untuk revisi..." />
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
                <a
                  href={buildWaDirectLink(
                    verifyModalVillage.operator_phone,
                    buildOperatorWaMessage(verifyModalVillage, state.settings, portalUrl, {
                      verifNotes: vfNotes,
                      forceMode: vfNotes.trim() && (!vfTtd || !vfStempel) ? 'revisi' : verifyModalVillage.status === 'TERVERIFIKASI' ? 'terverifikasi' : undefined,
                    })
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="btn"
                  style={{ background: '#16a34a', color: '#ffffff', borderColor: '#15803d' }}
                >
                  <MessageCircle size={15} /> Hubungi Operator via WhatsApp
                </a>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-danger"
                    disabled={saving}
                    onClick={() => handleSaveVerification('REVISI_PDF')}
                  >
                    Kembalikan untuk Revisi
                  </button>
                  <button
                    type="button"
                    className="btn btn-emerald"
                    disabled={saving}
                    onClick={() => handleSaveVerification('TERVERIFIKASI')}
                  >
                    <CheckCircle2 size={15} /> Verifikasi Sah (Selesai)
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal 5: Upload Manual PDF oleh PIC (Cadangan dari WA) */}
      {manualPdfVillage && (
        <div className="modal-backdrop" onClick={() => setManualPdfVillage(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="card-header">
              <div className="card-title">
                Upload Manual SK Final (PDF) — {manualPdfVillage.jenis} {manualPdfVillage.name}
              </div>
              <button type="button" className="btn btn-sm" onClick={() => setManualPdfVillage(null)}><X size={16} /></button>
            </div>
            <form onSubmit={handleManualUploadSubmit} className="card-pad grid" style={{ gap: 12 }}>
              <div className="grid grid-2">
                <div>
                  <label className="field-label">Nomor SK Final (Opsional)</label>
                  <input className="input" value={mpNomorSk} onChange={(e) => setMpNomorSk(e.target.value)} />
                </div>
                <div>
                  <label className="field-label">Tanggal SK Final (Opsional)</label>
                  <input type="date" className="input" value={mpTanggalSk} onChange={(e) => setMpTanggalSk(e.target.value)} />
                </div>
              </div>
              <div>
                <label className="field-label">Keterangan / Catatan Revisi (Opsional)</label>
                <input className="input" value={mpRevisionNote} onChange={(e) => setMpRevisionNote(e.target.value)} placeholder="Misal: Revisi kiriman WA terbaru" />
              </div>
              <div>
                <label className="field-label">File PDF SK Final (maks. 15 MB)</label>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  className="input"
                  onChange={(e) => setMpFile(e.target.files?.[0] || null)}
                  required
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setManualPdfVillage(null)}>Batal</button>
                <button type="submit" className="btn btn-emerald" disabled={saving || !mpFile}>
                  {saving ? 'Mengunggah...' : 'Unggah ke Google Drive'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
