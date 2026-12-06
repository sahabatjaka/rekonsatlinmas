import type { EventSettings, WilayahSchedule } from '../types';
import masterSeed from './masterSeed.json';

export const DEFAULT_SETTINGS: EventSettings = {
  event_title:
    'Rapat Koordinasi Pendataan, Pemutakhiran, dan Rekonsiliasi Data Satlinmas',
  app_name: 'SIREKON SATLINMAS 2026',
  app_subtitle: 'Sistem Registrasi, Pendataan Desk, & Rekapitulasi SK Final Satlinmas',
  app_badge: 'SATPOL PP KAB. TANGERANG',
  app_logo_data_url: '',
  kop_surat_data_url: '',
  doc_margin_top: '3',
  doc_margin_right: '3',
  doc_margin_bottom: '3',
  doc_margin_left: '3',
  surat_nomor: '',
  surat_tanggal: '1 Desember 2026',
  pdf_deadline: '2026-12-16',
  pic_name: 'PIC Bidang Linmas Satpol PP Kab. Tangerang',
  pic_phone: '',
  pimpinan_jabatan: 'Kepala Satuan Polisi Pamong Praja Kabupaten Tangerang',
  pimpinan_name: 'AJI JANUARDHI NUROGO, S.E., M.M.',
  pimpinan_pangkat_nip: 'Pembina Utama Muda (IV/c)\nNIP. 19730129 199901 1 001',
  desk_count: '4',
  show_login_account_info: 'true',
  active_wilayah: 'AUTO',
  drive_root_folder_id: '',
  drive_root_folder_url: '',
};

export interface MasterKecamatanSeed {
  id: string;
  name: string;
  wilayah_id: number;
  desk_number: number;
  villages: { name: string; jenis: 'Desa' | 'Kelurahan' }[];
}

export const WILAYAH_SCHEDULES: WilayahSchedule[] = masterSeed.wilayah as WilayahSchedule[];
export const MASTER_KECAMATAN_SEED: MasterKecamatanSeed[] =
  masterSeed.kecamatan as MasterKecamatanSeed[];

export function detectDefaultWilayahId(now = new Date()): string {
  const iso = now.toISOString().slice(0, 10);
  const found = WILAYAH_SCHEDULES.find((w) => w.date_iso === iso);
  if (found) return String(found.id);
  if (iso < '2026-12-07') return '1';
  if (iso > '2026-12-11') return 'ALL';
  return '1';
}
