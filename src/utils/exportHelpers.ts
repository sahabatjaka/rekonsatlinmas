import type {
  EventSettings,
  KecamatanRecord,
  PublicAppState,
  VillageRecord,
  WilayahSchedule,
} from '../types';
import { STATUS_META } from '../types';

export function getDeskNumbers(deskCountRaw?: string | number): number[] {
  const n = Math.max(1, Math.min(12, Number(deskCountRaw || 4) || 4));
  return Array.from({ length: n }, (_, i) => i + 1);
}

export function formatWilayahDateIndo(w?: WilayahSchedule | null): string {
  if (!w) return '';
  const iso = String(w.date_iso || '').trim();
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) {
    const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const months = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
    ];
    return `${days[dt.getDay()]}, ${Number(m[3])} ${months[Number(m[2]) - 1] || m[2]} ${m[1]}`;
  }
  return w.date_label || '';
}

export function countKelengkapan(v: VillageRecord): number {
  return (
    (v.bawa_laptop ? 1 : 0) +
    (v.bawa_sk_terakhir ? 1 : 0) +
    (v.bawa_fc_ktp ? 1 : 0) +
    (v.bawa_fc_aslinmas ? 1 : 0)
  );
}

export function missingKelengkapanLabels(v: VillageRecord): string[] {
  const missing: string[] = [];
  if (!v.bawa_laptop) missing.push('Laptop');
  if (!v.bawa_sk_terakhir) missing.push('SK Terakhir');
  if (!v.bawa_fc_ktp) missing.push('FC KTP');
  if (!v.bawa_fc_aslinmas) missing.push('FC ASLINMAS');
  return missing;
}

export function formatDeadlineIndo(iso: string): string {
  if (!iso) return '-';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  const m = Number(parts[1]) - 1;
  return `${Number(parts[2])} ${months[m] || parts[1]} ${parts[0]}`;
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number | boolean)[][]): void {
  const escape = (cell: string | number | boolean) => {
    const s = String(cell ?? '');
    if (/[",\n\r;]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csvBody = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\r\n');
  const blob = new Blob(['\uFEFF' + csvBody], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportVillagesCsv(villages: VillageRecord[], wilayahList: WilayahSchedule[], label: string): void {
  const wMap = new Map(wilayahList.map((w) => [w.id, w]));
  const headers = [
    'No',
    'Wilayah',
    'Tanggal Jadwal',
    'Kecamatan',
    'Jenis',
    'Desa/Kelurahan',
    'Desk',
    'Kehadiran',
    'Jam Check-In',
    'Nama Operator',
    'Jabatan Operator',
    'No HP/WA Operator',
    'Bawa Laptop',
    'Bawa SK Terakhir',
    'Bawa FC KTP',
    'Bawa FC ASLINMAS',
    'Kelengkapan (x/4)',
    'Draf Awal Dibagikan',
    'Status Pengerjaan',
    'Petugas Desk',
    'Anggota SK Lama',
    'Anggota SK Baru',
    'Anggota Kartu ASLINMAS',
    'Kendala NIK/Berkas',
    'Catatan Rekonsiliasi',
    'Waktu Draf Terkumpul',
    'Kode Upload',
    'Nomor SK Final',
    'Tanggal SK Final',
    'Nama File PDF Final',
    'Waktu Upload PDF',
    'Verif TTD Kades/Lurah',
    'Verif Stempel',
    'Verif Sesuai Draf',
    'Verifikator PIC',
    'Catatan Verifikasi',
  ];

  const rows = villages.map((v, idx) => {
    const w = wMap.get(v.wilayah_id);
    const kCount = countKelengkapan(v);
    return [
      idx + 1,
      w ? w.name : `Wilayah ${v.wilayah_id}`,
      w ? formatWilayahDateIndo(w) : '',
      v.kecamatan_name,
      v.jenis,
      v.name,
      `Desk ${v.desk_assigned}`,
      v.hadir ? 'HADIR' : 'BELUM HADIR',
      v.checkin_at,
      v.operator_name,
      v.operator_jabatan,
      v.operator_phone,
      v.bawa_laptop ? 'Ya' : 'Tidak',
      v.bawa_sk_terakhir ? 'Ya' : 'Tidak',
      v.bawa_fc_ktp ? 'Ya' : 'Tidak',
      v.bawa_fc_aslinmas ? 'Ya' : 'Tidak',
      `${kCount}/4`,
      v.draf_awal_dibagikan ? 'Sudah' : 'Belum',
      v.status,
      v.desk_petugas_name,
      v.anggota_sk_lama,
      v.anggota_sk_baru,
      v.anggota_aslinmas,
      v.anggota_kendala_nik,
      v.rekon_notes,
      v.draf_dikumpulkan_at,
      v.kode_upload || '-',
      v.nomor_sk_final,
      v.tanggal_sk_final,
      v.pdf_final_name,
      v.pdf_uploaded_at,
      v.verif_ttd_kades ? 'Ya' : 'Belum',
      v.verif_stempel ? 'Ya' : 'Belum',
      v.verif_sesuai_draf ? 'Ya' : 'Belum',
      v.verified_by,
      v.verif_notes,
    ];
  });

  downloadCsv(`Rekap_Satlinmas_${label}_${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
}

export function exportKasiTrantibCsv(kecamatanList: KecamatanRecord[], wilayahList: WilayahSchedule[]): void {
  const wMap = new Map(wilayahList.map((w) => [w.id, w]));
  const headers = [
    'No',
    'Wilayah',
    'Tanggal',
    'Kecamatan',
    'Desk Pendamping',
    'Kehadiran Kasi Trantib',
    'Nama Kasi Trantib',
    'No HP/WA',
    'Waktu Hadir',
    'Catatan',
  ];
  const rows = kecamatanList.map((k, idx) => {
    const w = wMap.get(k.wilayah_id);
    return [
      idx + 1,
      w ? w.name : `Wilayah ${k.wilayah_id}`,
      w ? formatWilayahDateIndo(w) : '',
      k.name,
      `Desk ${k.desk_number}`,
      k.kasi_trantib_hadir ? 'HADIR' : 'BELUM HADIR',
      k.kasi_trantib_name,
      k.kasi_trantib_phone,
      k.kasi_trantib_checkin_at,
      k.kasi_trantib_notes,
    ];
  });
  downloadCsv(`Daftar_Hadir_Kasi_Trantib_${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
}

export function normalizeWaPhone(rawPhone: string): string {
  const digits = String(rawPhone || '').replace(/\D+/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return '62' + digits.slice(1);
  if (digits.startsWith('8')) return '62' + digits;
  return digits;
}

export function buildOperatorWaMessage(
  v: VillageRecord,
  settings: EventSettings,
  portalUrl: string,
  overrides?: { skBaru?: number; verifNotes?: string; forceMode?: 'revisi' | 'terverifikasi' | 'panduan' }
): string {
  const skBaru = overrides?.skBaru !== undefined ? overrides.skBaru : v.anggota_sk_baru;
  const verifNotes = overrides?.verifNotes !== undefined ? overrides.verifNotes : v.verif_notes;
  const mode =
    overrides?.forceMode ||
    (v.status === 'REVISI_PDF'
      ? 'revisi'
      : v.status === 'TERVERIFIKASI'
      ? 'terverifikasi'
      : 'panduan');

  if (mode === 'revisi') {
    return [
      `*PEMBERITAHUAN REVISI SK FINAL SATLINMAS 2026*`,
      `Yth. ${v.operator_name || 'Operator'} (${v.jenis} ${v.name}, Kec. ${v.kecamatan_name}),`,
      ``,
      `Dokumen SK Final PDF yang diunggah sebelumnya perlu dilakukan perbaikan dengan catatan dari PIC Bidang Linmas:`,
      `_${verifNotes || 'Mohon pastikan TTD Kepala Desa/Lurah, stempel resmi, dan kelengkapan halaman jelas terbaca.'}_`,
      ``,
      `Silakan unggah kembali versi revisi pada menu *"Kirim SK Final (PDF)"* -> pilih Kecamatan & Desa/Kelurahan -> klik *"Unggah Revisi SK Final"*:`,
      `Link: ${portalUrl}`,
      `Batas Akhir: *${formatDeadlineIndo(settings.pdf_deadline)}*`,
      settings.pic_phone ? `Narahubung: ${settings.pic_name} (${settings.pic_phone}).` : `Narahubung: ${settings.pic_name}.`,
    ].join('\n');
  }

  if (mode === 'terverifikasi') {
    return [
      `*KONFIRMASI VERIFIKASI SK FINAL SATLINMAS 2026*`,
      `Yth. ${v.operator_name || 'Operator'} (${v.jenis} ${v.name}, Kec. ${v.kecamatan_name}),`,
      ``,
      `Terima kasih. Dokumen SK Final Satlinmas (${v.pdf_final_name || 'PDF'}) telah diperiksa dan dinyatakan *SAH / TERVERIFIKASI* oleh Bidang Linmas Satpol PP Kab. Tangerang.`,
      settings.pic_phone ? `Narahubung: ${settings.pic_name} (${settings.pic_phone}).` : `Narahubung: ${settings.pic_name}.`,
    ].join('\n');
  }

  return [
    `*PANDUAN PENYELESAIAN SK SATLINMAS 2026*`,
    `Wilayah: ${v.jenis} ${v.name}, Kec. ${v.kecamatan_name}`,
    `Yth. ${v.operator_name || 'Operator Desa/Kelurahan'},`,
    skBaru > 0 ? `Rekap Data Terkini: *${skBaru} Anggota Satlinmas*` : '',
    ``,
    `*LANGKAH SELANJUTNYA:*`,
    `1. Cetak Draf SK terbaru hasil pendampingan di Desk ${v.desk_assigned}.`,
    `2. Mintakan Tanda Tangan Kepala Desa/Lurah dan dibubuhi Stempel Resmi.`,
    `3. Scan dokumen menjadi 1 file PDF yang jelas & terbaca.`,
    `4. Unggah PDF pada menu *"Kirim SK Final (PDF)"* di aplikasi (cukup pilih Kecamatan & Desa/Kelurahan Anda):`,
    `   Link: ${portalUrl}`,
    `5. Batas Akhir Unggah PDF: *${formatDeadlineIndo(settings.pdf_deadline)}*`,
    settings.pic_phone
      ? `6. Jika ada kendala, hubungi ${settings.pic_name} (${settings.pic_phone}).`
      : `6. Jika ada kendala, hubungi ${settings.pic_name}.`,
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');
}

export function buildWaDirectLink(phone: string, message: string): string {
  const normalized = normalizeWaPhone(phone);
  const encoded = encodeURIComponent(message);
  return normalized ? `https://wa.me/${normalized}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function isValidImageDataUrl(raw?: string): boolean {
  const s = String(raw || '').trim();
  if (!s) return false;
  if (!/^data:image\/[a-zA-Z0-9+.-]+;base64,[A-Za-z0-9+/=]+$/.test(s)) return false;
  return s.indexOf('data:image/', 15) === -1;
}

export function resizeImageToDataUrl(
  file: File,
  maxWidth: number,
  maxHeight: number,
  preferPng = false
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const src = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('File bukan gambar yang valid.'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / (img.width || maxWidth), maxHeight / (img.height || maxHeight));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        if (!preferPng) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
        }
        ctx.drawImage(img, 0, 0, w, h);
        if (preferPng) {
          const pngUrl = canvas.toDataURL('image/png');
          if (pngUrl.length <= 45000) {
            resolve(pngUrl);
            return;
          }
          // Shrink once more for large photo-like logos to keep PNG crisp and compact
          const maxSmall = 128;
          const s2 = Math.min(1, maxSmall / w, maxSmall / h);
          const cw = Math.max(1, Math.round(w * s2));
          const ch = Math.max(1, Math.round(h * s2));
          const c2 = document.createElement('canvas');
          c2.width = cw;
          c2.height = ch;
          const ctx2 = c2.getContext('2d');
          if (ctx2) {
            ctx2.drawImage(canvas, 0, 0, cw, ch);
            const smallerPng = c2.toDataURL('image/png');
            if (smallerPng.length <= 55000) {
              resolve(smallerPng);
              return;
            }
          }
          resolve(canvas.toDataURL('image/jpeg', 0.85));
          return;
        }
        let q = 0.86;
        let out = canvas.toDataURL('image/jpeg', q);
        while (out.length > 90000 && q > 0.52) {
          q -= 0.1;
          out = canvas.toDataURL('image/jpeg', q);
        }
        resolve(out);
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface DocumentMarginsCm {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

function clampMarginCm(raw: unknown, fallback = 3): number {
  const n = Number(String(raw ?? '').replace(',', '.'));
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.round(Math.min(6, Math.max(0.5, n)) * 10) / 10;
}

export function getDocumentMarginsCm(settings?: Partial<EventSettings>): DocumentMarginsCm {
  return {
    top: clampMarginCm(settings?.doc_margin_top, 3),
    right: clampMarginCm(settings?.doc_margin_right, 3),
    bottom: clampMarginCm(settings?.doc_margin_bottom, 3),
    left: clampMarginCm(settings?.doc_margin_left, 3),
  };
}

export function formatMarginsLabel(m: DocumentMarginsCm): string {
  if (m.top === m.right && m.right === m.bottom && m.bottom === m.left) {
    return `${m.top} cm`;
  }
  return `Atas ${m.top} / Kanan ${m.right} / Bawah ${m.bottom} / Kiri ${m.left} cm`;
}

function buildExcelA4Workbook(options: {
  sheetName: string;
  title: string;
  subtitle: string;
  settings: EventSettings;
  headers: string[];
  rows: (string | number)[][];
  numericCols?: number[];
  orientation?: 'Portrait' | 'Landscape';
}): string {
  const orientation = options.orientation || 'Portrait';
  const margins = getDocumentMarginsCm(options.settings);
  const toIn = (cm: number) => (cm / 2.54).toFixed(4);
  const numSet = new Set(options.numericCols || []);
  const colSpan = Math.max(1, options.headers.length);
  const nowStr = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const pangkatLines = String(options.settings.pimpinan_pangkat_nip || '')
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  const thCells = options.headers
    .map(
      (h) =>
        `<th style="background:#1e293b;color:#ffffff;font-weight:bold;font-family:Arial,sans-serif;font-size:11pt;border:1pt solid #000000;padding:5pt 6pt;text-align:center;vertical-align:middle;">${escapeHtml(
          h
        )}</th>`
    )
    .join('');

  const bodyRows = options.rows
    .map((r, rIdx) => {
      const bg = rIdx % 2 === 1 ? '#f8fafc' : '#ffffff';
      const tds = r
        .map((val, cIdx) => {
          const isNum = numSet.has(cIdx);
          return `<td style="background:${bg};font-family:Arial,sans-serif;font-size:11pt;border:0.5pt solid #334155;padding:4pt 6pt;vertical-align:top;${
            isNum ? 'text-align:center;mso-number-format:"0";' : 'text-align:left;mso-number-format:"\\@";'
          }">${escapeHtml(val)}</td>`;
        })
        .join('');
      return `<tr>${tds}</tr>`;
    })
    .join('');

  const signColOffset = Math.max(1, colSpan - 3);

  return [
    `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">`,
    `<head>`,
    `<meta http-equiv="Content-Type" content="text/html; charset=utf-8" />`,
    `<!--[if gte mso 9]><xml>`,
    `<x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet>`,
    `<x:Name>${escapeHtml(options.sheetName.slice(0, 31))}</x:Name>`,
    `<x:WorksheetOptions>`,
    `<x:PageSetup>`,
    `<x:Layout x:Orientation="${orientation}"/>`,
    `<x:Header x:Margin="0.59"/>`,
    `<x:Footer x:Margin="0.59"/>`,
    `<x:PageMargins x:Bottom="${toIn(margins.bottom)}" x:Left="${toIn(margins.left)}" x:Right="${toIn(margins.right)}" x:Top="${toIn(margins.top)}"/>`,
    `</x:PageSetup>`,
    `<x:FitToPage/>`,
    `<x:Print>`,
    `<x:ValidPrinterInfo/>`,
    `<x:PaperSizeIndex>9</x:PaperSizeIndex>`,
    `<x:Scale>100</x:Scale>`,
    `<x:FitWidth>1</x:FitWidth>`,
    `<x:FitHeight>0</x:FitHeight>`,
    `<x:HorizontalResolution>600</x:HorizontalResolution>`,
    `<x:VerticalResolution>600</x:VerticalResolution>`,
    `</x:Print>`,
    `<x:Selected/>`,
    `<x:ProtectContents>False</x:ProtectContents>`,
    `<x:ProtectObjects>False</x:ProtectObjects>`,
    `<x:ProtectScenarios>False</x:ProtectScenarios>`,
    `</x:WorksheetOptions>`,
    `</x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook>`,
    `</xml><![endif]-->`,
    `<style>`,
    `@page { size: A4 ${orientation.toLowerCase()}; margin: ${margins.top}cm ${margins.right}cm ${margins.bottom}cm ${margins.left}cm; }`,
    `body, table, td, th { font-family: Arial, Helvetica, sans-serif; font-size: 11pt; }`,
    `table { border-collapse: collapse; width: 100%; }`,
    `</style>`,
    `</head>`,
    `<body>`,
    `<table>`,
    `<tr><td colspan="${colSpan}" style="text-align:center;font-weight:bold;font-size:12pt;font-family:Arial,sans-serif;">PEMERINTAH KABUPATEN TANGERANG</td></tr>`,
    `<tr><td colspan="${colSpan}" style="text-align:center;font-weight:bold;font-size:14pt;font-family:Arial,sans-serif;">SATUAN POLISI PAMONG PRAJA</td></tr>`,
    `<tr><td colspan="${colSpan}" style="text-align:center;font-size:10pt;font-family:Arial,sans-serif;border-bottom:2pt solid #000000;padding-bottom:4pt;">Bidang Perlindungan Masyarakat (Linmas) • ${escapeHtml(
      options.settings.app_name || 'SIREKON SATLINMAS 2026'
    )}</td></tr>`,
    `<tr><td colspan="${colSpan}" style="height:8pt;"></td></tr>`,
    `<tr><td colspan="${colSpan}" style="text-align:center;font-weight:bold;font-size:12pt;font-family:Arial,sans-serif;">${escapeHtml(
      options.title
    )}</td></tr>`,
    `<tr><td colspan="${colSpan}" style="text-align:center;font-size:11pt;font-family:Arial,sans-serif;">${escapeHtml(
      options.settings.event_title
    )}</td></tr>`,
    `<tr><td colspan="${colSpan}" style="text-align:center;font-size:11pt;font-family:Arial,sans-serif;">${escapeHtml(
      options.subtitle
    )}</td></tr>`,
    `<tr><td colspan="${colSpan}" style="height:8pt;"></td></tr>`,
    `<thead><tr>${thCells}</tr></thead>`,
    `<tbody>${bodyRows}</tbody>`,
    `<tr><td colspan="${colSpan}" style="height:14pt;"></td></tr>`,
    `<tr><td colspan="${signColOffset}"></td><td colspan="${colSpan - signColOffset}" style="text-align:center;font-family:Arial,sans-serif;font-size:11pt;">Tigaraksa, ${escapeHtml(
      nowStr
    )}</td></tr>`,
    `<tr><td colspan="${signColOffset}"></td><td colspan="${colSpan - signColOffset}" style="text-align:center;font-weight:bold;font-family:Arial,sans-serif;font-size:11pt;">${escapeHtml(
      options.settings.pimpinan_jabatan || 'Kepala Satuan Polisi Pamong Praja Kabupaten Tangerang'
    )}</td></tr>`,
    `<tr><td colspan="${colSpan}" style="height:36pt;"></td></tr>`,
    `<tr><td colspan="${signColOffset}"></td><td colspan="${colSpan - signColOffset}" style="text-align:center;font-weight:bold;text-decoration:underline;font-family:Arial,sans-serif;font-size:11pt;">${escapeHtml(
      options.settings.pimpinan_name || 'AJI JANUARDHI NUROGO, S.E., M.M.'
    )}</td></tr>`,
    ...pangkatLines.map(
      (line) =>
        `<tr><td colspan="${signColOffset}"></td><td colspan="${colSpan - signColOffset}" style="text-align:center;font-family:Arial,sans-serif;font-size:11pt;">${escapeHtml(
          line
        )}</td></tr>`
    ),
    `</table>`,
    `</body></html>`,
  ].join('\r\n');
}

function triggerExcelDownload(filename: string, htmlWorkbook: string): void {
  const blob = new Blob(['\uFEFF' + htmlWorkbook], {
    type: 'application/vnd.ms-excel;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportVillagesExcelA4(
  villages: VillageRecord[],
  wilayahList: WilayahSchedule[],
  settings: EventSettings,
  label: string,
  orientation: 'Portrait' | 'Landscape' = 'Portrait'
): void {
  const wMap = new Map(wilayahList.map((w) => [w.id, w]));
  const headers = [
    'No',
    'Wilayah',
    'Kecamatan',
    'Desa/Kelurahan',
    'Desk',
    'Kehadiran & Operator',
    'Berkas',
    'Status Progres',
    'SK Lama',
    'SK Baru',
    'Kartu ASLINMAS',
    'PDF SK Final / Catatan',
  ];

  const rows = villages.map((v, idx) => {
    const w = wMap.get(v.wilayah_id);
    const kCount = countKelengkapan(v);
    const operatorInfo = v.hadir
      ? `HADIR (${v.operator_name || '-'}, ${v.operator_phone || '-'})`
      : 'BELUM HADIR';
    const pdfInfo = v.pdf_final_name
      ? `${v.pdf_final_name}${v.nomor_sk_final ? ` | No: ${v.nomor_sk_final}` : ''}`
      : v.rekon_notes || '-';
    return [
      idx + 1,
      w ? w.roman : `Wil. ${v.wilayah_id}`,
      v.kecamatan_name,
      `${v.jenis} ${v.name}`,
      `Desk ${v.desk_assigned}`,
      operatorInfo,
      `${kCount}/4`,
      STATUS_META[v.status]?.label || v.status,
      v.anggota_sk_lama,
      v.anggota_sk_baru,
      v.anggota_aslinmas,
      pdfInfo,
    ];
  });

  const marginLabel = formatMarginsLabel(getDocumentMarginsCm(settings));
  const html = buildExcelA4Workbook({
    sheetName: `Rekap_${label}`,
    title: `REKAPITULASI PROGRES REKONSILIASI SATLINMAS (${label})`,
    subtitle: `Format A4 Siap Cetak • Margin ${marginLabel} • Arial 11pt • Batas Akhir SK Final: ${formatDeadlineIndo(
      settings.pdf_deadline
    )}`,
    settings,
    headers,
    rows,
    numericCols: [0, 8, 9, 10],
    orientation,
  });

  triggerExcelDownload(
    `Rekap_Satlinmas_${label}_A4_${new Date().toISOString().slice(0, 10)}.xls`,
    html
  );
}

export function exportKasiTrantibExcelA4(
  kecamatanList: KecamatanRecord[],
  wilayahList: WilayahSchedule[],
  settings: EventSettings,
  orientation: 'Portrait' | 'Landscape' = 'Portrait'
): void {
  const wMap = new Map(wilayahList.map((w) => [w.id, w]));
  const headers = [
    'No',
    'Wilayah',
    'Tanggal Jadwal',
    'Kecamatan',
    'Desk',
    'Kehadiran Kasi Trantib',
    'Nama Kasi Trantib',
    'No. HP/WA',
    'Jam Hadir',
    'Catatan',
  ];
  const rows = kecamatanList.map((k, idx) => {
    const w = wMap.get(k.wilayah_id);
    return [
      idx + 1,
      w ? w.name : `Wilayah ${k.wilayah_id}`,
      formatWilayahDateIndo(w),
      k.name,
      `Desk ${k.desk_number}`,
      k.kasi_trantib_hadir ? 'HADIR' : 'BELUM HADIR',
      k.kasi_trantib_name || '-',
      k.kasi_trantib_phone || '-',
      k.kasi_trantib_checkin_at ? k.kasi_trantib_checkin_at.slice(11, 16) + ' WIB' : '-',
      k.kasi_trantib_notes || '-',
    ];
  });

  const marginLabel = formatMarginsLabel(getDocumentMarginsCm(settings));
  const html = buildExcelA4Workbook({
    sheetName: 'Daftar_Hadir_Kasi_Trantib',
    title: 'DAFTAR HADIR KASI TRANTIB KECAMATAN',
    subtitle: `Format A4 Siap Cetak • Margin ${marginLabel} • Arial 11pt • Dicetak ${new Date().toLocaleDateString('id-ID')}`,
    settings,
    headers,
    rows,
    numericCols: [0],
    orientation,
  });

  triggerExcelDownload(
    `Daftar_Hadir_Kasi_Trantib_A4_${new Date().toISOString().slice(0, 10)}.xls`,
    html
  );
}

export function buildProgressWhatsAppReport(params: {
  state: PublicAppState;
  roleLabel: string;
  actorName: string;
  selectedWilayahId: number | 'ALL';
  deskFilter?: number | 'ALL';
}): string {
  const { state, roleLabel, actorName, selectedWilayahId, deskFilter = 'ALL' } = params;
  const wObj =
    selectedWilayahId === 'ALL'
      ? null
      : state.wilayah.find((w) => w.id === selectedWilayahId) || null;

  const baseVillages =
    selectedWilayahId === 'ALL'
      ? state.villages
      : state.villages.filter((v) => v.wilayah_id === selectedWilayahId);
  const scopedVillages =
    deskFilter === 'ALL'
      ? baseVillages
      : baseVillages.filter((v) => v.desk_assigned === deskFilter);

  const scopedKec =
    selectedWilayahId === 'ALL'
      ? state.kecamatan
      : state.kecamatan.filter((k) => k.wilayah_id === selectedWilayahId);

  const totalDesa = scopedVillages.length;
  const hadir = scopedVillages.filter((v) => v.hadir).length;
  const belumHadir = totalDesa - hadir;
  const pendampingan = scopedVillages.filter((v) => v.status === 'PENDAMPINGAN_DESK').length;
  const draf = scopedVillages.filter((v) =>
    ['DRAF_TERKUMPUL', 'PDF_TERKIRIM', 'REVISI_PDF', 'TERVERIFIKASI'].includes(v.status)
  ).length;
  const pdfSent = scopedVillages.filter((v) =>
    ['PDF_TERKIRIM', 'REVISI_PDF', 'TERVERIFIKASI'].includes(v.status)
  ).length;
  const verif = scopedVillages.filter((v) => v.status === 'TERVERIFIKASI').length;
  const berkasLengkap = scopedVillages.filter((v) => v.hadir && countKelengkapan(v) === 4).length;

  const skLama = scopedVillages.reduce((s, v) => s + (v.anggota_sk_lama || 0), 0);
  const skBaru = scopedVillages.reduce((s, v) => s + (v.anggota_sk_baru || 0), 0);
  const aslinmas = scopedVillages.reduce((s, v) => s + (v.anggota_aslinmas || 0), 0);
  const kasiHadir = scopedKec.filter((k) => k.kasi_trantib_hadir).length;

  const kecMap = new Map<string, { total: number; hadir: number; draf: number; pdf: number }>();
  scopedVillages.forEach((v) => {
    const cur = kecMap.get(v.kecamatan_name) || { total: 0, hadir: 0, draf: 0, pdf: 0 };
    cur.total += 1;
    if (v.hadir) cur.hadir += 1;
    if (['DRAF_TERKUMPUL', 'PDF_TERKIRIM', 'REVISI_PDF', 'TERVERIFIKASI'].includes(v.status)) cur.draf += 1;
    if (['PDF_TERKIRIM', 'REVISI_PDF', 'TERVERIFIKASI'].includes(v.status)) cur.pdf += 1;
    kecMap.set(v.kecamatan_name, cur);
  });

  const nowWib = new Date().toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const lines: string[] = [
    `*LAPORAN PROGRES ${state.settings.app_name || 'SIREKON SATLINMAS 2026'}*`,
    `${state.settings.event_title}`,
    `Cakupan: *${wObj ? `${wObj.name} (${formatWilayahDateIndo(wObj)})` : 'Semua Wilayah (I - V)'}*${
      deskFilter !== 'ALL' ? ` | *Desk ${deskFilter}*` : ''
    }`,
    `Pelapor: ${actorName} (${roleLabel})`,
    `Waktu: ${nowWib} WIB`,
    ``,
    `*RINGKASAN PROGRES:*`,
    `• Kehadiran Kasi Trantib: *${kasiHadir}/${scopedKec.length} Kec.*`,
    `• Kehadiran Desa/Kelurahan: *${hadir}/${totalDesa}* (Belum hadir: ${belumHadir})`,
    `• Berkas Lengkap (4/4): *${berkasLengkap}/${hadir}* hadir`,
    `• Sedang Pendampingan Desk: *${pendampingan}*`,
    `• Draf SK Terkumpul: *${draf}/${totalDesa}*`,
    `• SK Final PDF Terkirim: *${pdfSent}/${totalDesa}* (Terverifikasi: *${verif}*)`,
    ``,
    `*REKAP PERSONEL SATLINMAS:*`,
    `• Anggota SK Lama: *${skLama.toLocaleString('id-ID')}*`,
    `• Anggota SK Baru: *${skBaru.toLocaleString('id-ID')}*`,
    `• Memiliki Kartu ASLINMAS: *${aslinmas.toLocaleString('id-ID')}*`,
  ];

  if (kecMap.size > 0 && kecMap.size <= 15) {
    lines.push(``);
    lines.push(`*RINCIAN PER KECAMATAN:*`);
    Array.from(kecMap.entries()).forEach(([kecName, st]) => {
      lines.push(`- ${kecName}: Hadir ${st.hadir}/${st.total} | Draf ${st.draf} | PDF ${st.pdf}`);
    });
  } else {
    const deskNums = getDeskNumbers(state.settings.desk_count);
    lines.push(``);
    lines.push(`*BEBAN PER DESK:*`);
    deskNums.forEach((d) => {
      const dv = baseVillages.filter((v) => v.desk_assigned === d);
      const dd = dv.filter((v) =>
        ['DRAF_TERKUMPUL', 'PDF_TERKIRIM', 'REVISI_PDF', 'TERVERIFIKASI'].includes(v.status)
      ).length;
      const dh = dv.filter((v) => v.hadir).length;
      lines.push(`- Desk ${d}: Hadir ${dh}/${dv.length} | Draf ${dd}/${dv.length}`);
    });
  }

  lines.push(``);
  lines.push(`_Batas Akhir Unggah SK Final PDF: ${formatDeadlineIndo(state.settings.pdf_deadline)}_`);
  return lines.join('\n');
}
