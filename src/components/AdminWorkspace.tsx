import React, { useEffect, useMemo, useState } from 'react';
import {
  Settings,
  Users,
  Layers,
  Download,
  Printer,
  History,
  KeyRound,
  Save,
  Plus,
  Minus,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  ExternalLink,
  MessageCircle,
  Copy,
  Check,
  UploadCloud,
  Trash2,
  Eye,
  EyeOff,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import { PaginationBar, paginateList, type PageSizeOption } from './PaginationBar';
import {
  buildOperatorWaMessage,
  buildProgressWhatsAppReport,
  buildWaDirectLink,
  exportKasiTrantibCsv,
  exportKasiTrantibExcelA4,
  exportVillagesCsv,
  exportVillagesExcelA4,
  formatMarginsLabel,
  formatWilayahDateIndo,
  getDeskNumbers,
  getDocumentMarginsCm,
  isValidImageDataUrl,
  resizeImageToDataUrl,
} from '../utils/exportHelpers';
import type { PrintDocKind } from './PrintReportView';
import {
  STATUS_META,
  type ActivityLog,
  type AppUser,
  type EventSettings,
  type PublicAppState,
} from '../types';

interface AdminWorkspaceProps {
  token: string;
  state: PublicAppState;
  selectedWilayah: string;
  onChangeWilayah: (w: string) => void;
  onRefreshState: () => Promise<void>;
  onOpenPrint: (kind: PrintDocKind) => void;
}

type AdminTab = 'desk' | 'settings' | 'users' | 'villages' | 'export' | 'logs';

export const AdminWorkspace: React.FC<AdminWorkspaceProps> = ({
  token,
  state,
  selectedWilayah,
  onChangeWilayah,
  onRefreshState,
  onOpenPrint,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('desk');
  const [users, setUsers] = useState<AppUser[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loadingAdmin, setLoadingAdmin] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Settings form
  const [settingsForm, setSettingsForm] = useState<EventSettings>(state.settings);

  // Desk mapping draft
  const [deskDraft, setDeskDraft] = useState<Record<string, number>>({});

  // User modal
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editUserId, setEditUserId] = useState<string>('');
  const [uUsername, setUUsername] = useState('');
  const [uFullName, setUFullName] = useState('');
  const [uRole, setURole] = useState<'admin' | 'petugas'>('petugas');
  const [uDeskNo, setUDeskNo] = useState(1);
  const [uPhone, setUPhone] = useState('');
  const [uActive, setUActive] = useState(true);
  const [uPassword, setUPassword] = useState('');

  // Villages & Logs pagination
  const [vSearch, setVSearch] = useState('');
  const [vKecFilter, setVKecFilter] = useState('');
  const [vPageSize, setVPageSize] = useState<PageSizeOption>(10);
  const [vPage, setVPage] = useState(1);
  const [logPageSize, setLogPageSize] = useState<PageSizeOption>(20);
  const [logPage, setLogPage] = useState(1);
  const [copiedWaReport, setCopiedWaReport] = useState(false);

  const deskNumbers = useMemo(
    () => getDeskNumbers(settingsForm.desk_count || state.settings.desk_count),
    [settingsForm.desk_count, state.settings.desk_count]
  );
  const maxDesk = deskNumbers[deskNumbers.length - 1] || 4;

  useEffect(() => {
    setVPage(1);
  }, [selectedWilayah, vSearch, vKecFilter]);

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    setSettingsForm(state.settings);
    const map: Record<string, number> = {};
    state.kecamatan.forEach((k) => {
      map[k.id] = k.desk_number;
    });
    setDeskDraft(map);
  }, [state.settings, state.kecamatan]);

  const loadControlData = async () => {
    setLoadingAdmin(true);
    try {
      const res = await api.adminGetControlData(token);
      if (res.ok) {
        setUsers(res.users);
        setLogs(res.logs);
      }
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal memuat data admin.');
    } finally {
      setLoadingAdmin(false);
    }
  };

  useEffect(() => {
    loadControlData();
  }, [token]);

  const selectedWilayahNum = selectedWilayah === 'ALL' ? null : Number(selectedWilayah);

  const deskLoadByWilayah = useMemo(() => {
    const counts: Record<number, Record<number, number>> = {};
    state.wilayah.forEach((w) => {
      counts[w.id] = {};
      deskNumbers.forEach((d) => {
        counts[w.id][d] = 0;
      });
    });
    state.villages.forEach((v) => {
      const kecDesk = Math.min(maxDesk, deskDraft[v.kecamatan_id] || v.desk_assigned || 1);
      if (counts[v.wilayah_id] && kecDesk >= 1 && kecDesk <= maxDesk) {
        counts[v.wilayah_id][kecDesk] = (counts[v.wilayah_id][kecDesk] || 0) + 1;
      }
    });
    return counts;
  }, [state.wilayah, state.villages, deskDraft, deskNumbers, maxDesk]);

  const handleAdjustDeskCount = async (delta: number) => {
    const cur = Math.max(1, Math.min(12, Number(settingsForm.desk_count || state.settings.desk_count || 4) || 4));
    const next = Math.max(1, Math.min(12, cur + delta));
    if (next === cur) return;
    setSaving(true);
    try {
      const updated = { ...settingsForm, desk_count: String(next) };
      setSettingsForm(updated);
      await api.adminUpdateSettings(token, updated);
      setDeskDraft((prev) => {
        const nextDraft: Record<string, number> = {};
        Object.entries(prev).forEach(([k, v]) => {
          nextDraft[k] = Math.min(next, Math.max(1, v));
        });
        return nextDraft;
      });
      await onRefreshState();
      showNotice('ok', `Jumlah Desk disesuaikan menjadi ${next} Desk.`);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal mengubah jumlah Desk.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveDesks = async () => {
    setSaving(true);
    try {
      const kecamatanAssignments = Object.entries(deskDraft).map(([kecamatanId, desk_number]) => ({
        kecamatanId,
        desk_number: Math.min(maxDesk, Math.max(1, desk_number)),
      }));
      await api.adminUpdateDeskAssignments(token, { kecamatanAssignments, syncVillages: true });
      await onRefreshState();
      showNotice('ok', `Pembagian Desk 1–${maxDesk} Kecamatan & Desa berhasil diperbarui.`);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal menyimpan pembagian Desk.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.adminUpdateSettings(token, settingsForm);
      await onRefreshState();
      showNotice('ok', 'Pengaturan aplikasi, kop surat, pimpinan, & akun login berhasil disimpan.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadImageSetting = async (
    file: File | null,
    field: 'kop_surat_data_url' | 'app_logo_data_url'
  ) => {
    if (!file) return;
    try {
      const dataUrl =
        field === 'app_logo_data_url'
          ? await resizeImageToDataUrl(file, 200, 200, true)
          : await resizeImageToDataUrl(file, 1400, 340, false);
      if (!isValidImageDataUrl(dataUrl)) {
        throw new Error('Hasil konversi gambar tidak valid.');
      }
      setSettingsForm((prev) => ({ ...prev, [field]: dataUrl }));
      showNotice('ok', `Gambar (${Math.round(dataUrl.length / 1024)} KB) siap. Klik "Simpan Semua Pengaturan" untuk menerapkan.`);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal memproses gambar.');
    }
  };

  const handleCopyAdminWaReport = () => {
    const text = buildProgressWhatsAppReport({
      state,
      roleLabel: 'Administrator Bidang Linmas',
      actorName: 'Admin Bidang Linmas',
      selectedWilayahId: selectedWilayahNum || 'ALL',
    });
    navigator.clipboard.writeText(text);
    setCopiedWaReport(true);
    setTimeout(() => setCopiedWaReport(false), 2500);
    showNotice('ok', 'Laporan rekapitulasi siap WhatsApp berhasil disalin!');
  };

  const openAddUser = () => {
    setEditUserId('');
    setUUsername('');
    setUFullName('');
    setURole('petugas');
    setUDeskNo(1);
    setUPhone('');
    setUActive(true);
    setUPassword('');
    setUserModalOpen(true);
  };

  const openEditUser = (u: AppUser) => {
    setEditUserId(u.id);
    setUUsername(u.username);
    setUFullName(u.full_name);
    setURole(u.role);
    setUDeskNo(u.desk_number);
    setUPhone(u.phone);
    setUActive(u.is_active);
    setUPassword('');
    setUserModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.adminSaveUser(token, {
        id: editUserId || undefined,
        username: uUsername,
        full_name: uFullName,
        role: uRole,
        desk_number: uRole === 'admin' ? 99 : uDeskNo,
        phone: uPhone,
        is_active: uActive,
        password: uPassword || undefined,
      });
      await loadControlData();
      await onRefreshState();
      setUserModalOpen(false);
      showNotice('ok', `Akun "${uUsername}" berhasil disimpan.`);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal menyimpan akun.');
    } finally {
      setSaving(false);
    }
  };

  const handleVillageAdminAction = async (
    villageId: string,
    payload: { regenerateKode?: boolean; desk_assigned?: number; resetStatusToBelumHadir?: boolean }
  ) => {
    setSaving(true);
    try {
      await api.adminUpdateVillageMeta(token, { villageId, ...payload });
      await onRefreshState();
      showNotice('ok', 'Data desa berhasil diperbarui.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal memperbarui desa.');
    } finally {
      setSaving(false);
    }
  };

  const filteredVillages = useMemo(() => {
    const q = vSearch.trim().toLowerCase();
    return state.villages.filter((v) => {
      if (selectedWilayahNum && v.wilayah_id !== selectedWilayahNum) return false;
      if (vKecFilter && v.kecamatan_id !== vKecFilter) return false;
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        v.kecamatan_name.toLowerCase().includes(q) ||
        v.kode_upload.toLowerCase().includes(q)
      );
    });
  }, [state.villages, selectedWilayahNum, vKecFilter, vSearch]);

  const pagedVillages = useMemo(
    () => paginateList(filteredVillages, vPageSize, vPage),
    [filteredVillages, vPageSize, vPage]
  );

  const pagedLogs = useMemo(
    () => paginateList(logs, logPageSize, logPage),
    [logs, logPageSize, logPage]
  );

  return (
    <div className="grid" style={{ gap: 14 }}>
      {toast && (
        <div className={`alert ${toast.type === 'ok' ? 'alert-success' : 'alert-danger'}`}>
          {toast.type === 'ok' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
          <div>{toast.text}</div>
        </div>
      )}

      <div className="card card-pad">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#7c3aed' }}>
              PANEL ADMINISTRATOR BIDANG LINMAS
            </div>
            <div className="tab-bar" style={{ borderBottom: 'none', paddingBottom: 0, marginTop: 8 }}>
              <button type="button" className={`tab-btn ${activeTab === 'desk' ? 'active' : ''}`} onClick={() => setActiveTab('desk')}>
                <Layers size={15} /> Pembagian {maxDesk} Desk
              </button>
              <button type="button" className={`tab-btn ${activeTab === 'settings' ? 'active' : ''}`} onClick={() => setActiveTab('settings')}>
                <Settings size={15} /> Pengaturan & Kop Surat
              </button>
              <button type="button" className={`tab-btn ${activeTab === 'users' ? 'active' : ''}`} onClick={() => setActiveTab('users')}>
                <Users size={15} /> Akun Petugas & Admin
              </button>
              <button type="button" className={`tab-btn ${activeTab === 'villages' ? 'active' : ''}`} onClick={() => setActiveTab('villages')}>
                <KeyRound size={15} /> Master Desa & Reset
              </button>
              <button type="button" className={`tab-btn ${activeTab === 'export' ? 'active' : ''}`} onClick={() => setActiveTab('export')}>
                <Printer size={15} /> Ekspor Excel A4 & Cetak PDF
              </button>
              <button type="button" className={`tab-btn ${activeTab === 'logs' ? 'active' : ''}`} onClick={() => { setActiveTab('logs'); loadControlData(); }}>
                <History size={15} /> Log Aktivitas
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <button
              type="button"
              className="btn btn-sm"
              style={{ background: '#16a34a', color: '#ffffff', borderColor: '#15803d' }}
              onClick={handleCopyAdminWaReport}
              title="Salin ringkasan progres resmi dalam format pesan WhatsApp"
            >
              {copiedWaReport ? <Check size={14} /> : <Copy size={14} />}
              {copiedWaReport ? 'Laporan Tersalin!' : 'Salin Laporan via WhatsApp'}
            </button>
            <select className="select" style={{ width: 220 }} value={selectedWilayah} onChange={(e) => onChangeWilayah(e.target.value)}>
              <option value="ALL">Semua Wilayah (I–V)</option>
              {state.wilayah.map((w) => (
                <option key={w.id} value={String(w.id)}>{w.name} ({formatWilayahDateIndo(w)})</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* TAB 1: Pembagian Desk Dinamis (Default 4 Desk) */}
      {activeTab === 'desk' && (
        <div className="card card-pad">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
            <div>
              <h3 className="card-title">Pemetaan Kecamatan ke Desk 1 s.d. Desk {maxDesk}</h3>
              <p style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                Default 4 Desk, dapat ditambah atau dikurangi sesuai jumlah petugas yang bertugas hari H.
              </p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 8px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg-subtle)' }}>
                <span style={{ fontSize: 12, fontWeight: 700, marginRight: 4 }}>Jumlah Desk:</span>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={saving || maxDesk <= 1}
                  onClick={() => handleAdjustDeskCount(-1)}
                  title="Kurangi 1 Desk"
                >
                  <Minus size={13} />
                </button>
                <strong style={{ minWidth: 24, textAlign: 'center', fontSize: 13.5 }}>{maxDesk}</strong>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={saving || maxDesk >= 12}
                  onClick={() => handleAdjustDeskCount(1)}
                  title="Tambah 1 Desk"
                >
                  <Plus size={13} />
                </button>
              </div>
              <button type="button" className="btn btn-primary" disabled={saving} onClick={handleSaveDesks}>
                <Save size={15} /> {saving ? 'Menyimpan...' : 'Simpan Pembagian Desk'}
              </button>
            </div>
          </div>

          <div className="grid" style={{ gap: 14 }}>
            {state.wilayah
              .filter((w) => !selectedWilayahNum || w.id === selectedWilayahNum)
              .map((w) => {
                const kecs = state.kecamatan.filter((k) => k.wilayah_id === w.id);
                const load = deskLoadByWilayah[w.id] || {};
                return (
                  <div key={w.id} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 14, background: 'var(--bg-subtle)' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                      <div>
                        <strong style={{ fontSize: 14 }}>{w.name} — {formatWilayahDateIndo(w)}</strong>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{w.venue}</div>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {deskNumbers.map((dNo) => (
                          <span key={dNo} className="badge" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border)', color: 'var(--text-main)' }}>
                            Desk {dNo}: <strong>{load[dNo] || 0} desa</strong>
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-3" style={{ gap: 8 }}>
                      {kecs.map((k) => {
                        const vCount = state.villages.filter((v) => v.kecamatan_id === k.id).length;
                        return (
                          <div key={k.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '8px 10px', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 8 }}>
                            <div>
                              <div style={{ fontWeight: 700, fontSize: 13 }}>Kec. {k.name}</div>
                              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{vCount} Desa/Kel</div>
                            </div>
                            <select
                              className="select"
                              style={{ width: 105 }}
                              value={Math.min(maxDesk, deskDraft[k.id] ?? k.desk_number)}
                              onChange={(e) => setDeskDraft((prev) => ({ ...prev, [k.id]: Number(e.target.value) }))}
                            >
                              {deskNumbers.map((n) => (
                                <option key={n} value={n}>Desk {n}</option>
                              ))}
                            </select>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* TAB 2: Pengaturan Aplikasi, Kop Surat, Pimpinan, Login & PIC */}
      {activeTab === 'settings' && (
        <form onSubmit={handleSaveSettings} className="grid" style={{ gap: 14 }}>
          <div className="card card-pad">
            <h3 className="card-title" style={{ marginBottom: 12 }}>
              1. Pengaturan Logo, Nama & Deskripsi Aplikasi
            </h3>
            <div className="grid grid-2" style={{ gap: 12 }}>
              <div>
                <label className="field-label">Nama Aplikasi (Header & Judul Tab)</label>
                <input
                  className="input"
                  value={settingsForm.app_name || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, app_name: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label">Badge Instansi</label>
                <input
                  className="input"
                  value={settingsForm.app_badge || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, app_badge: e.target.value })}
                />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <label className="field-label">Deskripsi / Subjudul Aplikasi</label>
                <input
                  className="input"
                  value={settingsForm.app_subtitle || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, app_subtitle: e.target.value })}
                />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <label className="field-label">Logo Aplikasi (PNG / JPG / SVG)</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                  <label className="btn btn-sm" style={{ cursor: 'pointer' }}>
                    <UploadCloud size={14} /> Upload Logo Baru
                    <input
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={(e) => handleUploadImageSetting(e.target.files?.[0] || null, 'app_logo_data_url')}
                    />
                  </label>
                  {isValidImageDataUrl(settingsForm.app_logo_data_url) ? (
                    <>
                      <img
                        src={settingsForm.app_logo_data_url}
                        alt="Preview Logo"
                        style={{ height: 42, width: 42, objectFit: 'contain', borderRadius: 8, border: '1px solid var(--border)', padding: 2, background: '#ffffff' }}
                      />
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => setSettingsForm({ ...settingsForm, app_logo_data_url: '' })}
                      >
                        <Trash2 size={13} /> Reset ke Logo Bawaan
                      </button>
                    </>
                  ) : (
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Saat ini memakai Logo Satpol PP Kab. Tangerang bawaan.</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="card card-pad">
            <h3 className="card-title" style={{ marginBottom: 12 }}>
              2. Kop Surat Resmi & Pimpinan Penandatangan Dokumen (Cetak PDF A4 & Excel A4)
            </h3>
            <div className="grid grid-2" style={{ gap: 12 }}>
              <div style={{ gridColumn: '1 / -1' }}>
                <label className="field-label">Upload Gambar Kop Surat Resmi (PNG / JPG)</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginBottom: 8 }}>
                  <label className="btn btn-sm btn-primary" style={{ cursor: 'pointer' }}>
                    <UploadCloud size={14} /> Upload Kop Surat Resmi
                    <input
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={(e) => handleUploadImageSetting(e.target.files?.[0] || null, 'kop_surat_data_url')}
                    />
                  </label>
                  {isValidImageDataUrl(settingsForm.kop_surat_data_url) && (
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => setSettingsForm({ ...settingsForm, kop_surat_data_url: '' })}
                    >
                      <Trash2 size={13} /> Hapus Kop Gambar (Pakai Kop Teks)
                    </button>
                  )}
                </div>
                {isValidImageDataUrl(settingsForm.kop_surat_data_url) ? (
                  <div style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 8, background: '#ffffff' }}>
                    <img
                      src={settingsForm.kop_surat_data_url}
                      alt="Pratinjau Kop Surat"
                      style={{ width: '100%', maxHeight: 140, objectFit: 'contain', display: 'block' }}
                    />
                  </div>
                ) : (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Belum ada Kop Surat gambar diunggah. Dokumen cetak akan memakai Kop Surat Satpol PP Kab. Tangerang standar.
                  </div>
                )}
              </div>

              <div>
                <label className="field-label">Jabatan Pimpinan Penandatangan</label>
                <input
                  className="input"
                  placeholder="Kepala Satuan Polisi Pamong Praja Kabupaten Tangerang"
                  value={settingsForm.pimpinan_jabatan || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, pimpinan_jabatan: e.target.value })}
                />
              </div>

              <div>
                <label className="field-label">Nama Pimpinan (Beserta Gelar)</label>
                <input
                  className="input"
                  placeholder="AJI JANUARDHI NUROGO, S.E., M.M."
                  value={settingsForm.pimpinan_name || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, pimpinan_name: e.target.value })}
                />
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label className="field-label">Pangkat / Golongan & NIP Pimpinan</label>
                <textarea
                  className="textarea"
                  rows={2}
                  placeholder={'Pembina Utama Muda (IV/c)\nNIP. 19730129 199901 1 001'}
                  value={settingsForm.pimpinan_pangkat_nip || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, pimpinan_pangkat_nip: e.target.value })}
                />
              </div>

              <div style={{ gridColumn: '1 / -1', padding: 12, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg-subtle)' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13.5 }}>Margin Dokumen Cetak PDF & Excel A4 (Satuan cm)</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      Default resmi <strong>3 cm</strong> di semua sisi (Atas, Kanan, Bawah, Kiri). Gambar Logo &amp; Kop Surat otomatis tersimpan di Google Drive folder <code>00_Kop_dan_Logo</code>.
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      setSettingsForm({
                        ...settingsForm,
                        doc_margin_top: '3',
                        doc_margin_right: '3',
                        doc_margin_bottom: '3',
                        doc_margin_left: '3',
                      })
                    }
                  >
                    <RotateCcw size={13} /> Samakan Semua 3 cm
                  </button>
                </div>
                <div className="grid grid-4" style={{ gap: 10 }}>
                  <div>
                    <label className="field-label">Margin Atas (cm)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0.5"
                      max="6"
                      className="input"
                      value={settingsForm.doc_margin_top || '3'}
                      onChange={(e) => setSettingsForm({ ...settingsForm, doc_margin_top: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="field-label">Margin Kanan (cm)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0.5"
                      max="6"
                      className="input"
                      value={settingsForm.doc_margin_right || '3'}
                      onChange={(e) => setSettingsForm({ ...settingsForm, doc_margin_right: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="field-label">Margin Bawah (cm)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0.5"
                      max="6"
                      className="input"
                      value={settingsForm.doc_margin_bottom || '3'}
                      onChange={(e) => setSettingsForm({ ...settingsForm, doc_margin_bottom: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="field-label">Margin Kiri (cm)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0.5"
                      max="6"
                      className="input"
                      value={settingsForm.doc_margin_left || '3'}
                      onChange={(e) => setSettingsForm({ ...settingsForm, doc_margin_left: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="card card-pad">
            <h3 className="card-title" style={{ marginBottom: 12 }}>
              3. Pengaturan Kegiatan, PIC Bidang Linmas, & Laman Login
            </h3>
            <div className="grid grid-2" style={{ gap: 12 }}>
              <div style={{ gridColumn: '1 / -1' }}>
                <label className="field-label">Judul Kegiatan (Tampil di Header Dashboard & Dokumen Cetak)</label>
                <input
                  className="input"
                  value={settingsForm.event_title}
                  onChange={(e) => setSettingsForm({ ...settingsForm, event_title: e.target.value })}
                />
              </div>

              <div>
                <label className="field-label">Nama PIC Bidang Linmas</label>
                <input
                  className="input"
                  placeholder="Misal: Ahmad Fauzi, S.STP (PIC Bidang Linmas)"
                  value={settingsForm.pic_name}
                  onChange={(e) => setSettingsForm({ ...settingsForm, pic_name: e.target.value })}
                />
              </div>

              <div>
                <label className="field-label">Nomor WhatsApp PIC Bidang Linmas</label>
                <input
                  className="input"
                  placeholder="Misal: 0812-3456-7890"
                  value={settingsForm.pic_phone}
                  onChange={(e) => setSettingsForm({ ...settingsForm, pic_phone: e.target.value })}
                />
              </div>

              <div>
                <label className="field-label">Batas Akhir Pengiriman SK Final (PDF)</label>
                <input
                  type="date"
                  className="input"
                  value={settingsForm.pdf_deadline}
                  onChange={(e) => setSettingsForm({ ...settingsForm, pdf_deadline: e.target.value })}
                />
              </div>

              <div>
                <label className="field-label">Wilayah Default pada Dashboard Publik</label>
                <select
                  className="select"
                  value={settingsForm.active_wilayah}
                  onChange={(e) => setSettingsForm({ ...settingsForm, active_wilayah: e.target.value })}
                >
                  <option value="AUTO">Otomatis Sesuai Tanggal Hari Ini</option>
                  <option value="ALL">Seluruh Wilayah (274 Desa)</option>
                  {state.wilayah.map((w) => (
                    <option key={w.id} value={String(w.id)}>{w.name} ({formatWilayahDateIndo(w)})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="field-label">Nomor Surat Undangan (Untuk Kop Cetak)</label>
                <input
                  className="input"
                  placeholder="Misal: 300.1/1245-SatpolPP/2026"
                  value={settingsForm.surat_nomor}
                  onChange={(e) => setSettingsForm({ ...settingsForm, surat_nomor: e.target.value })}
                />
              </div>

              <div>
                <label className="field-label">ID Folder Google Drive Root (Opsional)</label>
                <input
                  className="input"
                  placeholder="Kosongkan untuk otomatis folder SIREKON_SATLINMAS_2026"
                  value={settingsForm.drive_root_folder_id}
                  onChange={(e) => setSettingsForm({ ...settingsForm, drive_root_folder_id: e.target.value })}
                />
                {settingsForm.drive_root_folder_url && (
                  <a href={settingsForm.drive_root_folder_url} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: '#38bdf8', display: 'inline-flex', alignItems: 'center', gap: 4, marginTop: 4 }}>
                    <ExternalLink size={12} /> Buka Folder Google Drive Saat Ini
                  </a>
                )}
              </div>

              <div style={{ gridColumn: '1 / -1', padding: 12, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--bg-subtle)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13.5 }}>Informasi Akun Bawaan pada Laman Login</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Jika OFF, tombol "Lihat Info Akun Bawaan (Setup Awal)" pada halaman Login Petugas / Admin disembunyikan untuk keamanan.
                  </div>
                </div>
                <button
                  type="button"
                  className={`btn btn-sm ${settingsForm.show_login_account_info !== 'false' ? 'btn-emerald' : ''}`}
                  onClick={() =>
                    setSettingsForm({
                      ...settingsForm,
                      show_login_account_info: settingsForm.show_login_account_info === 'false' ? 'true' : 'false',
                    })
                  }
                >
                  {settingsForm.show_login_account_info !== 'false' ? (
                    <>
                      <Eye size={14} /> ON — Ditampilkan di Login
                    </>
                  ) : (
                    <>
                      <EyeOff size={14} /> OFF — Disembunyikan dari Login
                    </>
                  )}
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <Save size={15} /> {saving ? 'Menyimpan...' : 'Simpan Semua Pengaturan'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* TAB 3: Akun Petugas & Admin */}
      {activeTab === 'users' && (
        <div className="card card-pad">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
            <div>
              <h3 className="card-title">Manajemen Akun Petugas & Admin</h3>
              <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                Tetapkan nama petugas untuk masing-masing Desk 1–{maxDesk}, Meja Registrasi, serta ubah password bawaan sebelum kegiatan dimulai.
              </p>
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={openAddUser}>
              <Plus size={14} /> Tambah Akun
            </button>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Username</th>
                  <th>Nama Lengkap</th>
                  <th>Peran</th>
                  <th>Penugasan Desk</th>
                  <th>No. HP</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td><code>{u.username}</code></td>
                    <td><strong>{u.full_name}</strong></td>
                    <td>{u.role === 'admin' ? 'Administrator' : 'Petugas'}</td>
                    <td>
                      {u.role === 'admin'
                        ? 'Semua Akses'
                        : u.desk_number === 0
                        ? 'Meja Registrasi'
                        : `Desk ${u.desk_number}`}
                    </td>
                    <td>{u.phone || '-'}</td>
                    <td>
                      <span className={`check-pill ${u.is_active ? 'ok' : 'no'}`}>
                        {u.is_active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td>
                      <button type="button" className="btn btn-sm" onClick={() => openEditUser(u)}>
                        Ubah / Reset Password
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: Master Desa & Kode Upload */}
      {activeTab === 'villages' && (
        <div className="card card-pad">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
            <input
              className="input"
              style={{ flex: '1 1 240px' }}
              placeholder="Cari desa, kelurahan, atau kecamatan..."
              value={vSearch}
              onChange={(e) => setVSearch(e.target.value)}
            />
            <select className="select" style={{ width: 220 }} value={vKecFilter} onChange={(e) => setVKecFilter(e.target.value)}>
              <option value="">Semua Kecamatan</option>
              {state.kecamatan
                .filter((k) => !selectedWilayahNum || k.wilayah_id === selectedWilayahNum)
                .map((k) => (
                  <option key={k.id} value={k.id}>Kec. {k.name}</option>
                ))}
            </select>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Kecamatan</th>
                  <th>Desa / Kelurahan</th>
                  <th>Desk</th>
                  <th>Status</th>
                  <th>Versi PDF Final</th>
                  <th>Aksi Admin</th>
                </tr>
              </thead>
              <tbody>
                {pagedVillages.pagedItems.map((v) => (
                  <tr key={v.id}>
                    <td>Kec. {v.kecamatan_name} (W{v.wilayah_id})</td>
                    <td><strong>{v.jenis} {v.name}</strong></td>
                    <td>
                      <select
                        className="select"
                        style={{ width: 95, padding: '4px 6px' }}
                        value={Math.min(maxDesk, v.desk_assigned)}
                        onChange={(e) => handleVillageAdminAction(v.id, { desk_assigned: Number(e.target.value) })}
                      >
                        {deskNumbers.map((n) => <option key={n} value={n}>Desk {n}</option>)}
                      </select>
                    </td>
                    <td>
                      <span className="badge" style={{ background: STATUS_META[v.status].bg, color: STATUS_META[v.status].color }}>
                        {STATUS_META[v.status].shortLabel}
                      </span>
                    </td>
                    <td>
                      {(() => {
                        const cnt = (state.pdfSubmissions || []).filter((p) => p.village_id === v.id).length;
                        return cnt > 0 ? `${cnt} berkas` : v.pdf_final_url ? '1 berkas' : '-';
                      })()}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {(v.hadir || v.operator_phone) && (
                          <a
                            href={buildWaDirectLink(
                              v.operator_phone,
                              buildOperatorWaMessage(
                                v,
                                state.settings,
                                typeof window !== 'undefined' ? window.location.href.split('#')[0] : ''
                              )
                            )}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-sm"
                            style={{ background: '#16a34a', color: '#ffffff', borderColor: '#15803d' }}
                          >
                            <MessageCircle size={12} /> WhatsApp
                          </a>
                        )}
                        {v.hadir ? (
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            disabled={saving}
                            onClick={() => {
                              if (window.confirm(`Reset status ${v.jenis} ${v.name} kembali ke Belum Hadir?`)) {
                                handleVillageAdminAction(v.id, { resetStatusToBelumHadir: true });
                              }
                            }}
                          >
                            <RotateCcw size={12} /> Reset Hadir
                          </button>
                        ) : !v.operator_phone ? (
                          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>-</span>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar
            totalItems={filteredVillages.length}
            pageSize={vPageSize}
            currentPage={pagedVillages.safePage}
            onPageSizeChange={setVPageSize}
            onPageChange={setVPage}
          />
        </div>
      )}

      {/* TAB 5: Ekspor Excel A4 & Cetak Kop Surat */}
      {activeTab === 'export' && (
        <div className="grid grid-2">
          <div className="card card-pad">
            <h3 className="card-title" style={{ marginBottom: 10 }}>
              <Download size={17} color="#059669" /> Ekspor Excel (.xls • A4 Siap Print) & CSV
            </h3>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>
              File Excel (<code>.xls</code>) telah diset ukuran <strong>A4</strong>, margin <strong>{formatMarginsLabel(getDocumentMarginsCm(state.settings))}</strong>, font <strong>Arial 11pt</strong>, muat 1 halaman lebar (Fit-to-Page), serta dilengkapi Kop &amp; tanda tangan Pimpinan.
            </p>
            <div className="grid" style={{ gap: 8 }}>
              <button
                type="button"
                className="btn btn-emerald"
                onClick={() => {
                  const list = selectedWilayahNum
                    ? state.villages.filter((v) => v.wilayah_id === selectedWilayahNum)
                    : state.villages;
                  exportVillagesExcelA4(
                    list,
                    state.wilayah,
                    state.settings,
                    selectedWilayah === 'ALL' ? 'Semua_Wilayah' : `Wilayah_${selectedWilayah}`,
                    'Portrait'
                  );
                }}
              >
                <Download size={15} /> Download Excel (.xls A4 Portrait Siap Print) — {selectedWilayah === 'ALL' ? '274 Desa' : `Wilayah ${selectedWilayah}`}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  const list = selectedWilayahNum
                    ? state.villages.filter((v) => v.wilayah_id === selectedWilayahNum)
                    : state.villages;
                  exportVillagesExcelA4(
                    list,
                    state.wilayah,
                    state.settings,
                    selectedWilayah === 'ALL' ? 'Semua_Wilayah' : `Wilayah_${selectedWilayah}`,
                    'Landscape'
                  );
                }}
              >
                <Download size={15} /> Download Excel (.xls A4 Landscape Siap Print)
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  const list = selectedWilayahNum
                    ? state.kecamatan.filter((k) => k.wilayah_id === selectedWilayahNum)
                    : state.kecamatan;
                  exportKasiTrantibExcelA4(list, state.wilayah, state.settings, 'Portrait');
                }}
              >
                <Download size={15} /> Download Excel (.xls A4) Daftar Hadir Kasi Trantib
              </button>
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: 8, marginTop: 4, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    const list = selectedWilayahNum
                      ? state.villages.filter((v) => v.wilayah_id === selectedWilayahNum)
                      : state.villages;
                    exportVillagesCsv(list, state.wilayah, selectedWilayah === 'ALL' ? 'Semua_Wilayah' : `Wilayah_${selectedWilayah}`);
                  }}
                >
                  Data Mentah 36 Kolom (.csv)
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    const list = selectedWilayahNum
                      ? state.kecamatan.filter((k) => k.wilayah_id === selectedWilayahNum)
                      : state.kecamatan;
                    exportKasiTrantibCsv(list, state.wilayah);
                  }}
                >
                  Data Kasi Trantib (.csv)
                </button>
              </div>
            </div>
          </div>

          <div className="card card-pad">
            <h3 className="card-title" style={{ marginBottom: 10 }}>
              <Printer size={17} color="#2563eb" /> Cetak / Simpan PDF Resmi (A4 • Arial 11pt • Margin {formatMarginsLabel(getDocumentMarginsCm(state.settings))})
            </h3>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>
              Menggunakan Kop Surat Resmi &amp; Pejabat Penandatangan sesuai pengaturan, ukuran kertas A4, font Arial 11pt, dan margin {formatMarginsLabel(getDocumentMarginsCm(state.settings))}.
            </p>
            <div className="grid" style={{ gap: 8 }}>
              <button type="button" className="btn btn-primary" onClick={() => onOpenPrint('daftar_hadir')}>
                <Printer size={15} /> Cetak / Simpan PDF Daftar Hadir Peserta
              </button>
              <button type="button" className="btn" onClick={() => onOpenPrint('rekap_progres')}>
                <Printer size={15} /> Cetak / Simpan PDF Rekap Progres Rekonsiliasi
              </button>
              <button type="button" className="btn btn-amber" onClick={() => onOpenPrint('riwayat_pdf')}>
                <Printer size={15} /> Cetak / Simpan PDF Riwayat & Revisi SK Final
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: Log Aktivitas */}
      {activeTab === 'logs' && (
        <div className="card card-pad">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <h3 className="card-title">Log Aktivitas Sistem ({logs.length} Terbaru)</h3>
            <button type="button" className="btn btn-sm" onClick={loadControlData} disabled={loadingAdmin}>
              <RefreshCw size={13} /> Segarkan Log
            </button>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Pelaku</th>
                  <th>Peran</th>
                  <th>Aksi</th>
                  <th>Rincian</th>
                </tr>
              </thead>
              <tbody>
                {pagedLogs.pagedItems.map((l) => (
                  <tr key={l.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{l.created_at}</td>
                    <td><strong>{l.actor_name}</strong></td>
                    <td>{l.actor_role}</td>
                    <td><code>{l.action}</code></td>
                    <td>{l.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar
            totalItems={logs.length}
            pageSize={logPageSize}
            currentPage={pagedLogs.safePage}
            onPageSizeChange={setLogPageSize}
            onPageChange={setLogPage}
          />
        </div>
      )}

      {/* Modal Tambah / Edit User */}
      {userModalOpen && (
        <div className="modal-backdrop" onClick={() => setUserModalOpen(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="card-header">
              <div className="card-title">{editUserId ? 'Edit Akun Pengguna' : 'Tambah Akun Pengguna Baru'}</div>
              <button type="button" className="btn btn-sm" onClick={() => setUserModalOpen(false)}><X size={16} /></button>
            </div>
            <form onSubmit={handleSaveUser} className="card-pad grid" style={{ gap: 12 }}>
              <div className="grid grid-2">
                <div>
                  <label className="field-label">Username</label>
                  <input className="input" value={uUsername} onChange={(e) => setUUsername(e.target.value)} required />
                </div>
                <div>
                  <label className="field-label">Nama Lengkap Petugas/Admin</label>
                  <input className="input" value={uFullName} onChange={(e) => setUFullName(e.target.value)} required />
                </div>
              </div>
              <div className="grid grid-3">
                <div>
                  <label className="field-label">Peran</label>
                  <select className="select" value={uRole} onChange={(e) => setURole(e.target.value as 'admin' | 'petugas')}>
                    <option value="petugas">Petugas Linmas</option>
                    <option value="admin">Administrator</option>
                  </select>
                </div>
                {uRole === 'petugas' && (
                  <div>
                    <label className="field-label">Penugasan</label>
                    <select className="select" value={uDeskNo} onChange={(e) => setUDeskNo(Number(e.target.value))}>
                      <option value={0}>Meja Registrasi</option>
                      {deskNumbers.map((n) => (
                        <option key={n} value={n}>Desk {n}</option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label className="field-label">No. HP / WA</label>
                  <input className="input" value={uPhone} onChange={(e) => setUPhone(e.target.value)} />
                </div>
              </div>
              <div>
                <label className="field-label">
                  {editUserId ? 'Password Baru (Kosongkan jika tidak ingin mengubah)' : 'Password Awal (Minimal 4 karakter)'}
                </label>
                <input
                  type="password"
                  className="input"
                  value={uPassword}
                  onChange={(e) => setUPassword(e.target.value)}
                  required={!editUserId}
                />
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                <input type="checkbox" checked={uActive} onChange={(e) => setUActive(e.target.checked)} /> Akun Aktif
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setUserModalOpen(false)}>Batal</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Menyimpan...' : 'Simpan Akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
