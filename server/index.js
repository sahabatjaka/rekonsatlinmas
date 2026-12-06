import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { exec } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const app = express();
const PORT = Number(process.env.PORT || 3500);
const UPLOAD_DIR = path.join(__dirname, 'uploads');
const DB_PATH = path.join(__dirname, 'sirekon_local.db');
const SALT = 'SIREKON_HASH_SALT_2026';

fs.mkdirSync(UPLOAD_DIR, { recursive: true });
fs.mkdirSync(path.join(UPLOAD_DIR, '01_Draf_SK'), { recursive: true });
fs.mkdirSync(path.join(UPLOAD_DIR, '02_SK_Final_PDF'), { recursive: true });

const masterSeed = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'src', 'data', 'masterSeed.json'), 'utf8')
);

const db = new DatabaseSync(DB_PATH);

function nowWibIso() {
  const now = new Date();
  const wib = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return wib.toISOString().replace('T', ' ').slice(0, 19) + ' WIB';
}

function hashPassword(plain) {
  return crypto
    .createHash('sha256')
    .update(`${SALT}::${String(plain || '')}`, 'utf8')
    .digest('hex');
}

function generateUploadCode(kecamatanName) {
  let prefix = String(kecamatanName || 'TGR')
    .replace(/[^a-zA-Z]/g, '')
    .toUpperCase()
    .slice(0, 3);
  while (prefix.length < 3) prefix += 'X';
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return prefix + suffix;
}

function maskPhone(phone) {
  const s = String(phone || '').trim();
  if (!s) return '';
  if (s.length <= 6) return '••••';
  return s.slice(0, 4) + '••••' + s.slice(-3);
}

function sanitizePart(str) {
  return String(str || '').replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
}

function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );
    CREATE TABLE IF NOT EXISTS wilayah (
      id INTEGER PRIMARY KEY,
      roman TEXT,
      name TEXT,
      date_iso TEXT,
      date_label TEXT,
      time_label TEXT,
      venue TEXT
    );
    CREATE TABLE IF NOT EXISTS kecamatan (
      id TEXT PRIMARY KEY,
      name TEXT,
      wilayah_id INTEGER,
      desk_number INTEGER,
      kasi_trantib_hadir INTEGER DEFAULT 0,
      kasi_trantib_name TEXT DEFAULT '',
      kasi_trantib_phone TEXT DEFAULT '',
      kasi_trantib_checkin_at TEXT DEFAULT '',
      kasi_trantib_notes TEXT DEFAULT '',
      kasi_trantib_checked_by TEXT DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS villages (
      id TEXT PRIMARY KEY,
      kecamatan_id TEXT,
      kecamatan_name TEXT,
      wilayah_id INTEGER,
      name TEXT,
      jenis TEXT,
      hadir INTEGER DEFAULT 0,
      checkin_at TEXT DEFAULT '',
      operator_name TEXT DEFAULT '',
      operator_phone TEXT DEFAULT '',
      operator_jabatan TEXT DEFAULT '',
      checkin_by TEXT DEFAULT '',
      bawa_laptop INTEGER DEFAULT 0,
      bawa_sk_terakhir INTEGER DEFAULT 0,
      bawa_fc_ktp INTEGER DEFAULT 0,
      bawa_fc_aslinmas INTEGER DEFAULT 0,
      kelengkapan_notes TEXT DEFAULT '',
      status TEXT DEFAULT 'BELUM_HADIR',
      draf_awal_dibagikan INTEGER DEFAULT 0,
      draf_awal_at TEXT DEFAULT '',
      desk_assigned INTEGER DEFAULT 1,
      desk_started_at TEXT DEFAULT '',
      desk_petugas_id TEXT DEFAULT '',
      desk_petugas_name TEXT DEFAULT '',
      anggota_sk_lama INTEGER DEFAULT 0,
      anggota_sk_baru INTEGER DEFAULT 0,
      anggota_aslinmas INTEGER DEFAULT 0,
      anggota_kendala_nik INTEGER DEFAULT 0,
      rekon_notes TEXT DEFAULT '',
      draf_dikumpulkan_at TEXT DEFAULT '',
      draf_file_url TEXT DEFAULT '',
      draf_file_name TEXT DEFAULT '',
      kode_upload TEXT,
      pdf_final_url TEXT DEFAULT '',
      pdf_final_name TEXT DEFAULT '',
      pdf_uploaded_at TEXT DEFAULT '',
      pdf_upload_source TEXT DEFAULT '',
      nomor_sk_final TEXT DEFAULT '',
      tanggal_sk_final TEXT DEFAULT '',
      verif_ttd_kades INTEGER DEFAULT 0,
      verif_stempel INTEGER DEFAULT 0,
      verif_sesuai_draf INTEGER DEFAULT 0,
      verified_at TEXT DEFAULT '',
      verified_by TEXT DEFAULT '',
      verif_notes TEXT DEFAULT '',
      updated_at TEXT DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE,
      password_hash TEXT,
      full_name TEXT,
      role TEXT,
      desk_number INTEGER,
      phone TEXT DEFAULT '',
      is_active INTEGER DEFAULT 1,
      created_at TEXT
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_json TEXT,
      expires_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS activity_logs (
      id TEXT PRIMARY KEY,
      village_id TEXT,
      kecamatan_id TEXT,
      actor_name TEXT,
      actor_role TEXT,
      action TEXT,
      detail TEXT,
      created_at TEXT
    );
    CREATE TABLE IF NOT EXISTS pdf_submissions (
      id TEXT PRIMARY KEY,
      village_id TEXT,
      kecamatan_id TEXT,
      kecamatan_name TEXT,
      wilayah_id INTEGER,
      village_name TEXT,
      version_number INTEGER,
      label TEXT,
      nomor_sk TEXT DEFAULT '',
      tanggal_sk TEXT DEFAULT '',
      file_name TEXT,
      file_url TEXT,
      upload_source TEXT,
      uploaded_by TEXT,
      uploaded_at TEXT,
      revision_note TEXT DEFAULT ''
    );
  `);

  const nowStr = nowWibIso();
  const settingsCount = db.prepare('SELECT COUNT(*) as cnt FROM settings').get().cnt;
  if (settingsCount === 0) {
    const ins = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)');
    const defaults = [
      ['event_title', 'Rapat Koordinasi Pendataan, Pemutakhiran, dan Rekonsiliasi Data Satlinmas'],
      ['app_name', 'SIREKON SATLINMAS 2026'],
      ['app_subtitle', 'Sistem Registrasi, Pendataan Desk, & Rekapitulasi SK Final Satlinmas'],
      ['app_badge', 'SATPOL PP KAB. TANGERANG'],
      ['app_logo_data_url', ''],
      ['kop_surat_data_url', ''],
      ['doc_margin_top', '3'],
      ['doc_margin_right', '3'],
      ['doc_margin_bottom', '3'],
      ['doc_margin_left', '3'],
      ['surat_nomor', ''],
      ['surat_tanggal', '1 Desember 2026'],
      ['pdf_deadline', '2026-12-16'],
      ['pic_name', 'PIC Bidang Linmas Satpol PP Kab. Tangerang'],
      ['pic_phone', ''],
      ['pimpinan_jabatan', 'Kepala Satuan Polisi Pamong Praja Kabupaten Tangerang'],
      ['pimpinan_name', 'AJI JANUARDHI NUROGO, S.E., M.M.'],
      ['pimpinan_pangkat_nip', 'Pembina Utama Muda (IV/c)\nNIP. 19730129 199901 1 001'],
      ['desk_count', '4'],
      ['show_login_account_info', 'true'],
      ['active_wilayah', 'AUTO'],
      ['drive_root_folder_id', 'LOCAL_SANDBOX'],
      ['drive_root_folder_url', ''],
    ];
    defaults.forEach(([k, v]) => ins.run(k, v));
  }

  if (db.prepare('SELECT COUNT(*) as cnt FROM wilayah').get().cnt === 0) {
    const insW = db.prepare('INSERT INTO wilayah (id, roman, name, date_iso, date_label, time_label, venue) VALUES (?, ?, ?, ?, ?, ?, ?)');
    masterSeed.wilayah.forEach((w) => insW.run(w.id, w.roman, w.name, w.date_iso, w.date_label, w.time_label, w.venue));
  }

  if (db.prepare('SELECT COUNT(*) as cnt FROM kecamatan').get().cnt === 0) {
    const insK = db.prepare('INSERT INTO kecamatan (id, name, wilayah_id, desk_number) VALUES (?, ?, ?, ?)');
    masterSeed.kecamatan.forEach((k) => insK.run(k.id, k.name, k.wilayah_id, k.desk_number));
  }

  if (db.prepare('SELECT COUNT(*) as cnt FROM villages').get().cnt === 0) {
    const insV = db.prepare(`
      INSERT INTO villages (id, kecamatan_id, kecamatan_name, wilayah_id, name, jenis, desk_assigned, kode_upload, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const usedCodes = new Set();
    masterSeed.kecamatan.forEach((k) => {
      k.villages.forEach((v) => {
        const slug = `${k.id}-${v.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`.replace(/-+$/, '');
        let code = generateUploadCode(k.name);
        while (usedCodes.has(code)) code = generateUploadCode(k.name);
        usedCodes.add(code);
        insV.run(slug, k.id, k.name, k.wilayah_id, v.name, v.jenis, k.desk_number, code, nowStr);
      });
    });
  }

  if (db.prepare('SELECT COUNT(*) as cnt FROM users').get().cnt === 0) {
    const insU = db.prepare(`
      INSERT INTO users (id, username, password_hash, full_name, role, desk_number, phone, is_active, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    [
      ['usr-admin', 'admin', hashPassword('SatpolPP2026!'), 'Admin Bidang Linmas', 'admin', 99, '', 1, nowStr],
      ['usr-reg', 'registrasi', hashPassword('Linmas2026!'), 'Petugas Meja Registrasi', 'petugas', 0, '', 1, nowStr],
      ['usr-d1', 'petugas1', hashPassword('Desk1@2026'), 'Petugas Linmas 1 (Desk 1)', 'petugas', 1, '', 1, nowStr],
      ['usr-d2', 'petugas2', hashPassword('Desk2@2026'), 'Petugas Linmas 2 (Desk 2)', 'petugas', 2, '', 1, nowStr],
      ['usr-d3', 'petugas3', hashPassword('Desk3@2026'), 'Petugas Linmas 3 (Desk 3)', 'petugas', 3, '', 1, nowStr],
      ['usr-d4', 'petugas4', hashPassword('Desk4@2026'), 'Petugas Linmas 4 (Desk 4)', 'petugas', 4, '', 1, nowStr],
    ].forEach((u) => insU.run(...u));
  }
}

initDb();

function readSettings() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const out = {
    event_title: 'Rapat Koordinasi Pendataan, Pemutakhiran, dan Rekonsiliasi Data Satlinmas',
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
    drive_root_folder_id: 'LOCAL_SANDBOX',
    drive_root_folder_url: '',
  };
  rows.forEach((r) => { out[r.key] = r.value; });
  return out;
}

function appendLog(villageId, kecamatanId, actorName, actorRole, action, detail) {
  const id = `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  db.prepare('INSERT INTO activity_logs (id, village_id, kecamatan_id, actor_name, actor_role, action, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(id, villageId || '', kecamatanId || '', actorName || '', actorRole || '', action || '', detail || '', nowWibIso());
}

function rowToKecamatan(r, isPublic) {
  return {
    id: r.id,
    name: r.name,
    wilayah_id: Number(r.wilayah_id),
    desk_number: Number(r.desk_number),
    kasi_trantib_hadir: Boolean(r.kasi_trantib_hadir),
    kasi_trantib_name: r.kasi_trantib_name || '',
    kasi_trantib_phone: isPublic ? maskPhone(r.kasi_trantib_phone) : (r.kasi_trantib_phone || ''),
    kasi_trantib_checkin_at: r.kasi_trantib_checkin_at || '',
    kasi_trantib_notes: r.kasi_trantib_notes || '',
    kasi_trantib_checked_by: r.kasi_trantib_checked_by || '',
  };
}

function rowToVillage(r, isPublic) {
  const v = {
    id: r.id,
    kecamatan_id: r.kecamatan_id,
    kecamatan_name: r.kecamatan_name,
    wilayah_id: Number(r.wilayah_id),
    name: r.name,
    jenis: r.jenis,
    hadir: Boolean(r.hadir),
    checkin_at: r.checkin_at || '',
    operator_name: r.operator_name || '',
    operator_phone: isPublic ? maskPhone(r.operator_phone) : (r.operator_phone || ''),
    operator_jabatan: r.operator_jabatan || '',
    checkin_by: r.checkin_by || '',
    bawa_laptop: Boolean(r.bawa_laptop),
    bawa_sk_terakhir: Boolean(r.bawa_sk_terakhir),
    bawa_fc_ktp: Boolean(r.bawa_fc_ktp),
    bawa_fc_aslinmas: Boolean(r.bawa_fc_aslinmas),
    kelengkapan_notes: r.kelengkapan_notes || '',
    status: r.status || 'BELUM_HADIR',
    draf_awal_dibagikan: Boolean(r.draf_awal_dibagikan),
    draf_awal_at: r.draf_awal_at || '',
    desk_assigned: Number(r.desk_assigned),
    desk_started_at: r.desk_started_at || '',
    desk_petugas_id: r.desk_petugas_id || '',
    desk_petugas_name: r.desk_petugas_name || '',
    anggota_sk_lama: Number(r.anggota_sk_lama || 0),
    anggota_sk_baru: Number(r.anggota_sk_baru || 0),
    anggota_aslinmas: Number(r.anggota_aslinmas || 0),
    anggota_kendala_nik: Number(r.anggota_kendala_nik || 0),
    rekon_notes: r.rekon_notes || '',
    draf_dikumpulkan_at: r.draf_dikumpulkan_at || '',
    draf_file_url: r.draf_file_url || '',
    draf_file_name: r.draf_file_name || '',
    kode_upload: isPublic ? '' : (r.kode_upload || ''),
    pdf_final_url: r.pdf_final_url || '',
    pdf_final_name: r.pdf_final_name || '',
    pdf_uploaded_at: r.pdf_uploaded_at || '',
    pdf_upload_source: r.pdf_upload_source || '',
    nomor_sk_final: r.nomor_sk_final || '',
    tanggal_sk_final: r.tanggal_sk_final || '',
    verif_ttd_kades: Boolean(r.verif_ttd_kades),
    verif_stempel: Boolean(r.verif_stempel),
    verif_sesuai_draf: Boolean(r.verif_sesuai_draf),
    verified_at: r.verified_at || '',
    verified_by: r.verified_by || '',
    verif_notes: r.verif_notes || '',
    updated_at: r.updated_at || '',
  };
  if (isPublic) delete v.kode_upload;
  return v;
}

function buildState(isPublic) {
  const settings = readSettings();
  const wilayah = db.prepare('SELECT * FROM wilayah ORDER BY id').all();
  const kecamatan = db.prepare('SELECT * FROM kecamatan ORDER BY wilayah_id, name').all().map((k) => rowToKecamatan(k, isPublic));
  const villages = db.prepare('SELECT * FROM villages ORDER BY wilayah_id, kecamatan_name, name').all().map((v) => rowToVillage(v, isPublic));
  const pdfSubmissions = db.prepare('SELECT * FROM pdf_submissions ORDER BY version_number ASC, uploaded_at ASC').all()
    .map((p) => ({ ...p, wilayah_id: Number(p.wilayah_id), version_number: Number(p.version_number) }));
  const deskCount = Math.max(1, Math.min(12, Number(settings.desk_count || 4) || 4));
  const users = db.prepare('SELECT full_name, desk_number, is_active FROM users').all();
  const deskMap = {};
  const deskNumbers = [];
  for (let dn = 1; dn <= deskCount; dn++) {
    deskMap[dn] = [];
    deskNumbers.push(dn);
  }
  users.forEach((u) => {
    if (u.is_active && u.desk_number >= 1 && u.desk_number <= deskCount) {
      deskMap[u.desk_number].push(u.full_name);
    }
  });
  return {
    settings,
    wilayah,
    kecamatan,
    villages,
    pdfSubmissions,
    deskOfficers: deskNumbers.map((n) => ({ desk_number: n, names: deskMap[n] })),
    serverTime: nowWibIso(),
    runtimeMode: 'local',
  };
}

function getSessionUser(token) {
  if (!token) return null;
  const row = db.prepare('SELECT user_json, expires_at FROM sessions WHERE token = ?').get(String(token));
  if (!row) return null;
  if (Date.now() > Number(row.expires_at)) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(String(token));
    return null;
  }
  return JSON.parse(row.user_json);
}

function requireStaff(token) {
  const u = getSessionUser(token);
  if (!u || (u.role !== 'admin' && u.role !== 'petugas')) {
    throw new Error('Sesi berakhir atau tidak berwenang. Silakan login kembali.');
  }
  return u;
}

function requireAdmin(token) {
  const u = getSessionUser(token);
  if (!u || u.role !== 'admin') {
    throw new Error('Akses khusus Administrator. Anda tidak memiliki izin.');
  }
  return u;
}

function saveBase64File(category, village, originalName, base64Data, customName) {
  const clean = String(base64Data || '').replace(/^data:[^;]+;base64,/, '');
  const buf = Buffer.from(clean, 'base64');
  const relDir = path.join(category, `Wilayah_${village.wilayah_id}`, sanitizePart(village.kecamatan_name));
  const fullDir = path.join(UPLOAD_DIR, relDir);
  fs.mkdirSync(fullDir, { recursive: true });
  const finalName = customName || originalName;
  fs.writeFileSync(path.join(fullDir, finalName), buf);
  const urlPath = `/uploads/${relDir.replace(/\\/g, '/')}/${encodeURIComponent(finalName)}`;
  return { fileUrl: urlPath, fileName: finalName };
}

const RPC_HANDLERS = {
  apiGetPublicState() {
    return buildState(true);
  },

  apiPublicUploadFinalPdf(payload) {
    const villageId = String(payload?.villageId || '').trim();
    const isRevision = Boolean(payload?.isRevision);
    const revisionNote = String(payload?.revisionNote || '').trim();
    const uploaderName = String(payload?.uploaderName || '').trim();
    const fileName = String(payload?.fileName || 'SK_Final.pdf');
    const base64Data = String(payload?.base64Data || '');
    if (!villageId || !base64Data) {
      return { ok: false, error: 'Data tidak lengkap. Pilih Desa/Kelurahan dan file PDF.' };
    }
    const r = db.prepare('SELECT * FROM villages WHERE id = ?').get(villageId);
    if (!r) return { ok: false, error: 'Desa/Kelurahan tidak ditemukan.' };
    if (!/\.pdf$/i.test(fileName) && payload?.mimeType !== 'application/pdf') {
      return { ok: false, error: 'File SK Final harus berformat PDF (.pdf).' };
    }

    let existingCount = db.prepare('SELECT COUNT(*) as cnt FROM pdf_submissions WHERE village_id = ?').get(villageId).cnt;
    if (existingCount === 0 && r.pdf_final_url) existingCount = 1;
    if (existingCount > 0 && !isRevision) {
      return {
        ok: false,
        alreadySubmitted: true,
        error: 'SK Final untuk desa/kelurahan ini sudah pernah dikirim sebelumnya. Pilih opsi "Unggah Revisi" jika ingin mengirimkan file perbaikan.',
      };
    }

    const nextVersion = existingCount + 1;
    const verTag = nextVersion === 1 ? 'AWAL' : `REV${nextVersion - 1}`;
    const label = nextVersion === 1 ? 'SK Awal' : `Revisi ke-${nextVersion - 1}`;
    const ts = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
    const stdName = `SK_FINAL_${sanitizePart(r.kecamatan_name)}_${sanitizePart(r.jenis + '_' + r.name)}_${verTag}_${ts}.pdf`;
    const saved = saveBase64File('02_SK_Final_PDF', r, fileName, base64Data, stdName);
    const nowStr = nowWibIso();
    const nomorSk = String(payload?.nomorSkFinal || r.nomor_sk_final || '').trim();
    const tanggalSk = String(payload?.tanggalSkFinal || r.tanggal_sk_final || '').trim();
    const subId = `pdf-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const who = uploaderName || r.operator_name || `Operator ${r.name}`;

    db.prepare(`
      INSERT INTO pdf_submissions (
        id, village_id, kecamatan_id, kecamatan_name, wilayah_id, village_name,
        version_number, label, nomor_sk, tanggal_sk, file_name, file_url,
        upload_source, uploaded_by, uploaded_at, revision_note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      subId, r.id, r.kecamatan_id, r.kecamatan_name, r.wilayah_id, `${r.jenis} ${r.name}`,
      nextVersion, label, nomorSk, tanggalSk, saved.fileName, saved.fileUrl,
      'PORTAL_OPERATOR', who, nowStr, revisionNote
    );

    db.prepare(`
      UPDATE villages SET
        pdf_final_url = ?, pdf_final_name = ?, pdf_uploaded_at = ?, pdf_upload_source = 'PORTAL_OPERATOR',
        nomor_sk_final = ?, tanggal_sk_final = ?, status = 'PDF_TERKIRIM',
        verif_ttd_kades = 0, verif_stempel = 0, verif_sesuai_draf = 0, updated_at = ?
      WHERE id = ?
    `).run(saved.fileUrl, saved.fileName, nowStr, nomorSk, tanggalSk, nowStr, r.id);

    appendLog(r.id, r.kecamatan_id, who, 'operator', 'UPLOAD_PDF_PORTAL', `${label}: ${saved.fileName}${revisionNote ? ` | Catatan: ${revisionNote}` : ''}`);
    const updated = db.prepare('SELECT * FROM villages WHERE id = ?').get(r.id);
    const submission = db.prepare('SELECT * FROM pdf_submissions WHERE id = ?').get(subId);
    return { ok: true, village: rowToVillage(updated, true), submission };
  },

  apiLogin(payload) {
    const username = String(payload?.username || '').trim().toLowerCase();
    const password = String(payload?.password || '');
    const row = db.prepare('SELECT * FROM users WHERE lower(username) = ?').get(username);
    if (!row || !row.is_active) {
      return { ok: false, error: 'Akun tidak ditemukan atau sedang dinonaktifkan.' };
    }
    if (row.password_hash !== hashPassword(password)) {
      return { ok: false, error: 'Password salah. Periksa kembali kredensial Anda.' };
    }
    const token = crypto.randomBytes(24).toString('hex');
    const userObj = {
      id: row.id,
      username: row.username,
      full_name: row.full_name,
      role: row.role,
      desk_number: Number(row.desk_number),
      phone: row.phone || '',
      is_active: Boolean(row.is_active),
      created_at: row.created_at,
    };
    db.prepare('INSERT INTO sessions (token, user_json, expires_at) VALUES (?, ?, ?)')
      .run(token, JSON.stringify(userObj), Date.now() + 24 * 60 * 60 * 1000);
    return { ok: true, token, user: userObj };
  },

  apiVerifySession(token) {
    const u = getSessionUser(token);
    return u ? { ok: true, user: u } : { ok: false };
  },

  apiLogout(token) {
    if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(String(token));
    return { ok: true };
  },

  apiGetStaffState(token) {
    requireStaff(token);
    return buildState(false);
  },

  apiStaffCheckInVillage(token, payload) {
    const actor = requireStaff(token);
    const r = db.prepare('SELECT * FROM villages WHERE id = ?').get(payload.villageId);
    if (!r) throw new Error('Desa/Kelurahan tidak ditemukan.');
    const nowStr = nowWibIso();
    const hadir = Boolean(payload.hadir);
    let nextStatus = r.status;
    if (hadir) {
      if (nextStatus === 'BELUM_HADIR') nextStatus = 'HADIR';
      db.prepare(`
        UPDATE villages SET
          hadir = 1, checkin_at = ?, operator_name = ?, operator_phone = ?, operator_jabatan = ?, checkin_by = ?,
          bawa_laptop = ?, bawa_sk_terakhir = ?, bawa_fc_ktp = ?, bawa_fc_aslinmas = ?, kelengkapan_notes = ?,
          draf_awal_dibagikan = ?, draf_awal_at = ?, status = ?, updated_at = ?
        WHERE id = ?
      `).run(
        r.checkin_at || nowStr,
        String(payload.operator_name || '').trim(),
        String(payload.operator_phone || '').trim(),
        String(payload.operator_jabatan || 'Operator Desa/Kelurahan').trim(),
        actor.full_name,
        payload.bawa_laptop ? 1 : 0,
        payload.bawa_sk_terakhir ? 1 : 0,
        payload.bawa_fc_ktp ? 1 : 0,
        payload.bawa_fc_aslinmas ? 1 : 0,
        String(payload.kelengkapan_notes || '').trim(),
        payload.draf_awal_dibagikan ? 1 : 0,
        payload.draf_awal_dibagikan ? (r.draf_awal_at || nowStr) : '',
        nextStatus,
        nowStr,
        r.id
      );
    } else {
      db.prepare(`
        UPDATE villages SET
          hadir = 0, checkin_at = '', bawa_laptop = 0, bawa_sk_terakhir = 0, bawa_fc_ktp = 0, bawa_fc_aslinmas = 0,
          draf_awal_dibagikan = 0, draf_awal_at = '', status = 'BELUM_HADIR', updated_at = ?
        WHERE id = ?
      `).run(nowStr, r.id);
    }
    appendLog(r.id, r.kecamatan_id, actor.full_name, actor.role, hadir ? 'CHECKIN_HADIR' : 'BATAL_HADIR', `${r.jenis} ${r.name} (${r.kecamatan_name})`);
    return { ok: true, village: rowToVillage(db.prepare('SELECT * FROM villages WHERE id = ?').get(r.id), false) };
  },

  apiStaffCheckInKasiTrantib(token, payload) {
    const actor = requireStaff(token);
    const k = db.prepare('SELECT * FROM kecamatan WHERE id = ?').get(payload.kecamatanId);
    if (!k) throw new Error('Kecamatan tidak ditemukan.');
    const nowStr = nowWibIso();
    const hadir = Boolean(payload.kasi_trantib_hadir);
    db.prepare(`
      UPDATE kecamatan SET
        kasi_trantib_hadir = ?, kasi_trantib_name = ?, kasi_trantib_phone = ?,
        kasi_trantib_notes = ?, kasi_trantib_checkin_at = ?, kasi_trantib_checked_by = ?
      WHERE id = ?
    `).run(
      hadir ? 1 : 0,
      String(payload.kasi_trantib_name || '').trim(),
      String(payload.kasi_trantib_phone || '').trim(),
      String(payload.kasi_trantib_notes || '').trim(),
      hadir ? (k.kasi_trantib_checkin_at || nowStr) : '',
      hadir ? actor.full_name : '',
      k.id
    );
    appendLog('', k.id, actor.full_name, actor.role, 'CHECKIN_KASI_TRANTIB', `Kec. ${k.name}`);
    return { ok: true, kecamatan: rowToKecamatan(db.prepare('SELECT * FROM kecamatan WHERE id = ?').get(k.id), false) };
  },

  apiStaffUpdateDeskProgress(token, payload) {
    const actor = requireStaff(token);
    const r = db.prepare('SELECT * FROM villages WHERE id = ?').get(payload.villageId);
    if (!r) throw new Error('Desa/Kelurahan tidak ditemukan.');
    const nowStr = nowWibIso();
    let drafUrl = r.draf_file_url || '';
    let drafName = r.draf_file_name || '';
    if (payload.base64Data && payload.fileName) {
      const ts = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 12);
      const extMatch = String(payload.fileName).match(/(\.[a-zA-Z0-9]+)$/);
      const ext = extMatch ? extMatch[1] : '.docx';
      const stdName = `DRAF_SK_${sanitizePart(r.kecamatan_name)}_${sanitizePart(r.jenis + '_' + r.name)}_${ts}${ext}`;
      const saved = saveBase64File('01_Draf_SK', r, payload.fileName, payload.base64Data, stdName);
      drafUrl = saved.fileUrl;
      drafName = saved.fileName;
    }
    const targetStatus = payload.status === 'DRAF_TERKUMPUL' ? 'DRAF_TERKUMPUL' : 'PENDAMPINGAN_DESK';
    db.prepare(`
      UPDATE villages SET
        hadir = 1, checkin_at = ?, checkin_by = ?, draf_awal_dibagikan = 1, draf_awal_at = ?,
        desk_assigned = ?, desk_started_at = ?, desk_petugas_id = ?, desk_petugas_name = ?,
        anggota_sk_lama = ?, anggota_sk_baru = ?, anggota_aslinmas = ?, anggota_kendala_nik = ?,
        rekon_notes = ?, draf_file_url = ?, draf_file_name = ?, status = ?, draf_dikumpulkan_at = ?, updated_at = ?
      WHERE id = ?
    `).run(
      r.checkin_at || nowStr,
      r.checkin_by || actor.full_name,
      r.draf_awal_at || nowStr,
      Number(payload.desk_assigned || r.desk_assigned),
      r.desk_started_at || nowStr,
      actor.id,
      actor.full_name,
      Number(payload.anggota_sk_lama || 0),
      Number(payload.anggota_sk_baru || 0),
      Number(payload.anggota_aslinmas || 0),
      Number(payload.anggota_kendala_nik || 0),
      String(payload.rekon_notes || '').trim(),
      drafUrl,
      drafName,
      targetStatus,
      targetStatus === 'DRAF_TERKUMPUL' ? nowStr : (r.draf_dikumpulkan_at || ''),
      nowStr,
      r.id
    );
    appendLog(r.id, r.kecamatan_id, actor.full_name, actor.role, `DESK_${targetStatus}`, `${r.jenis} ${r.name} (Desk ${payload.desk_assigned || r.desk_assigned})`);
    return { ok: true, village: rowToVillage(db.prepare('SELECT * FROM villages WHERE id = ?').get(r.id), false) };
  },

  apiStaffUploadFinalPdfManual(token, payload) {
    const actor = requireStaff(token);
    const r = db.prepare('SELECT * FROM villages WHERE id = ?').get(payload.villageId);
    if (!r) throw new Error('Desa/Kelurahan tidak ditemukan.');
    if (!payload.base64Data) return { ok: false, error: 'File PDF tidak ditemukan.' };
    let existingCount = db.prepare('SELECT COUNT(*) as cnt FROM pdf_submissions WHERE village_id = ?').get(r.id).cnt;
    if (existingCount === 0 && r.pdf_final_url) existingCount = 1;
    const nextVersion = existingCount + 1;
    const verTag = nextVersion === 1 ? 'AWAL' : `REV${nextVersion - 1}`;
    const label = nextVersion === 1 ? 'SK Awal' : `Revisi ke-${nextVersion - 1}`;
    const ts = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
    const stdName = `SK_FINAL_${sanitizePart(r.kecamatan_name)}_${sanitizePart(r.jenis + '_' + r.name)}_${verTag}_${ts}.pdf`;
    const saved = saveBase64File('02_SK_Final_PDF', r, payload.fileName || stdName, payload.base64Data, stdName);
    const nowStr = nowWibIso();
    const nomorSk = String(payload.nomorSkFinal || r.nomor_sk_final || '').trim();
    const tanggalSk = String(payload.tanggalSkFinal || r.tanggal_sk_final || '').trim();
    const subId = `pdf-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    db.prepare(`
      INSERT INTO pdf_submissions (
        id, village_id, kecamatan_id, kecamatan_name, wilayah_id, village_name,
        version_number, label, nomor_sk, tanggal_sk, file_name, file_url,
        upload_source, uploaded_by, uploaded_at, revision_note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      subId, r.id, r.kecamatan_id, r.kecamatan_name, r.wilayah_id, `${r.jenis} ${r.name}`,
      nextVersion, label, nomorSk, tanggalSk, saved.fileName, saved.fileUrl,
      'PIC_ADMIN', actor.full_name, nowStr, String(payload.revisionNote || '').trim()
    );

    db.prepare(`
      UPDATE villages SET
        pdf_final_url = ?, pdf_final_name = ?, pdf_uploaded_at = ?, pdf_upload_source = 'PIC_ADMIN',
        nomor_sk_final = ?, tanggal_sk_final = ?, status = 'PDF_TERKIRIM', updated_at = ?
      WHERE id = ?
    `).run(saved.fileUrl, saved.fileName, nowStr, nomorSk, tanggalSk, nowStr, r.id);
    appendLog(r.id, r.kecamatan_id, actor.full_name, actor.role, 'UPLOAD_PDF_PIC', `Upload manual PIC (${label}): ${saved.fileName}`);
    const submission = db.prepare('SELECT * FROM pdf_submissions WHERE id = ?').get(subId);
    return { ok: true, village: rowToVillage(db.prepare('SELECT * FROM villages WHERE id = ?').get(r.id), false), submission };
  },

  apiStaffVerifyFinalPdf(token, payload) {
    const actor = requireStaff(token);
    const r = db.prepare('SELECT * FROM villages WHERE id = ?').get(payload.villageId);
    if (!r) throw new Error('Desa/Kelurahan tidak ditemukan.');
    const nowStr = nowWibIso();
    const status = payload.decision === 'TERVERIFIKASI' ? 'TERVERIFIKASI' : 'REVISI_PDF';
    db.prepare(`
      UPDATE villages SET
        verif_ttd_kades = ?, verif_stempel = ?, verif_sesuai_draf = ?, verif_notes = ?,
        verified_at = ?, verified_by = ?, status = ?, updated_at = ?
      WHERE id = ?
    `).run(
      payload.verif_ttd_kades ? 1 : 0,
      payload.verif_stempel ? 1 : 0,
      payload.verif_sesuai_draf ? 1 : 0,
      String(payload.verif_notes || '').trim(),
      nowStr,
      actor.full_name,
      status,
      nowStr,
      r.id
    );
    appendLog(r.id, r.kecamatan_id, actor.full_name, actor.role, `VERIFIKASI_${status}`, `${r.jenis} ${r.name}`);
    return { ok: true, village: rowToVillage(db.prepare('SELECT * FROM villages WHERE id = ?').get(r.id), false) };
  },

  apiAdminGetControlData(token) {
    requireAdmin(token);
    const users = db.prepare('SELECT id, username, full_name, role, desk_number, phone, is_active, created_at FROM users ORDER BY role, desk_number, username').all()
      .map((u) => ({ ...u, is_active: Boolean(u.is_active), desk_number: Number(u.desk_number) }));
    const logs = db.prepare('SELECT * FROM activity_logs ORDER BY rowid DESC LIMIT 200').all();
    return { ok: true, users, logs };
  },

  apiAdminSaveUser(token, payload) {
    const actor = requireAdmin(token);
    const username = String(payload.username || '').trim().toLowerCase();
    if (!username) throw new Error('Username wajib diisi.');
    const nowStr = nowWibIso();
    if (payload.id) {
      const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.id);
      if (!existing) throw new Error('User tidak ditemukan.');
      const nextPass = payload.password && String(payload.password).trim()
        ? hashPassword(String(payload.password).trim())
        : existing.password_hash;
      db.prepare('UPDATE users SET username = ?, full_name = ?, role = ?, desk_number = ?, phone = ?, is_active = ?, password_hash = ? WHERE id = ?')
        .run(
          username,
          String(payload.full_name || existing.full_name).trim(),
          payload.role === 'admin' ? 'admin' : 'petugas',
          Number(payload.desk_number ?? existing.desk_number),
          String(payload.phone || '').trim(),
          payload.is_active ? 1 : 0,
          nextPass,
          payload.id
        );
      appendLog('', '', actor.full_name, 'admin', 'UPDATE_USER', `Ubah akun ${username}`);
    } else {
      const dup = db.prepare('SELECT id FROM users WHERE lower(username) = ?').get(username);
      if (dup) throw new Error(`Username "${username}" sudah dipakai.`);
      if (!payload.password || String(payload.password).trim().length < 4) {
        throw new Error('Password awal minimal 4 karakter.');
      }
      db.prepare('INSERT INTO users (id, username, password_hash, full_name, role, desk_number, phone, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .run(
          `usr-${Date.now()}`,
          username,
          hashPassword(String(payload.password).trim()),
          String(payload.full_name || username).trim(),
          payload.role === 'admin' ? 'admin' : 'petugas',
          Number(payload.desk_number ?? 1),
          String(payload.phone || '').trim(),
          payload.is_active !== false ? 1 : 0,
          nowStr
        );
      appendLog('', '', actor.full_name, 'admin', 'CREATE_USER', `Tambah akun ${username}`);
    }
    return { ok: true };
  },

  apiAdminUpdateDeskAssignments(token, payload) {
    const actor = requireAdmin(token);
    const updKec = db.prepare('UPDATE kecamatan SET desk_number = ? WHERE id = ?');
    const updDesa = db.prepare('UPDATE villages SET desk_assigned = ? WHERE kecamatan_id = ?');
    (payload.kecamatanAssignments || []).forEach((a) => {
      updKec.run(Number(a.desk_number), a.kecamatanId);
      if (payload.syncVillages !== false) {
        updDesa.run(Number(a.desk_number), a.kecamatanId);
      }
    });
    appendLog('', '', actor.full_name, 'admin', 'UPDATE_DESK_ASSIGNMENTS', 'Pembaruan penugasan Desk Kecamatan');
    return { ok: true };
  },

  apiAdminUpdateSettings(token, payload) {
    const actor = requireAdmin(token);
    const prevSettings = readSettings();
    const prevDeskCount = Math.max(1, Math.min(12, Number(prevSettings.desk_count || 4) || 4));
    const keys = [
      'event_title',
      'app_name',
      'app_subtitle',
      'app_badge',
      'app_logo_data_url',
      'kop_surat_data_url',
      'doc_margin_top',
      'doc_margin_right',
      'doc_margin_bottom',
      'doc_margin_left',
      'surat_nomor',
      'surat_tanggal',
      'pdf_deadline',
      'pic_name',
      'pic_phone',
      'pimpinan_jabatan',
      'pimpinan_name',
      'pimpinan_pangkat_nip',
      'desk_count',
      'show_login_account_info',
      'active_wilayah',
      'drive_root_folder_id',
    ];
    const upsert = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
    keys.forEach((k) => {
      if (payload[k] !== undefined) upsert.run(k, String(payload[k]));
    });
    const nextSettings = readSettings();
    const nextDeskCount = Math.max(1, Math.min(12, Number(nextSettings.desk_count || 4) || 4));
    upsert.run('desk_count', String(nextDeskCount));
    upsert.run('show_login_account_info', nextSettings.show_login_account_info === 'false' ? 'false' : 'true');
    if (nextDeskCount < prevDeskCount) {
      db.prepare('UPDATE kecamatan SET desk_number = ? WHERE desk_number > ?').run(nextDeskCount, nextDeskCount);
      db.prepare('UPDATE villages SET desk_assigned = ? WHERE desk_assigned > ?').run(nextDeskCount, nextDeskCount);
    }
    appendLog('', '', actor.full_name, 'admin', 'UPDATE_SETTINGS', 'Pembaruan pengaturan aplikasi, kop surat, pimpinan, desk, & login');
    return { ok: true, settings: readSettings() };
  },

  apiAdminUpdateVillageMeta(token, payload) {
    const actor = requireAdmin(token);
    const r = db.prepare('SELECT * FROM villages WHERE id = ?').get(payload.villageId);
    if (!r) throw new Error('Desa/Kelurahan tidak ditemukan.');
    const nowStr = nowWibIso();
    if (payload.regenerateKode) {
      db.prepare('UPDATE villages SET kode_upload = ?, updated_at = ? WHERE id = ?')
        .run(generateUploadCode(r.kecamatan_name), nowStr, r.id);
    }
    if (payload.desk_assigned) {
      db.prepare('UPDATE villages SET desk_assigned = ?, updated_at = ? WHERE id = ?')
        .run(Number(payload.desk_assigned), nowStr, r.id);
    }
    if (payload.resetStatusToBelumHadir) {
      db.prepare(`
        UPDATE villages SET
          hadir = 0, checkin_at = '', bawa_laptop = 0, bawa_sk_terakhir = 0, bawa_fc_ktp = 0, bawa_fc_aslinmas = 0,
          draf_awal_dibagikan = 0, draf_awal_at = '', status = 'BELUM_HADIR', updated_at = ?
        WHERE id = ?
      `).run(nowStr, r.id);
    }
    appendLog(r.id, r.kecamatan_id, actor.full_name, 'admin', 'ADMIN_UPDATE_DESA', `Pembaruan metadata ${r.jenis} ${r.name}`);
    return { ok: true, village: rowToVillage(db.prepare('SELECT * FROM villages WHERE id = ?').get(r.id), false) };
  },
};

app.use(cors());
app.use(express.json({ limit: '25mb' }));
app.use('/uploads', express.static(UPLOAD_DIR));

app.post('/api/rpc', (req, res) => {
  try {
    const { method, args = [] } = req.body || {};
    const handler = RPC_HANDLERS[method];
    if (!handler) {
      res.status(404).json({ ok: false, error: `Unknown RPC method: ${method}` });
      return;
    }
    const result = handler(...args);
    res.json({ ok: true, data: result });
  } catch (err) {
    res.status(400).json({ ok: false, error: err?.message || String(err) });
  }
});

const distDir = path.join(rootDir, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const shouldOpenBrowser = process.argv.includes('--open');

function openBrowserUrl(url) {
  if (!shouldOpenBrowser || process.platform !== 'win32') return;
  exec(`start "" "${url}"`);
}

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`SIREKON SATLINMAS local server running at http://localhost:${PORT}`);
  openBrowserUrl(`http://localhost:${PORT}`);
});

server.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE') {
    console.log(`Server sudah aktif di http://localhost:${PORT}`);
    openBrowserUrl(`http://localhost:${PORT}`);
    process.exit(0);
  }
  console.error('Server error:', err);
  process.exit(1);
});
