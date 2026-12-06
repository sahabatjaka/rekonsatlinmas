export type VillageStatus =
  | 'BELUM_HADIR'
  | 'HADIR'
  | 'PENDAMPINGAN_DESK'
  | 'DRAF_TERKUMPUL'
  | 'PDF_TERKIRIM'
  | 'REVISI_PDF'
  | 'TERVERIFIKASI';

export type UserRole = 'admin' | 'petugas';

export interface EventSettings {
  event_title: string;
  app_name: string;
  app_subtitle: string;
  app_badge: string;
  app_logo_data_url: string;
  kop_surat_data_url: string;
  doc_margin_top: string; // cm, default '3'
  doc_margin_right: string; // cm, default '3'
  doc_margin_bottom: string; // cm, default '3'
  doc_margin_left: string; // cm, default '3'
  surat_nomor: string;
  surat_tanggal: string;
  pdf_deadline: string;
  pic_name: string;
  pic_phone: string;
  pimpinan_jabatan: string;
  pimpinan_name: string;
  pimpinan_pangkat_nip: string;
  desk_count: string; // '4' default, range 1..12
  show_login_account_info: string; // 'true' | 'false'
  active_wilayah: string; // 'ALL' | 'AUTO' | '1' | '2' | '3' | '4' | '5'
  drive_root_folder_id: string;
  drive_root_folder_url?: string;
}

export interface WilayahSchedule {
  id: number;
  roman: string;
  name: string;
  date_iso: string;
  date_label: string;
  time_label: string;
  venue: string;
}

export interface KecamatanRecord {
  id: string;
  name: string;
  wilayah_id: number;
  desk_number: number; // 1..4
  kasi_trantib_hadir: boolean;
  kasi_trantib_name: string;
  kasi_trantib_phone: string;
  kasi_trantib_checkin_at: string;
  kasi_trantib_notes: string;
  kasi_trantib_checked_by: string;
}

export interface VillageRecord {
  id: string;
  kecamatan_id: string;
  kecamatan_name: string;
  wilayah_id: number;
  name: string;
  jenis: 'Desa' | 'Kelurahan';
  hadir: boolean;
  checkin_at: string;
  operator_name: string;
  operator_phone: string;
  operator_jabatan: string;
  checkin_by: string;
  bawa_laptop: boolean;
  bawa_sk_terakhir: boolean;
  bawa_fc_ktp: boolean;
  bawa_fc_aslinmas: boolean;
  kelengkapan_notes: string;
  status: VillageStatus;
  draf_awal_dibagikan: boolean;
  draf_awal_at: string;
  desk_assigned: number; // 1..4
  desk_started_at: string;
  desk_petugas_id: string;
  desk_petugas_name: string;
  anggota_sk_lama: number;
  anggota_sk_baru: number;
  anggota_aslinmas: number;
  anggota_kendala_nik: number;
  rekon_notes: string;
  draf_dikumpulkan_at: string;
  draf_file_url: string;
  draf_file_name: string;
  kode_upload: string;
  pdf_final_url: string;
  pdf_final_name: string;
  pdf_uploaded_at: string;
  pdf_upload_source: string;
  nomor_sk_final: string;
  tanggal_sk_final: string;
  verif_ttd_kades: boolean;
  verif_stempel: boolean;
  verif_sesuai_draf: boolean;
  verified_at: string;
  verified_by: string;
  verif_notes: string;
  updated_at: string;
}

export interface PdfSubmissionRecord {
  id: string;
  village_id: string;
  kecamatan_id: string;
  kecamatan_name: string;
  wilayah_id: number;
  village_name: string;
  version_number: number; // 1 = SK Awal, 2 = Revisi ke-1, dst.
  label: string;
  nomor_sk: string;
  tanggal_sk: string;
  file_name: string;
  file_url: string;
  upload_source: string; // 'PORTAL_OPERATOR' | 'PIC_ADMIN'
  uploaded_by: string;
  uploaded_at: string;
  revision_note: string;
}

export interface AppUser {
  id: string;
  username: string;
  full_name: string;
  role: UserRole;
  desk_number: number; // 0 = Registrasi, 1..4 = Desk 1..4, 99 = Admin
  phone: string;
  is_active: boolean;
  created_at: string;
}

export interface ActivityLog {
  id: number | string;
  village_id: string;
  kecamatan_id: string;
  actor_name: string;
  actor_role: string;
  action: string;
  detail: string;
  created_at: string;
}

export interface PublicAppState {
  settings: EventSettings;
  wilayah: WilayahSchedule[];
  kecamatan: KecamatanRecord[];
  villages: VillageRecord[];
  pdfSubmissions: PdfSubmissionRecord[];
  deskOfficers: { desk_number: number; names: string[] }[];
  serverTime: string;
  runtimeMode: 'gas' | 'local';
}

export const STATUS_META: Record<
  VillageStatus,
  { label: string; shortLabel: string; color: string; bg: string; border: string; step: number }
> = {
  BELUM_HADIR: {
    label: 'Belum Hadir',
    shortLabel: 'Belum Hadir',
    color: '#b91c1c',
    bg: '#fef2f2',
    border: '#fecaca',
    step: 0,
  },
  HADIR: {
    label: 'Hadir (Registrasi)',
    shortLabel: 'Hadir',
    color: '#1d4ed8',
    bg: '#eff6ff',
    border: '#bfdbfe',
    step: 1,
  },
  PENDAMPINGAN_DESK: {
    label: 'Pendampingan Desk',
    shortLabel: 'Pendampingan',
    color: '#b45309',
    bg: '#fffbeb',
    border: '#fde68a',
    step: 2,
  },
  DRAF_TERKUMPUL: {
    label: 'Draf SK Terkumpul',
    shortLabel: 'Draf Terkumpul',
    color: '#7c3aed',
    bg: '#f5f3ff',
    border: '#ddd6fe',
    step: 3,
  },
  PDF_TERKIRIM: {
    label: 'PDF Terkirim (Cek PIC)',
    shortLabel: 'PDF Terkirim',
    color: '#0369a1',
    bg: '#f0f9ff',
    border: '#bae6fd',
    step: 4,
  },
  REVISI_PDF: {
    label: 'Perlu Revisi PDF',
    shortLabel: 'Revisi PDF',
    color: '#c2410c',
    bg: '#fff7ed',
    border: '#fed7aa',
    step: 3,
  },
  TERVERIFIKASI: {
    label: 'SK Final Terverifikasi',
    shortLabel: 'Selesai',
    color: '#047857',
    bg: '#ecfdf5',
    border: '#a7f3d0',
    step: 5,
  },
};
