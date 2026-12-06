import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const testPort = 3599;
const dbFile = path.join(rootDir, 'server', 'sirekon_local.db');
const uploadsDir = path.join(rootDir, 'server', 'uploads');

if (fs.existsSync(dbFile)) fs.unlinkSync(dbFile);

const serverProc = spawn('node', ['server/index.js'], {
  cwd: rootDir,
  env: { ...process.env, PORT: String(testPort) },
  stdio: ['ignore', 'pipe', 'pipe'],
});

async function waitForServer(retries = 25) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(`http://localhost:${testPort}/`);
      if (res.ok) return;
    } catch {
      // Wait
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Server failed to start on port ' + testPort);
}

async function rpc(method, ...args) {
  const res = await fetch(`http://localhost:${testPort}/api/rpc`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ method, args }),
  });
  const json = await res.json();
  if (!res.ok || !json.ok) {
    throw new Error(json.error || `RPC ${method} failed`);
  }
  return json.data;
}

try {
  await waitForServer();

  // 1. HTML served cleanly
  const htmlRes = await fetch(`http://localhost:${testPort}/`);
  const htmlText = await htmlRes.text();
  assert.ok(htmlText.includes('<div id="root"></div>'), 'Built HTML must contain #root');

  // 2. Public state & privacy verification
  const pub0 = await rpc('apiGetPublicState');
  assert.equal(pub0.wilayah.length, 5, 'Expected 5 Wilayah');
  assert.equal(pub0.kecamatan.length, 29, 'Expected 29 Kecamatan');
  assert.equal(pub0.villages.length, 274, 'Expected 274 Desa/Kelurahan');
  assert.equal(pub0.villages.filter((v) => v.jenis === 'Desa').length, 246, 'Expected 246 Desa');
  assert.equal(pub0.villages.filter((v) => v.jenis === 'Kelurahan').length, 28, 'Expected 28 Kelurahan');
  assert.equal(pub0.villages[0].kode_upload, undefined, 'kode_upload must NOT leak in public state');

  // 3. Login negative & positive tests
  const badLogin = await rpc('apiLogin', { username: 'admin', password: 'wrong' });
  assert.equal(badLogin.ok, false);

  const regLogin = await rpc('apiLogin', { username: 'registrasi', password: 'Linmas2026!' });
  assert.equal(regLogin.ok, true);

  const p1Login = await rpc('apiLogin', { username: 'petugas1', password: 'Desk1@2026' });
  assert.equal(p1Login.ok, true);
  assert.equal(p1Login.user.desk_number, 1);

  const adminLogin = await rpc('apiLogin', { username: 'admin', password: 'SatpolPP2026!' });
  assert.equal(adminLogin.ok, true);

  // 4. Staff check-in village & Kasi Trantib
  const ciRes = await rpc('apiStaffCheckInVillage', regLogin.token, {
    villageId: 'cikupa-bojong',
    hadir: true,
    operator_name: 'Budi Santoso',
    operator_phone: '081299887766',
    operator_jabatan: 'Operator Desa',
    bawa_laptop: true,
    bawa_sk_terakhir: true,
    bawa_fc_ktp: true,
    bawa_fc_aslinmas: false,
    kelengkapan_notes: 'Kartu ASLINMAS menyusul',
    draf_awal_dibagikan: true,
  });
  assert.equal(ciRes.ok, true);
  assert.equal(ciRes.village.status, 'HADIR');

  const pubAfterCi = await rpc('apiGetPublicState');
  const bojongPub = pubAfterCi.villages.find((v) => v.id === 'cikupa-bojong');
  assert.equal(bojongPub.hadir, true);
  assert.equal(bojongPub.operator_phone, '0812••••766');

  await rpc('apiStaffCheckInKasiTrantib', regLogin.token, {
    kecamatanId: 'cikupa',
    kasi_trantib_hadir: true,
    kasi_trantib_name: 'H. Rahmat Hidayat',
    kasi_trantib_phone: '081311223344',
    kasi_trantib_notes: 'Hadir tepat waktu',
  });

  // 5. Desk pendampingan -> Draf terkumpul
  const dkRes = await rpc('apiStaffUpdateDeskProgress', p1Login.token, {
    villageId: 'cikupa-bojong',
    status: 'DRAF_TERKUMPUL',
    desk_assigned: 1,
    anggota_sk_lama: 18,
    anggota_sk_baru: 20,
    anggota_aslinmas: 19,
    anggota_kendala_nik: 1,
    rekon_notes: '1 anggota NIK belum padan Dukcapil',
  });
  assert.equal(dkRes.village.status, 'DRAF_TERKUMPUL');

  // 6. Public upload portal WITHOUT kode_upload + unlimited revision preservation
  const dummyPdfB64 = 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF').toString('base64');

  const up1 = await rpc('apiPublicUploadFinalPdf', {
    villageId: 'cikupa-bojong',
    isRevision: false,
    revisionNote: '',
    uploaderName: 'Budi Santoso',
    nomorSkFinal: '140/SK-08/2026',
    tanggalSkFinal: '2026-12-08',
    fileName: 'sk_bojong_awal.pdf',
    mimeType: 'application/pdf',
    base64Data: dummyPdfB64,
  });
  assert.equal(up1.ok, true);
  assert.equal(up1.submission.version_number, 1);
  assert.equal(up1.submission.label, 'SK Awal');

  // Duplicate upload without isRevision must inform user and reject
  const dupReject = await rpc('apiPublicUploadFinalPdf', {
    villageId: 'cikupa-bojong',
    isRevision: false,
    revisionNote: '',
    uploaderName: 'Budi Santoso',
    nomorSkFinal: '140/SK-08/2026',
    tanggalSkFinal: '2026-12-08',
    fileName: 'sk_bojong_dup.pdf',
    mimeType: 'application/pdf',
    base64Data: dummyPdfB64,
  });
  assert.equal(dupReject.ok, false);
  assert.equal(dupReject.alreadySubmitted, true);

  // Revision 1 & Revision 2
  const rev1 = await rpc('apiPublicUploadFinalPdf', {
    villageId: 'cikupa-bojong',
    isRevision: true,
    revisionNote: 'Perbaikan stempel basah lebih jelas',
    uploaderName: 'Budi Santoso',
    nomorSkFinal: '140/SK-08-REV1/2026',
    tanggalSkFinal: '2026-12-09',
    fileName: 'sk_bojong_rev1.pdf',
    mimeType: 'application/pdf',
    base64Data: dummyPdfB64,
  });
  assert.equal(rev1.ok, true);
  assert.equal(rev1.submission.version_number, 2);
  assert.equal(rev1.submission.label, 'Revisi ke-1');

  const rev2 = await rpc('apiPublicUploadFinalPdf', {
    villageId: 'cikupa-bojong',
    isRevision: true,
    revisionNote: 'Tambah 1 anggota baru',
    uploaderName: 'Budi Santoso',
    nomorSkFinal: '140/SK-08-REV2/2026',
    tanggalSkFinal: '2026-12-10',
    fileName: 'sk_bojong_rev2.pdf',
    mimeType: 'application/pdf',
    base64Data: dummyPdfB64,
  });
  assert.equal(rev2.ok, true);
  assert.equal(rev2.submission.version_number, 3);
  assert.equal(rev2.submission.label, 'Revisi ke-2');

  const pubAfterRevs = await rpc('apiGetPublicState');
  const bojongSubs = pubAfterRevs.pdfSubmissions.filter((p) => p.village_id === 'cikupa-bojong');
  assert.equal(bojongSubs.length, 3, 'All 3 PDF versions (SK Awal + Revisi 1 + Revisi 2) must be preserved in DB');

  // 7. PIC verification
  const vfRes = await rpc('apiStaffVerifyFinalPdf', p1Login.token, {
    villageId: 'cikupa-bojong',
    decision: 'TERVERIFIKASI',
    verif_ttd_kades: true,
    verif_stempel: true,
    verif_sesuai_draf: true,
    verif_notes: 'Revisi ke-2 lengkap dan sah',
  });
  assert.equal(vfRes.village.status, 'TERVERIFIKASI');

  assert.equal(pub0.settings.desk_count, '4');
  assert.equal(pub0.settings.doc_margin_top, '3');
  assert.equal(pub0.settings.doc_margin_left, '3');
  assert.equal(pub0.settings.show_login_account_info, 'true');
  assert.equal(pub0.settings.pimpinan_name, 'AJI JANUARDHI NUROGO, S.E., M.M.');
  assert.equal(pub0.deskOfficers.length, 4);

  // 8. Admin settings (Branding, Kop, Margin, Pimpinan, Desk count, Login toggle) & logs
  const setRes = await rpc('apiAdminUpdateSettings', adminLogin.token, {
    ...pub0.settings,
    app_name: 'SIREKON CUSTOM 2026',
    app_subtitle: 'Deskripsi Custom',
    kop_surat_data_url: 'data:image/jpeg;base64,AAABBBCCC==',
    doc_margin_top: '2.5',
    doc_margin_right: '2.5',
    doc_margin_bottom: '2.5',
    doc_margin_left: '2.5',
    pimpinan_jabatan: 'Kepala Satpol PP Kab. Tangerang',
    pic_name: 'Bpk. Hendra (PIC Linmas)',
    pic_phone: '0812-8899-0011',
    pdf_deadline: '2026-12-18',
    desk_count: '5',
    show_login_account_info: 'false',
  });
  assert.equal(setRes.settings.doc_margin_top, '2.5');
  assert.equal(setRes.settings.doc_margin_left, '2.5');
  assert.equal(setRes.settings.pic_name, 'Bpk. Hendra (PIC Linmas)');
  assert.equal(setRes.settings.app_name, 'SIREKON CUSTOM 2026');
  assert.equal(setRes.settings.desk_count, '5');
  assert.equal(setRes.settings.show_login_account_info, 'false');

  const pub5 = await rpc('apiGetPublicState');
  assert.equal(pub5.deskOfficers.length, 5, 'deskOfficers must expand dynamically to 5');
  assert.equal(pub5.settings.kop_surat_data_url, 'data:image/jpeg;base64,AAABBBCCC==');

  // Assign a kecamatan to Desk 5, then shrink desk_count back to 4 -> must clamp cleanly
  await rpc('apiAdminUpdateDeskAssignments', adminLogin.token, {
    kecamatanAssignments: [{ kecamatanId: 'cikupa', desk_number: 5 }],
    syncVillages: true,
  });
  await rpc('apiAdminUpdateSettings', adminLogin.token, {
    desk_count: '4',
    show_login_account_info: 'true',
  });
  const pub4 = await rpc('apiGetPublicState');
  assert.equal(pub4.deskOfficers.length, 4);
  assert.equal(pub4.kecamatan.find((k) => k.id === 'cikupa').desk_number, 4, 'Desk 5 must clamp to 4');
  assert.equal(pub4.villages.find((v) => v.id === 'cikupa-bojong').desk_assigned, 4);

  const ctrl = await rpc('apiAdminGetControlData', adminLogin.token);
  assert.equal(ctrl.users.length, 6);
  assert.ok(ctrl.logs.length >= 9);

  const gasIndex = fs.readFileSync(path.join(rootDir, 'gas', 'Index.html'), 'utf8');
  assert.ok(!gasIndex.includes('/assets/app.js'), 'GAS Index.html must inline JS');
  assert.ok(!gasIndex.includes('/assets/style.css'), 'GAS Index.html must inline CSS');
  assert.ok(gasIndex.includes('name="sirekon-boot"'), 'GAS Index.html must contain boot branding meta placeholder');
  assert.equal((gasIndex.match(/`/g) || []).length, 0, 'GAS Index.html must contain zero backticks');
  assert.equal((gasIndex.match(/BPJS/gi) || []).length, 0, 'GAS Index.html must contain zero BPJS');

  console.log('ALL E2E ASSERTIONS PASSED!');
} finally {
  serverProc.kill();
  await new Promise((r) => setTimeout(r, 300));
  if (fs.existsSync(dbFile)) fs.unlinkSync(dbFile);
  if (fs.existsSync(uploadsDir)) {
    fs.rmSync(uploadsDir, { recursive: true, force: true });
    fs.mkdirSync(path.join(uploadsDir, '01_Draf_SK'), { recursive: true });
    fs.mkdirSync(path.join(uploadsDir, '02_SK_Final_PDF'), { recursive: true });
  }
}
