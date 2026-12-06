/**
 * SIREKON SATLINMAS 2026 - Google Apps Script Backend
 * Pemerintah Kabupaten Tangerang - Satuan Polisi Pamong Praja (Bidang Linmas)
 *
 * Fitur:
 * - Database otomatis di Google Sheets (6 tab terstruktur + format otomatis)
 * - Arsip Draf SK & SK Final PDF otomatis di Google Drive per Wilayah & Kecamatan
 * - Concurrency-safe menggunakan LockService & CacheService (chunked < 90KB)
 * - Autentikasi SHA-256 & Session Token di PropertiesService
 */

var MASTER_SEED = {"wilayah":[{"id":1,"roman":"I","name":"Wilayah I","date_iso":"2026-12-07","date_label":"Senin, 7 Desember 2026","time_label":"08.00 WIB s.d. selesai","venue":"Aula GSG Kecamatan Cikupa"},{"id":2,"roman":"II","name":"Wilayah II","date_iso":"2026-12-08","date_label":"Selasa, 8 Desember 2026","time_label":"08.00 WIB s.d. selesai","venue":"Aula Kecamatan Pagedangan"},{"id":3,"roman":"III","name":"Wilayah III","date_iso":"2026-12-09","date_label":"Rabu, 9 Desember 2026","time_label":"08.00 WIB s.d. selesai","venue":"Aula Kecamatan Sindang Jaya"},{"id":4,"roman":"IV","name":"Wilayah IV","date_iso":"2026-12-10","date_label":"Kamis, 10 Desember 2026","time_label":"08.00 WIB s.d. selesai","venue":"Aula Kecamatan Rajeg"},{"id":5,"roman":"V","name":"Wilayah V","date_iso":"2026-12-11","date_label":"Jumat, 11 Desember 2026","time_label":"08.00 WIB s.d. selesai","venue":"Aula Kecamatan Sepatan Timur"}],"kecamatan":[{"id":"cikupa","name":"Cikupa","wilayah_id":1,"desk_number":1,"villages":[{"name":"Bitung Jaya","jenis":"Desa"},{"name":"Bojong","jenis":"Desa"},{"name":"Budi Mulya","jenis":"Desa"},{"name":"Bunder","jenis":"Kelurahan"},{"name":"Cibadak","jenis":"Desa"},{"name":"Cikupa","jenis":"Desa"},{"name":"Dukuh","jenis":"Desa"},{"name":"Pasir Gadung","jenis":"Desa"},{"name":"Pasir Jaya","jenis":"Desa"},{"name":"Sukadamai","jenis":"Desa"},{"name":"Sukamulya","jenis":"Kelurahan"},{"name":"Sukanagara","jenis":"Desa"},{"name":"Talaga","jenis":"Desa"},{"name":"Talagasari","jenis":"Desa"}]},{"id":"tigaraksa","name":"Tigaraksa","wilayah_id":1,"desk_number":2,"villages":[{"name":"Bantar Panjang","jenis":"Desa"},{"name":"Cileles","jenis":"Desa"},{"name":"Cisereh","jenis":"Desa"},{"name":"Kadu Agung","jenis":"Kelurahan"},{"name":"Margasari","jenis":"Desa"},{"name":"Matagara","jenis":"Desa"},{"name":"Pasir Bolang","jenis":"Desa"},{"name":"Pasir Nangka","jenis":"Desa"},{"name":"Pematang","jenis":"Desa"},{"name":"Pete","jenis":"Desa"},{"name":"Sodong","jenis":"Desa"},{"name":"Tapos","jenis":"Desa"},{"name":"Tegalsari","jenis":"Desa"},{"name":"Tigaraksa","jenis":"Kelurahan"}]},{"id":"jambe","name":"Jambe","wilayah_id":1,"desk_number":3,"villages":[{"name":"Ancol Pasir","jenis":"Desa"},{"name":"Daru","jenis":"Desa"},{"name":"Jambe","jenis":"Desa"},{"name":"Kutruk","jenis":"Desa"},{"name":"Mekarsari","jenis":"Desa"},{"name":"Pasir Barat","jenis":"Desa"},{"name":"Ranca Buaya","jenis":"Desa"},{"name":"Sukamanah","jenis":"Desa"},{"name":"Taban","jenis":"Desa"},{"name":"Tipar Raya","jenis":"Desa"}]},{"id":"solear","name":"Solear","wilayah_id":1,"desk_number":3,"villages":[{"name":"Cikareo","jenis":"Desa"},{"name":"Cikasungka","jenis":"Desa"},{"name":"Cikuya","jenis":"Desa"},{"name":"Cireundeu","jenis":"Desa"},{"name":"Munjul","jenis":"Desa"},{"name":"Pasanggrahan","jenis":"Desa"},{"name":"Solear","jenis":"Desa"}]},{"id":"cisoka","name":"Cisoka","wilayah_id":1,"desk_number":4,"villages":[{"name":"Bojong Loa","jenis":"Desa"},{"name":"Carenang","jenis":"Desa"},{"name":"Caringin","jenis":"Desa"},{"name":"Cempaka","jenis":"Desa"},{"name":"Cibugel","jenis":"Desa"},{"name":"Cisoka","jenis":"Desa"},{"name":"Jeungjing","jenis":"Desa"},{"name":"Karang Harja","jenis":"Desa"},{"name":"Selapajang","jenis":"Desa"},{"name":"Sukatani","jenis":"Desa"}]},{"id":"panongan","name":"Panongan","wilayah_id":1,"desk_number":4,"villages":[{"name":"Ciakar","jenis":"Desa"},{"name":"Mekar Bakti","jenis":"Kelurahan"},{"name":"Mekar Jaya","jenis":"Desa"},{"name":"Panongan","jenis":"Desa"},{"name":"Peusar","jenis":"Desa"},{"name":"Ranca Iyuh","jenis":"Desa"},{"name":"Ranca Kalapa","jenis":"Desa"},{"name":"Serdang Kulon","jenis":"Desa"}]},{"id":"legok","name":"Legok","wilayah_id":2,"desk_number":1,"villages":[{"name":"Babakan","jenis":"Kelurahan"},{"name":"Babat","jenis":"Desa"},{"name":"Bojongkamal","jenis":"Desa"},{"name":"Caringin","jenis":"Desa"},{"name":"Ciangir","jenis":"Desa"},{"name":"Cirarab","jenis":"Desa"},{"name":"Kemuning","jenis":"Desa"},{"name":"Legok","jenis":"Desa"},{"name":"Palasari","jenis":"Desa"},{"name":"Rancagong","jenis":"Desa"},{"name":"Serdang Wetan","jenis":"Desa"}]},{"id":"pagedangan","name":"Pagedangan","wilayah_id":2,"desk_number":2,"villages":[{"name":"Cicalengka","jenis":"Desa"},{"name":"Cihuni","jenis":"Desa"},{"name":"Cijantra","jenis":"Desa"},{"name":"Jatake","jenis":"Desa"},{"name":"Kadu Sirung","jenis":"Desa"},{"name":"Karang Tengah","jenis":"Desa"},{"name":"Lengkong Kulon","jenis":"Desa"},{"name":"Malang Nengah","jenis":"Desa"},{"name":"Medang","jenis":"Kelurahan"},{"name":"Pagedangan","jenis":"Desa"},{"name":"Situ Gadung","jenis":"Desa"}]},{"id":"curug","name":"Curug","wilayah_id":2,"desk_number":3,"villages":[{"name":"Binong","jenis":"Kelurahan"},{"name":"Cukanggalih","jenis":"Desa"},{"name":"Curug Kulon","jenis":"Kelurahan"},{"name":"Curug Wetan","jenis":"Desa"},{"name":"Kadu","jenis":"Desa"},{"name":"Kadu Jaya","jenis":"Desa"},{"name":"Sukabakti","jenis":"Kelurahan"}]},{"id":"cisauk","name":"Cisauk","wilayah_id":2,"desk_number":3,"villages":[{"name":"Cibogo","jenis":"Desa"},{"name":"Cisauk","jenis":"Kelurahan"},{"name":"Dangdang","jenis":"Desa"},{"name":"Mekar Wangi","jenis":"Desa"},{"name":"Sampora","jenis":"Desa"},{"name":"Suradita","jenis":"Desa"}]},{"id":"kelapa-dua","name":"Kelapa Dua","wilayah_id":2,"desk_number":4,"villages":[{"name":"Bencongan","jenis":"Kelurahan"},{"name":"Bencongan Indah","jenis":"Kelurahan"},{"name":"Bojong Nangka","jenis":"Kelurahan"},{"name":"Curug Sangereng","jenis":"Desa"},{"name":"Kelapa Dua","jenis":"Kelurahan"},{"name":"Pakulonan Barat","jenis":"Kelurahan"}]},{"id":"balaraja","name":"Balaraja","wilayah_id":3,"desk_number":1,"villages":[{"name":"Balaraja","jenis":"Kelurahan"},{"name":"Cangkudu","jenis":"Desa"},{"name":"Gembong","jenis":"Desa"},{"name":"Saga","jenis":"Desa"},{"name":"Sentul","jenis":"Desa"},{"name":"Sentul Jaya","jenis":"Desa"},{"name":"Sukamurni","jenis":"Desa"},{"name":"Talagasari","jenis":"Desa"},{"name":"Tobat","jenis":"Desa"}]},{"id":"kresek","name":"Kresek","wilayah_id":3,"desk_number":2,"villages":[{"name":"Jengkol","jenis":"Desa"},{"name":"Kemuning","jenis":"Desa"},{"name":"Koper","jenis":"Desa"},{"name":"Kresek","jenis":"Desa"},{"name":"Pasir Ampo","jenis":"Desa"},{"name":"Patrasana","jenis":"Desa"},{"name":"Rancailat","jenis":"Desa"},{"name":"Renged","jenis":"Desa"},{"name":"Talok","jenis":"Desa"}]},{"id":"sindang-jaya","name":"Sindang Jaya","wilayah_id":3,"desk_number":3,"villages":[{"name":"Badak Anom","jenis":"Desa"},{"name":"Sindang Jaya","jenis":"Desa"},{"name":"Sindangasih","jenis":"Desa"},{"name":"Sindangpanon","jenis":"Desa"},{"name":"Sindangsono","jenis":"Desa"},{"name":"Sukaharja","jenis":"Desa"},{"name":"Wanakerta","jenis":"Desa"}]},{"id":"sukamulya","name":"Sukamulya","wilayah_id":3,"desk_number":3,"villages":[{"name":"Benda","jenis":"Desa"},{"name":"Bunar","jenis":"Desa"},{"name":"Buniayu","jenis":"Desa"},{"name":"Kaliasin","jenis":"Desa"},{"name":"Kubang","jenis":"Desa"},{"name":"Merak","jenis":"Desa"},{"name":"Parahu","jenis":"Desa"},{"name":"Sukamulya","jenis":"Desa"}]},{"id":"jayanti","name":"Jayanti","wilayah_id":3,"desk_number":4,"villages":[{"name":"Cikande","jenis":"Desa"},{"name":"Dangdeur","jenis":"Desa"},{"name":"Jayanti","jenis":"Desa"},{"name":"Pabuaran","jenis":"Desa"},{"name":"Pangkat","jenis":"Desa"},{"name":"Pasir Gintung","jenis":"Desa"},{"name":"Pasir Muncang","jenis":"Desa"},{"name":"Sumur Bandung","jenis":"Desa"}]},{"id":"gunung-kaler","name":"Gunung Kaler","wilayah_id":3,"desk_number":4,"villages":[{"name":"Cibetok","jenis":"Desa"},{"name":"Cipaeh","jenis":"Desa"},{"name":"Gunung Kaler","jenis":"Desa"},{"name":"Kandawati","jenis":"Desa"},{"name":"Kedung","jenis":"Desa"},{"name":"Onyam","jenis":"Desa"},{"name":"Rancagede","jenis":"Desa"},{"name":"Sidoko","jenis":"Desa"},{"name":"Tamiang","jenis":"Desa"}]},{"id":"rajeg","name":"Rajeg","wilayah_id":4,"desk_number":1,"villages":[{"name":"Daon","jenis":"Desa"},{"name":"Jambu Karya","jenis":"Desa"},{"name":"Lembangsari","jenis":"Desa"},{"name":"Mekarsari","jenis":"Desa"},{"name":"Pangarengan","jenis":"Desa"},{"name":"Rajeg","jenis":"Desa"},{"name":"Rajeg Mulya","jenis":"Desa"},{"name":"Ranca Bango","jenis":"Desa"},{"name":"Sukamanah","jenis":"Desa"},{"name":"Sukasari","jenis":"Desa"},{"name":"Sukatani","jenis":"Kelurahan"},{"name":"Tanjakan","jenis":"Desa"},{"name":"Tanjakan Mekar","jenis":"Desa"}]},{"id":"mauk","name":"Mauk","wilayah_id":4,"desk_number":2,"villages":[{"name":"Banyu Asih","jenis":"Desa"},{"name":"Gunung Sari","jenis":"Desa"},{"name":"Jatiwaringin","jenis":"Desa"},{"name":"Kedung Dalem","jenis":"Desa"},{"name":"Ketapang","jenis":"Desa"},{"name":"Marga Mulya","jenis":"Desa"},{"name":"Mauk Barat","jenis":"Desa"},{"name":"Mauk Timur","jenis":"Kelurahan"},{"name":"Sasak","jenis":"Desa"},{"name":"Tanjung Anom","jenis":"Desa"},{"name":"Tegal Kunir Kidul","jenis":"Desa"},{"name":"Tegal Kunir Lor","jenis":"Desa"}]},{"id":"pasar-kemis","name":"Pasar Kemis","wilayah_id":4,"desk_number":3,"villages":[{"name":"Gelam Jaya","jenis":"Desa"},{"name":"Kuta Baru","jenis":"Kelurahan"},{"name":"Kuta Jaya","jenis":"Kelurahan"},{"name":"Kutabumi","jenis":"Kelurahan"},{"name":"Pangadegan","jenis":"Desa"},{"name":"Pasar Kemis","jenis":"Desa"},{"name":"Sindangsari","jenis":"Kelurahan"},{"name":"Suka Asih","jenis":"Desa"},{"name":"Sukamantri","jenis":"Desa"}]},{"id":"kemiri","name":"Kemiri","wilayah_id":4,"desk_number":3,"villages":[{"name":"Karang Anyar","jenis":"Desa"},{"name":"Kemiri","jenis":"Desa"},{"name":"Klebet","jenis":"Desa"},{"name":"Legok Suka Maju","jenis":"Desa"},{"name":"Lontar","jenis":"Desa"},{"name":"Patramanggala","jenis":"Desa"},{"name":"Ranca Labuh","jenis":"Desa"}]},{"id":"kronjo","name":"Kronjo","wilayah_id":4,"desk_number":4,"villages":[{"name":"Bakung","jenis":"Desa"},{"name":"Blukbuk","jenis":"Desa"},{"name":"Cirumpak","jenis":"Desa"},{"name":"Kronjo","jenis":"Desa"},{"name":"Muncung","jenis":"Desa"},{"name":"Pagedangan Ilir","jenis":"Desa"},{"name":"Pagedangan Udik","jenis":"Desa"},{"name":"Pagenjahan","jenis":"Desa"},{"name":"Pasilian","jenis":"Desa"},{"name":"Pasir","jenis":"Desa"}]},{"id":"mekar-baru","name":"Mekar Baru","wilayah_id":4,"desk_number":4,"villages":[{"name":"Cijeruk","jenis":"Desa"},{"name":"Gandaria","jenis":"Desa"},{"name":"Jenggot","jenis":"Desa"},{"name":"Kedaung","jenis":"Desa"},{"name":"Klutuk","jenis":"Desa"},{"name":"Kosambi Dalam","jenis":"Desa"},{"name":"Mekar Baru","jenis":"Desa"},{"name":"Waliwis","jenis":"Desa"}]},{"id":"pakuhaji","name":"Pakuhaji","wilayah_id":5,"desk_number":1,"villages":[{"name":"Bonisari","jenis":"Desa"},{"name":"Buaran Bambu","jenis":"Desa"},{"name":"Buaran Mangga","jenis":"Desa"},{"name":"Gaga","jenis":"Desa"},{"name":"Kalibaru","jenis":"Desa"},{"name":"Kiara Payung","jenis":"Desa"},{"name":"Kohod","jenis":"Desa"},{"name":"Kramat","jenis":"Desa"},{"name":"Laksana","jenis":"Desa"},{"name":"Paku Alam","jenis":"Desa"},{"name":"Pakuhaji","jenis":"Kelurahan"},{"name":"Rawa Boni","jenis":"Desa"},{"name":"Sukawali","jenis":"Desa"},{"name":"Surya Bahari","jenis":"Desa"}]},{"id":"teluknaga","name":"Teluknaga","wilayah_id":5,"desk_number":2,"villages":[{"name":"Babakan Asem","jenis":"Desa"},{"name":"Bojong Renged","jenis":"Desa"},{"name":"Kampung Besar","jenis":"Desa"},{"name":"Keboncau","jenis":"Desa"},{"name":"Kampung Melayu Barat","jenis":"Desa"},{"name":"Kampung Melayu Timur","jenis":"Desa"},{"name":"Lemo","jenis":"Desa"},{"name":"Muara","jenis":"Desa"},{"name":"Pangkalan","jenis":"Desa"},{"name":"Tanjung Burung","jenis":"Desa"},{"name":"Tanjung Pasir","jenis":"Desa"},{"name":"Tegal Angus","jenis":"Desa"},{"name":"Teluknaga","jenis":"Desa"}]},{"id":"kosambi","name":"Kosambi","wilayah_id":5,"desk_number":3,"villages":[{"name":"Belimbing","jenis":"Desa"},{"name":"Cengklong","jenis":"Desa"},{"name":"Dadap","jenis":"Kelurahan"},{"name":"Jati Mulya","jenis":"Desa"},{"name":"Kosambi Barat","jenis":"Kelurahan"},{"name":"Kosambi Timur","jenis":"Desa"},{"name":"Rawa Burung","jenis":"Desa"},{"name":"Rawa Rengas","jenis":"Desa"},{"name":"Salembaran Jati","jenis":"Desa"},{"name":"Salembaran Jaya","jenis":"Kelurahan"}]},{"id":"sukadiri","name":"Sukadiri","wilayah_id":5,"desk_number":3,"villages":[{"name":"Buaran Jati","jenis":"Desa"},{"name":"Gintung","jenis":"Desa"},{"name":"Karang Serang","jenis":"Desa"},{"name":"Kosambi","jenis":"Desa"},{"name":"Mekar Kondang","jenis":"Desa"},{"name":"Pekayon","jenis":"Desa"},{"name":"Rawa Kidang","jenis":"Desa"},{"name":"Sukadiri","jenis":"Desa"}]},{"id":"sepatan","name":"Sepatan","wilayah_id":5,"desk_number":4,"villages":[{"name":"Karet","jenis":"Desa"},{"name":"Kayu Agung","jenis":"Desa"},{"name":"Kayu Bongkok","jenis":"Desa"},{"name":"Mekar Jaya","jenis":"Desa"},{"name":"Pisangan Jaya","jenis":"Desa"},{"name":"Pondok Jaya","jenis":"Desa"},{"name":"Sarakan","jenis":"Desa"},{"name":"Sepatan","jenis":"Kelurahan"}]},{"id":"sepatan-timur","name":"Sepatan Timur","wilayah_id":5,"desk_number":4,"villages":[{"name":"Gempol Sari","jenis":"Desa"},{"name":"Jati Mulya","jenis":"Desa"},{"name":"Kampung Kelor","jenis":"Desa"},{"name":"Kedaung Barat","jenis":"Desa"},{"name":"Lebak Wangi","jenis":"Desa"},{"name":"Pondok Kelor","jenis":"Desa"},{"name":"Sangiang","jenis":"Desa"},{"name":"Tanah Merah","jenis":"Desa"}]}]};

var PROP_KEY_SS_ID = 'SIREKON_SPREADSHEET_ID';
var PROP_KEY_SALT = 'SIREKON_HASH_SALT_2026';
var CACHE_KEY_PUBLIC = 'SIREKON_PUB_V6';
var CACHE_TTL_SEC = 20;

var SHEET_NAMES = {
  WILAYAH: 'Wilayah',
  KECAMATAN: 'Kecamatan',
  DESA: 'Desa_Kelurahan',
  PDF_HISTORY: 'Riwayat_SK_PDF',
  USERS: 'Users',
  SETTINGS: 'Settings',
  LOGS: 'Log_Aktivitas',
};

var DESA_HEADERS = [
  'id',
  'kecamatan_id',
  'kecamatan_name',
  'wilayah_id',
  'name',
  'jenis',
  'hadir',
  'checkin_at',
  'operator_name',
  'operator_phone',
  'operator_jabatan',
  'checkin_by',
  'bawa_laptop',
  'bawa_sk_terakhir',
  'bawa_fc_ktp',
  'bawa_fc_aslinmas',
  'kelengkapan_notes',
  'status',
  'draf_awal_dibagikan',
  'draf_awal_at',
  'desk_assigned',
  'desk_started_at',
  'desk_petugas_id',
  'desk_petugas_name',
  'anggota_sk_lama',
  'anggota_sk_baru',
  'anggota_aslinmas',
  'anggota_kendala_nik',
  'rekon_notes',
  'draf_dikumpulkan_at',
  'draf_file_url',
  'draf_file_name',
  'kode_upload',
  'pdf_final_url',
  'pdf_final_name',
  'pdf_uploaded_at',
  'pdf_upload_source',
  'nomor_sk_final',
  'tanggal_sk_final',
  'verif_ttd_kades',
  'verif_stempel',
  'verif_sesuai_draf',
  'verified_at',
  'verified_by',
  'verif_notes',
  'updated_at',
];

var KECAMATAN_HEADERS = [
  'id',
  'name',
  'wilayah_id',
  'desk_number',
  'kasi_trantib_hadir',
  'kasi_trantib_name',
  'kasi_trantib_phone',
  'kasi_trantib_checkin_at',
  'kasi_trantib_notes',
  'kasi_trantib_checked_by',
];

var WILAYAH_HEADERS = [
  'id',
  'roman',
  'name',
  'date_iso',
  'date_label',
  'time_label',
  'venue',
];

var USERS_HEADERS = [
  'id',
  'username',
  'password_hash',
  'full_name',
  'role',
  'desk_number',
  'phone',
  'is_active',
  'created_at',
];

var SETTINGS_HEADERS = ['key', 'value'];
var PDF_HISTORY_HEADERS = [
  'id',
  'village_id',
  'kecamatan_id',
  'kecamatan_name',
  'wilayah_id',
  'village_name',
  'version_number',
  'label',
  'nomor_sk',
  'tanggal_sk',
  'file_name',
  'file_url',
  'upload_source',
  'uploaded_by',
  'uploaded_at',
  'revision_note',
];
var LOG_HEADERS = [
  'id',
  'village_id',
  'kecamatan_id',
  'actor_name',
  'actor_role',
  'action',
  'detail',
  'created_at',
];

// ============================================================================
// WEB APP ENTRY POINT
// ============================================================================

function doGet(e) {
  ensureDatabaseReady();
  var outStr = HtmlService.createHtmlOutputFromFile('Index').getContent();
  var pageTitle = 'SIREKON SATLINMAS • Satpol PP Kab. Tangerang';
  try {
    var cachedPub = getCachedJson(CACHE_KEY_PUBLIC);
    var settings = cachedPub && cachedPub.settings ? cachedPub.settings : readSettingsMap(getSpreadsheet());
    if (settings.app_name) {
      pageTitle = settings.app_name + ' • Satpol PP Kab. Tangerang';
    }
    var logoForBoot = settings.app_logo_data_url && settings.app_logo_data_url.length <= 150000 ? settings.app_logo_data_url : '';
    var bootObj = {
      app_name: settings.app_name || 'SIREKON SATLINMAS 2026',
      app_badge: settings.app_badge || 'SATPOL PP KAB. TANGERANG',
      app_subtitle: settings.app_subtitle || '',
      app_logo_data_url: logoForBoot,
    };
    var encoded = Utilities.base64Encode(
      Utilities.newBlob(JSON.stringify(bootObj), 'application/json', 'boot.json').getBytes()
    );
    outStr = outStr.replace(
      /<meta\s+name=["']sirekon-boot["'][^>]*>/i,
      '<meta name="sirekon-boot" content="' + encoded + '">'
    );
  } catch (err) {
    // Fallback cleanly without boot meta injection
  }
  return HtmlService.createHtmlOutput(outStr)
    .setTitle(pageTitle)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// ============================================================================
// DATABASE INITIALIZATION (JALANKAN SEKALI ATAU OTOMATIS SAAT PERTAMA AKSES)
// ============================================================================

function getSpreadsheet() {
  var ss = null;
  try {
    ss = SpreadsheetApp.getActiveSpreadsheet();
  } catch (e) {
    ss = null;
  }
  if (ss) {
    PropertiesService.getScriptProperties().setProperty(PROP_KEY_SS_ID, ss.getId());
    return ss;
  }
  var savedId = PropertiesService.getScriptProperties().getProperty(PROP_KEY_SS_ID);
  if (savedId) {
    try {
      return SpreadsheetApp.openById(savedId);
    } catch (e) {
      // Create fresh if inaccessible
    }
  }
  var created = SpreadsheetApp.create('SIREKON SATLINMAS 2026 - Database Satpol PP Kab. Tangerang');
  PropertiesService.getScriptProperties().setProperty(PROP_KEY_SS_ID, created.getId());
  return created;
}

function ensureSheet(ss, name, headers, headerBg) {
  var sheet = ss.getSheetByName(name);
  var isNew = false;
  if (!sheet) {
    sheet = ss.insertSheet(name);
    isNew = true;
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length)
      .setBackground(headerBg || '#0f172a')
      .setFontColor('#ffffff')
      .setFontWeight('bold');
    sheet.setFrozenRows(1);
    isNew = true;
  }
  return { sheet: sheet, isNew: isNew };
}

function generateUploadCode(kecamatanName) {
  var prefix = String(kecamatanName || 'TGR')
    .replace(/[^a-zA-Z]/g, '')
    .toUpperCase()
    .slice(0, 3);
  while (prefix.length < 3) prefix += 'X';
  var chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  var suffix = '';
  for (var i = 0; i < 4; i++) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return prefix + suffix;
}

function getOrCreateDriveFolder(parentFolder, folderName) {
  var it = parentFolder.getFoldersByName(folderName);
  while (it.hasNext()) {
    var f = it.next();
    if (!f.isTrashed()) return f;
  }
  return parentFolder.createFolder(folderName);
}

function ensureDriveRootFolder(settingsMap) {
  var folderId = settingsMap && settingsMap.drive_root_folder_id ? String(settingsMap.drive_root_folder_id).trim() : '';
  if (folderId) {
    try {
      var existing = DriveApp.getFolderById(folderId);
      if (existing && !existing.isTrashed()) {
        getOrCreateDriveFolder(existing, '01_Draf_SK');
        getOrCreateDriveFolder(existing, '02_SK_Final_PDF');
        return existing;
      }
    } catch (e) {
      // Fallback to root creation
    }
  }
  var root = getOrCreateDriveFolder(DriveApp.getRootFolder(), 'SIREKON_SATLINMAS_2026');
  getOrCreateDriveFolder(root, '01_Draf_SK');
  getOrCreateDriveFolder(root, '02_SK_Final_PDF');
  return root;
}

function hashPassword(plain) {
  var raw = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    PROP_KEY_SALT + '::' + String(plain || ''),
    Utilities.Charset.UTF_8
  );
  return raw
    .map(function (b) {
      var v = (b < 0 ? b + 256 : b).toString(16);
      return v.length === 1 ? '0' + v : v;
    })
    .join('');
}

function nowWibIso() {
  return Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss') + ' WIB';
}

function setupDatabase() {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var ss = getSpreadsheet();
    var wInfo = ensureSheet(ss, SHEET_NAMES.WILAYAH, WILAYAH_HEADERS, '#0f172a');
    var kInfo = ensureSheet(ss, SHEET_NAMES.KECAMATAN, KECAMATAN_HEADERS, '#0f172a');
    var dInfo = ensureSheet(ss, SHEET_NAMES.DESA, DESA_HEADERS, '#065f46');
    var uInfo = ensureSheet(ss, SHEET_NAMES.USERS, USERS_HEADERS, '#1e293b');
    var sInfo = ensureSheet(ss, SHEET_NAMES.SETTINGS, SETTINGS_HEADERS, '#1e293b');
    ensureSheet(ss, SHEET_NAMES.PDF_HISTORY, PDF_HISTORY_HEADERS, '#0369a1');
    ensureSheet(ss, SHEET_NAMES.LOGS, LOG_HEADERS, '#334155');

    // Remove default empty "Sheet1" if safe
    var defaultSheet = ss.getSheetByName('Sheet1');
    if (defaultSheet && ss.getSheets().length > 1 && defaultSheet.getLastRow() === 0) {
      ss.deleteSheet(defaultSheet);
    }

    var nowStr = nowWibIso();

    // Seed Wilayah
    if (wInfo.sheet.getLastRow() <= 1) {
      var wRows = MASTER_SEED.wilayah.map(function (w) {
        return [w.id, w.roman, w.name, w.date_iso, w.date_label, w.time_label, w.venue];
      });
      wInfo.sheet.getRange(2, 1, wRows.length, WILAYAH_HEADERS.length).setValues(wRows);
    }

    // Seed Kecamatan & Desa_Kelurahan
    var existingKecCount = kInfo.sheet.getLastRow() - 1;
    var existingDesaCount = dInfo.sheet.getLastRow() - 1;

    if (existingKecCount <= 0) {
      var kecRows = MASTER_SEED.kecamatan.map(function (k) {
        return [k.id, k.name, k.wilayah_id, k.desk_number, false, '', '', '', '', ''];
      });
      kInfo.sheet.getRange(2, 1, kecRows.length, KECAMATAN_HEADERS.length).setValues(kecRows);
      kInfo.sheet.getRange(2, 7, kecRows.length, 1).setNumberFormat('@');
    }

    if (existingDesaCount <= 0) {
      var desaRows = [];
      var usedCodes = {};
      MASTER_SEED.kecamatan.forEach(function (k) {
        k.villages.forEach(function (v) {
          var slug = (k.id + '-' + v.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')).replace(/-+$/, '');
          var code = generateUploadCode(k.name);
          while (usedCodes[code]) {
            code = generateUploadCode(k.name);
          }
          usedCodes[code] = true;
          desaRows.push([
            slug,
            k.id,
            k.name,
            k.wilayah_id,
            v.name,
            v.jenis,
            false, // hadir
            '', // checkin_at
            '', // operator_name
            '', // operator_phone
            '', // operator_jabatan
            '', // checkin_by
            false, // bawa_laptop
            false, // bawa_sk_terakhir
            false, // bawa_fc_ktp
            false, // bawa_fc_aslinmas
            '', // kelengkapan_notes
            'BELUM_HADIR', // status
            false, // draf_awal_dibagikan
            '', // draf_awal_at
            k.desk_number, // desk_assigned
            '', // desk_started_at
            '', // desk_petugas_id
            '', // desk_petugas_name
            0, // anggota_sk_lama
            0, // anggota_sk_baru
            0, // anggota_aslinmas
            0, // anggota_kendala_nik
            '', // rekon_notes
            '', // draf_dikumpulkan_at
            '', // draf_file_url
            '', // draf_file_name
            code, // kode_upload
            '', // pdf_final_url
            '', // pdf_final_name
            '', // pdf_uploaded_at
            '', // pdf_upload_source
            '', // nomor_sk_final
            '', // tanggal_sk_final
            false, // verif_ttd_kades
            false, // verif_stempel
            false, // verif_sesuai_draf
            '', // verified_at
            '', // verified_by
            '', // verif_notes
            nowStr, // updated_at
          ]);
        });
      });
      dInfo.sheet.getRange(2, 1, desaRows.length, DESA_HEADERS.length).setValues(desaRows);
      dInfo.sheet.getRange(2, 10, desaRows.length, 1).setNumberFormat('@');
      dInfo.sheet.getRange(2, 33, desaRows.length, 1).setNumberFormat('@');
      dInfo.sheet.getRange(2, 38, desaRows.length, 2).setNumberFormat('@');
    }

    // Seed Users
    if (uInfo.sheet.getLastRow() <= 1) {
      var defaultUsers = [
        ['usr-admin', 'admin', hashPassword('SatpolPP2026!'), 'Admin Bidang Linmas', 'admin', 99, '', true, nowStr],
        ['usr-reg', 'registrasi', hashPassword('Linmas2026!'), 'Petugas Meja Registrasi', 'petugas', 0, '', true, nowStr],
        ['usr-d1', 'petugas1', hashPassword('Desk1@2026'), 'Petugas Linmas 1 (Desk 1)', 'petugas', 1, '', true, nowStr],
        ['usr-d2', 'petugas2', hashPassword('Desk2@2026'), 'Petugas Linmas 2 (Desk 2)', 'petugas', 2, '', true, nowStr],
        ['usr-d3', 'petugas3', hashPassword('Desk3@2026'), 'Petugas Linmas 3 (Desk 3)', 'petugas', 3, '', true, nowStr],
        ['usr-d4', 'petugas4', hashPassword('Desk4@2026'), 'Petugas Linmas 4 (Desk 4)', 'petugas', 4, '', true, nowStr],
      ];
      uInfo.sheet.getRange(2, 1, defaultUsers.length, USERS_HEADERS.length).setValues(defaultUsers);
      uInfo.sheet.getRange(2, 7, defaultUsers.length, 1).setNumberFormat('@');
    }

    // Seed Settings & Drive Folder
    var rootFolder = ensureDriveRootFolder({});
    if (sInfo.sheet.getLastRow() <= 1) {
      var defaultSettings = [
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
        ['drive_root_folder_id', rootFolder.getId()],
        ['drive_root_folder_url', rootFolder.getUrl()],
      ];
      sInfo.sheet.getRange(2, 2, defaultSettings.length, 1).setNumberFormat('@');
      sInfo.sheet.getRange(2, 1, defaultSettings.length, SETTINGS_HEADERS.length).setValues(defaultSettings);
    }

    clearPublicCache();
    return {
      ok: true,
      spreadsheetUrl: ss.getUrl(),
      driveFolderUrl: rootFolder.getUrl(),
      kecamatanCount: MASTER_SEED.kecamatan.length,
    };
  } finally {
    lock.releaseLock();
  }
}

function ensureDatabaseReady() {
  var ss = getSpreadsheet();
  var desaSheet = ss.getSheetByName(SHEET_NAMES.DESA);
  var settingsSheet = ss.getSheetByName(SHEET_NAMES.SETTINGS);
  var pdfSheet = ss.getSheetByName(SHEET_NAMES.PDF_HISTORY);
  if (!desaSheet || desaSheet.getLastRow() <= 1 || !settingsSheet || settingsSheet.getLastRow() <= 1) {
    setupDatabase();
  } else if (!pdfSheet) {
    ensureSheet(ss, SHEET_NAMES.PDF_HISTORY, PDF_HISTORY_HEADERS, '#0369a1');
  }
}

// ============================================================================
// GENERIC SHEET & CACHE HELPERS
// ============================================================================

function toBool(v) {
  return v === true || v === 'TRUE' || v === 'true' || v === 1 || v === '1';
}

function toNum(v) {
  var n = Number(v);
  return isNaN(n) ? 0 : n;
}

function toStr(v) {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) {
    return Utilities.formatDate(v, 'Asia/Jakarta', 'yyyy-MM-dd');
  }
  return String(v);
}

function readSheetObjects(sheet, headers, boolCols, numCols) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  var values = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
  var boolSet = {};
  (boolCols || []).forEach(function (c) { boolSet[c] = true; });
  var numSet = {};
  (numCols || []).forEach(function (c) { numSet[c] = true; });

  return values.map(function (row, idx) {
    var obj = { _rowIndex: idx + 2 };
    for (var i = 0; i < headers.length; i++) {
      var key = headers[i];
      var val = row[i];
      if (boolSet[key]) obj[key] = toBool(val);
      else if (numSet[key]) obj[key] = toNum(val);
      else obj[key] = toStr(val);
    }
    return obj;
  });
}

function isValidMediaDataUrl(val) {
  var s = String(val || '').trim();
  if (!s) return false;
  if (!/^data:image\/[a-zA-Z0-9+.-]+;base64,[A-Za-z0-9+/=]+$/.test(s)) return false;
  if (s.indexOf('data:image/', 15) !== -1) return false;
  return true;
}

function saveImageBlobToDriveSubfolder(rootFolder, baseName, dataUrl) {
  var mediaFolder = getOrCreateDriveFolder(rootFolder, '00_Kop_dan_Logo');
  var it = mediaFolder.getFiles();
  while (it.hasNext()) {
    var existing = it.next();
    if (!existing.isTrashed() && existing.getName().indexOf(baseName + '.') === 0) {
      existing.setTrashed(true);
    }
  }
  if (!dataUrl || !isValidMediaDataUrl(dataUrl)) return;
  var match = dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return;
  var mime = match[1];
  var ext = 'png';
  if (mime.indexOf('jpeg') !== -1 || mime.indexOf('jpg') !== -1) ext = 'jpg';
  else if (mime.indexOf('webp') !== -1) ext = 'webp';
  else if (mime.indexOf('svg') !== -1) ext = 'svg';
  var bytes = Utilities.base64Decode(match[2]);
  var blob = Utilities.newBlob(bytes, mime, baseName + '.' + ext);
  mediaFolder.createFile(blob);
}

function writeMediaConfigToDrive(folder, existingFileId, logoUrl, kopUrl) {
  saveImageBlobToDriveSubfolder(folder, 'Logo_Aplikasi', logoUrl);
  saveImageBlobToDriveSubfolder(folder, 'Kop_Surat_Resmi', kopUrl);
  var payloadStr = JSON.stringify({
    app_logo_data_url: logoUrl || '',
    kop_surat_data_url: kopUrl || '',
  });
  if (existingFileId) {
    try {
      var existing = DriveApp.getFileById(existingFileId);
      if (existing && !existing.isTrashed()) {
        existing.setContent(payloadStr);
        return existing.getId();
      }
    } catch (e) {
      // Recreate below if missing
    }
  }
  var fileName = 'sirekon_media_config.json';
  var it = folder.getFilesByName(fileName);
  if (it.hasNext()) {
    var f = it.next();
    if (!f.isTrashed()) {
      f.setContent(payloadStr);
      return f.getId();
    }
  }
  var created = folder.createFile(fileName, payloadStr, MimeType.PLAIN_TEXT);
  return created.getId();
}

function readSettingsMap(ss) {
  var sheet = ss.getSheetByName(SHEET_NAMES.SETTINGS);
  var map = {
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
    media_config_file_id: '',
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
  if (!sheet || sheet.getLastRow() <= 1) return map;
  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
  var chunkMap = {};
  rows.forEach(function (r) {
    var k = toStr(r[0]).trim();
    if (!k) return;
    var m = k.match(/^(.*)__chunk_(\d+)$/);
    if (m) {
      var baseKey = m[1];
      var idx = Number(m[2]);
      if (!chunkMap[baseKey]) chunkMap[baseKey] = [];
      chunkMap[baseKey][idx] = toStr(r[1]);
    } else {
      map[k] = toStr(r[1]);
    }
  });
  Object.keys(chunkMap).forEach(function (baseKey) {
    map[baseKey] = chunkMap[baseKey].join('');
  });

  if (map.media_config_file_id) {
    try {
      var mf = DriveApp.getFileById(map.media_config_file_id);
      if (mf && !mf.isTrashed()) {
        var parsed = JSON.parse(mf.getBlob().getDataAsString());
        if (parsed && typeof parsed.app_logo_data_url === 'string') {
          map.app_logo_data_url = parsed.app_logo_data_url;
        }
        if (parsed && typeof parsed.kop_surat_data_url === 'string') {
          map.kop_surat_data_url = parsed.kop_surat_data_url;
        }
      }
    } catch (e) {
      // Ignore missing Drive media file gracefully
    }
  }

  if (map.app_logo_data_url && !isValidMediaDataUrl(map.app_logo_data_url)) {
    map.app_logo_data_url = '';
  }
  if (map.kop_surat_data_url && !isValidMediaDataUrl(map.kop_surat_data_url)) {
    map.kop_surat_data_url = '';
  }
  return map;
}

function putCachedJson(key, data, ttlSec) {
  try {
    var cache = CacheService.getScriptCache();
    var json = JSON.stringify(data);
    var chunkSize = 85000;
    var chunks = Math.ceil(json.length / chunkSize);
    var entries = {};
    entries[key + '_count'] = String(chunks);
    for (var i = 0; i < chunks; i++) {
      entries[key + '_' + i] = json.slice(i * chunkSize, (i + 1) * chunkSize);
    }
    cache.putAll(entries, ttlSec);
  } catch (e) {
    // Cache optional
  }
}

function getCachedJson(key) {
  try {
    var cache = CacheService.getScriptCache();
    var countStr = cache.get(key + '_count');
    if (!countStr) return null;
    var count = Number(countStr);
    if (!count || count < 1) return null;
    var keys = [];
    for (var i = 0; i < count; i++) keys.push(key + '_' + i);
    var got = cache.getAll(keys);
    var full = '';
    for (var j = 0; j < count; j++) {
      if (!got[key + '_' + j]) return null;
      full += got[key + '_' + j];
    }
    return JSON.parse(full);
  } catch (e) {
    return null;
  }
}

function clearPublicCache() {
  try {
    var cache = CacheService.getScriptCache();
    var keys = [CACHE_KEY_PUBLIC + '_count'];
    for (var i = 0; i < 30; i++) keys.push(CACHE_KEY_PUBLIC + '_' + i);
    cache.removeAll(keys);
  } catch (e) {
    // Ignore
  }
}

function appendLog(ss, villageId, kecamatanId, actorName, actorRole, action, detail) {
  try {
    var sheet = ss.getSheetByName(SHEET_NAMES.LOGS);
    if (!sheet) return;
    var id = 'log-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
    sheet.appendRow([id, villageId || '', kecamatanId || '', actorName || '', actorRole || '', action || '', detail || '', nowWibIso()]);
  } catch (e) {
    // Non-fatal
  }
}

function maskPhone(phone) {
  var s = String(phone || '').trim();
  if (!s) return '';
  if (s.length <= 6) return '••••';
  return s.slice(0, 4) + '••••' + s.slice(-3);
}

// ============================================================================
// AUTHENTICATION & SESSION HELPERS
// ============================================================================

function apiLogin(payload) {
  ensureDatabaseReady();
  var username = String((payload && payload.username) || '').trim().toLowerCase();
  var password = String((payload && payload.password) || '');
  if (!username || !password) {
    return { ok: false, error: 'Username dan password wajib diisi.' };
  }
  var ss = getSpreadsheet();
  var uSheet = ss.getSheetByName(SHEET_NAMES.USERS);
  var users = readSheetObjects(uSheet, USERS_HEADERS, ['is_active'], ['desk_number']);
  var passHash = hashPassword(password);
  var matched = null;
  for (var i = 0; i < users.length; i++) {
    if (users[i].username.toLowerCase() === username) {
      matched = users[i];
      break;
    }
  }
  if (!matched || !matched.is_active) {
    return { ok: false, error: 'Akun tidak ditemukan atau sedang dinonaktifkan.' };
  }
  if (matched.password_hash !== passHash) {
    return { ok: false, error: 'Password salah. Periksa kembali kredensial Anda.' };
  }
  var token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 12);
  var sessionObj = {
    id: matched.id,
    username: matched.username,
    full_name: matched.full_name,
    role: matched.role,
    desk_number: matched.desk_number,
    phone: matched.phone,
    is_active: matched.is_active,
    created_at: matched.created_at,
    expiresAt: Date.now() + 24 * 60 * 60 * 1000,
  };
  PropertiesService.getScriptProperties().setProperty('sess_' + token, JSON.stringify(sessionObj));
  return { ok: true, token: token, user: sessionObj };
}

function getSessionUser(token) {
  if (!token) return null;
  var raw = PropertiesService.getScriptProperties().getProperty('sess_' + String(token));
  if (!raw) return null;
  try {
    var parsed = JSON.parse(raw);
    if (!parsed.expiresAt || Date.now() > parsed.expiresAt) {
      PropertiesService.getScriptProperties().deleteProperty('sess_' + String(token));
      return null;
    }
    return parsed;
  } catch (e) {
    return null;
  }
}

function apiVerifySession(token) {
  var u = getSessionUser(token);
  if (!u) return { ok: false };
  return { ok: true, user: u };
}

function apiLogout(token) {
  if (token) {
    PropertiesService.getScriptProperties().deleteProperty('sess_' + String(token));
  }
  return { ok: true };
}

function requireStaff(token) {
  var u = getSessionUser(token);
  if (!u || (u.role !== 'admin' && u.role !== 'petugas')) {
    throw new Error('Sesi berakhir atau tidak berwenang. Silakan login kembali.');
  }
  return u;
}

function requireAdmin(token) {
  var u = getSessionUser(token);
  if (!u || u.role !== 'admin') {
    throw new Error('Akses khusus Administrator. Anda tidak memiliki izin.');
  }
  return u;
}

// ============================================================================
// READ STATE (PUBLIC & STAFF)
// ============================================================================

function buildFullState(ss, isPublic) {
  var settings = readSettingsMap(ss);
  var wSheet = ss.getSheetByName(SHEET_NAMES.WILAYAH);
  var kSheet = ss.getSheetByName(SHEET_NAMES.KECAMATAN);
  var dSheet = ss.getSheetByName(SHEET_NAMES.DESA);
  var uSheet = ss.getSheetByName(SHEET_NAMES.USERS);

  var wilayah = readSheetObjects(wSheet, WILAYAH_HEADERS, [], ['id']).map(function (w) {
    delete w._rowIndex;
    return w;
  });

  var kecamatan = readSheetObjects(kSheet, KECAMATAN_HEADERS, ['kasi_trantib_hadir'], ['wilayah_id', 'desk_number']).map(function (k) {
    delete k._rowIndex;
    if (isPublic) {
      k.kasi_trantib_phone = maskPhone(k.kasi_trantib_phone);
    }
    return k;
  });

  var villages = readSheetObjects(
    dSheet,
    DESA_HEADERS,
    [
      'hadir',
      'bawa_laptop',
      'bawa_sk_terakhir',
      'bawa_fc_ktp',
      'bawa_fc_aslinmas',
      'draf_awal_dibagikan',
      'verif_ttd_kades',
      'verif_stempel',
      'verif_sesuai_draf',
    ],
    ['wilayah_id', 'desk_assigned', 'anggota_sk_lama', 'anggota_sk_baru', 'anggota_aslinmas', 'anggota_kendala_nik']
  ).map(function (v) {
    delete v._rowIndex;
    if (isPublic) {
      v.operator_phone = maskPhone(v.operator_phone);
      v.has_kode_upload = Boolean(v.kode_upload);
      delete v.kode_upload;
    }
    return v;
  });

  var pSheet = ss.getSheetByName(SHEET_NAMES.PDF_HISTORY);
  var pdfSubmissions = pSheet
    ? readSheetObjects(pSheet, PDF_HISTORY_HEADERS, [], ['wilayah_id', 'version_number']).map(function (p) {
        delete p._rowIndex;
        return p;
      })
    : [];

  var deskCount = Math.max(1, Math.min(12, toNum(settings.desk_count || 4) || 4));
  var users = readSheetObjects(uSheet, USERS_HEADERS, ['is_active'], ['desk_number']);
  var deskMap = {};
  var deskNumbers = [];
  for (var dn = 1; dn <= deskCount; dn++) {
    deskMap[dn] = [];
    deskNumbers.push(dn);
  }
  users.forEach(function (u) {
    if (u.is_active && u.desk_number >= 1 && u.desk_number <= deskCount) {
      deskMap[u.desk_number].push(u.full_name);
    }
  });

  return {
    settings: settings,
    wilayah: wilayah,
    kecamatan: kecamatan,
    villages: villages,
    pdfSubmissions: pdfSubmissions,
    deskOfficers: deskNumbers.map(function (n) {
      return { desk_number: n, names: deskMap[n] };
    }),
    serverTime: nowWibIso(),
    runtimeMode: 'gas',
  };
}

function apiGetPublicState() {
  ensureDatabaseReady();
  var cached = getCachedJson(CACHE_KEY_PUBLIC);
  if (cached) {
    cached.serverTime = nowWibIso();
    return cached;
  }
  var ss = getSpreadsheet();
  var state = buildFullState(ss, true);
  putCachedJson(CACHE_KEY_PUBLIC, state, CACHE_TTL_SEC);
  return state;
}

function apiGetStaffState(token) {
  requireStaff(token);
  ensureDatabaseReady();
  var ss = getSpreadsheet();
  return buildFullState(ss, false);
}

// ============================================================================
// PUBLIC PORTAL: VERIFY VILLAGE CODE & UPLOAD FINAL PDF
// ============================================================================

function findVillageRow(ss, villageId) {
  var dSheet = ss.getSheetByName(SHEET_NAMES.DESA);
  var rows = readSheetObjects(
    dSheet,
    DESA_HEADERS,
    ['hadir', 'bawa_laptop', 'bawa_sk_terakhir', 'bawa_fc_ktp', 'bawa_fc_aslinmas', 'draf_awal_dibagikan', 'verif_ttd_kades', 'verif_stempel', 'verif_sesuai_draf'],
    ['wilayah_id', 'desk_assigned', 'anggota_sk_lama', 'anggota_sk_baru', 'anggota_aslinmas', 'anggota_kendala_nik']
  );
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].id === villageId) return { sheet: dSheet, row: rows[i] };
  }
  throw new Error('Data Desa/Kelurahan tidak ditemukan.');
}

function writeVillageRow(sheet, rowObj) {
  var rowIndex = rowObj._rowIndex;
  var values = DESA_HEADERS.map(function (h) {
    return rowObj[h] !== undefined ? rowObj[h] : '';
  });
  sheet.getRange(rowIndex, 10, 1, 1).setNumberFormat('@');
  sheet.getRange(rowIndex, 33, 1, 1).setNumberFormat('@');
  sheet.getRange(rowIndex, 38, 1, 2).setNumberFormat('@');
  sheet.getRange(rowIndex, 1, 1, DESA_HEADERS.length).setValues([values]);
}

function saveBase64ToDrive(ss, subfolderCategory, villageRow, fileName, mimeType, base64Data, customFileName) {
  var settings = readSettingsMap(ss);
  var root = ensureDriveRootFolder(settings);
  var catFolder = getOrCreateDriveFolder(root, subfolderCategory);
  var wilayahFolder = getOrCreateDriveFolder(catFolder, 'Wilayah_' + villageRow.wilayah_id);
  var kecFolder = getOrCreateDriveFolder(wilayahFolder, villageRow.kecamatan_name);

  var cleanBase64 = String(base64Data || '').replace(/^data:[^;]+;base64,/, '');
  var decoded = Utilities.base64Decode(cleanBase64);
  var blob = Utilities.newBlob(decoded, mimeType || 'application/pdf', customFileName || fileName);
  var file = kecFolder.createFile(blob);
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {
    // Domain restricted sharing fallback
  }
  return {
    fileId: file.getId(),
    fileUrl: 'https://drive.google.com/file/d/' + file.getId() + '/preview',
    fileViewUrl: file.getUrl(),
    fileName: file.getName(),
  };
}

function sanitizeFilenamePart(str) {
  return String(str || '').replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
}

function appendPdfSubmissionHistory(ss, v, opts) {
  var pSheet = ensureSheet(ss, SHEET_NAMES.PDF_HISTORY, PDF_HISTORY_HEADERS, '#0369a1').sheet;
  var existingRows = readSheetObjects(pSheet, PDF_HISTORY_HEADERS, [], ['wilayah_id', 'version_number']);
  var countForVillage = 0;
  for (var i = 0; i < existingRows.length; i++) {
    if (existingRows[i].village_id === v.id) countForVillage++;
  }
  var versionNumber = countForVillage + 1;
  var label = versionNumber === 1 ? 'SK Awal' : 'Revisi ke-' + (versionNumber - 1);
  var id = 'pdf-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
  var rec = {
    id: id,
    village_id: v.id,
    kecamatan_id: v.kecamatan_id,
    kecamatan_name: v.kecamatan_name,
    wilayah_id: v.wilayah_id,
    village_name: v.jenis + ' ' + v.name,
    version_number: versionNumber,
    label: label,
    nomor_sk: opts.nomor_sk || '',
    tanggal_sk: opts.tanggal_sk || '',
    file_name: opts.file_name || '',
    file_url: opts.file_url || '',
    upload_source: opts.upload_source || 'PORTAL_OPERATOR',
    uploaded_by: opts.uploaded_by || '',
    uploaded_at: opts.uploaded_at || nowWibIso(),
    revision_note: opts.revision_note || '',
  };
  var nextRowIdx = pSheet.getLastRow() + 1;
  var vals = PDF_HISTORY_HEADERS.map(function (h) { return rec[h]; });
  pSheet.getRange(nextRowIdx, 9, 1, 2).setNumberFormat('@');
  pSheet.getRange(nextRowIdx, 1, 1, PDF_HISTORY_HEADERS.length).setValues([vals]);
  return rec;
}

function getVillagePdfCount(ss, villageId) {
  var pSheet = ss.getSheetByName(SHEET_NAMES.PDF_HISTORY);
  if (!pSheet || pSheet.getLastRow() <= 1) return 0;
  var existingRows = readSheetObjects(pSheet, PDF_HISTORY_HEADERS, [], ['wilayah_id', 'version_number']);
  var count = 0;
  for (var i = 0; i < existingRows.length; i++) {
    if (existingRows[i].village_id === villageId) count++;
  }
  return count;
}

function apiPublicUploadFinalPdf(payload) {
  ensureDatabaseReady();
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var villageId = String((payload && payload.villageId) || '').trim();
    var isRevision = Boolean(payload && payload.isRevision);
    var revisionNote = String((payload && payload.revisionNote) || '').trim();
    var uploaderName = String((payload && payload.uploaderName) || '').trim();
    var fileName = String((payload && payload.fileName) || 'SK_Final.pdf');
    var base64Data = String((payload && payload.base64Data) || '');

    if (!villageId || !base64Data) {
      return { ok: false, error: 'Data tidak lengkap. Pilih Desa/Kelurahan dan file PDF.' };
    }
    if (!/\.pdf$/i.test(fileName) && String(payload.mimeType || '') !== 'application/pdf') {
      return { ok: false, error: 'File SK Final harus berformat PDF (.pdf).' };
    }

    var ss = getSpreadsheet();
    var found = findVillageRow(ss, villageId);
    var v = found.row;
    var existingCount = getVillagePdfCount(ss, villageId);
    if (existingCount === 0 && v.pdf_final_url) {
      existingCount = 1;
    }

    if (existingCount > 0 && !isRevision) {
      return {
        ok: false,
        alreadySubmitted: true,
        error: 'SK Final untuk desa/kelurahan ini sudah pernah dikirim sebelumnya. Pilih opsi "Unggah Revisi" jika ingin mengirimkan file perbaikan.',
      };
    }

    var nextVersion = existingCount + 1;
    var verTag = nextVersion === 1 ? 'AWAL' : 'REV' + (nextVersion - 1);
    var ts = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMMdd_HHmmss');
    var stdName = 'SK_FINAL_' + sanitizeFilenamePart(v.kecamatan_name) + '_' + sanitizeFilenamePart(v.jenis + '_' + v.name) + '_' + verTag + '_' + ts + '.pdf';
    var saved = saveBase64ToDrive(ss, '02_SK_Final_PDF', v, fileName, 'application/pdf', base64Data, stdName);

    var nowStr = nowWibIso();
    var nomorSk = String((payload && payload.nomorSkFinal) || v.nomor_sk_final || '').trim();
    var tanggalSk = String((payload && payload.tanggalSkFinal) || v.tanggal_sk_final || '').trim();

    var submission = appendPdfSubmissionHistory(ss, v, {
      nomor_sk: nomorSk,
      tanggal_sk: tanggalSk,
      file_name: saved.fileName,
      file_url: saved.fileUrl,
      upload_source: 'PORTAL_OPERATOR',
      uploaded_by: uploaderName || v.operator_name || ('Operator ' + v.name),
      uploaded_at: nowStr,
      revision_note: revisionNote,
    });

    v.pdf_final_url = saved.fileUrl;
    v.pdf_final_name = saved.fileName;
    v.pdf_uploaded_at = nowStr;
    v.pdf_upload_source = 'PORTAL_OPERATOR';
    v.nomor_sk_final = nomorSk;
    v.tanggal_sk_final = tanggalSk;
    v.status = 'PDF_TERKIRIM';
    v.verif_ttd_kades = false;
    v.verif_stempel = false;
    v.verif_sesuai_draf = false;
    v.updated_at = nowStr;

    writeVillageRow(found.sheet, v);
    appendLog(ss, v.id, v.kecamatan_id, uploaderName || v.operator_name || ('Operator ' + v.name), 'operator', 'UPLOAD_PDF_PORTAL', submission.label + ': ' + saved.fileName + (revisionNote ? ' | Catatan: ' + revisionNote : ''));
    clearPublicCache();

    var pubV = Object.assign({}, v);
    delete pubV._rowIndex;
    delete pubV.kode_upload;
    pubV.operator_phone = maskPhone(pubV.operator_phone);
    return { ok: true, village: pubV, submission: submission };
  } catch (e) {
    return { ok: false, error: e.message || String(e) };
  } finally {
    lock.releaseLock();
  }
}

// ============================================================================
// STAFF OPERATIONS (CHECK-IN, KELENGKAPAN, DESK, VERIFIKASI PIC)
// ============================================================================

function apiStaffCheckInVillage(token, payload) {
  var actor = requireStaff(token);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ss = getSpreadsheet();
    var found = findVillageRow(ss, payload.villageId);
    var v = found.row;
    var nowStr = nowWibIso();

    v.hadir = Boolean(payload.hadir);
    if (v.hadir) {
      if (!v.checkin_at) v.checkin_at = nowStr;
      v.operator_name = String(payload.operator_name || '').trim();
      v.operator_phone = String(payload.operator_phone || '').trim();
      v.operator_jabatan = String(payload.operator_jabatan || 'Operator Desa/Kelurahan').trim();
      v.checkin_by = actor.full_name;
      v.bawa_laptop = Boolean(payload.bawa_laptop);
      v.bawa_sk_terakhir = Boolean(payload.bawa_sk_terakhir);
      v.bawa_fc_ktp = Boolean(payload.bawa_fc_ktp);
      v.bawa_fc_aslinmas = Boolean(payload.bawa_fc_aslinmas);
      v.kelengkapan_notes = String(payload.kelengkapan_notes || '').trim();
      v.draf_awal_dibagikan = Boolean(payload.draf_awal_dibagikan);
      if (v.draf_awal_dibagikan && !v.draf_awal_at) v.draf_awal_at = nowStr;
      if (v.status === 'BELUM_HADIR') v.status = 'HADIR';
    } else {
      v.checkin_at = '';
      v.bawa_laptop = false;
      v.bawa_sk_terakhir = false;
      v.bawa_fc_ktp = false;
      v.bawa_fc_aslinmas = false;
      v.draf_awal_dibagikan = false;
      v.draf_awal_at = '';
      v.status = 'BELUM_HADIR';
    }
    v.updated_at = nowStr;

    writeVillageRow(found.sheet, v);
    appendLog(ss, v.id, v.kecamatan_id, actor.full_name, actor.role, v.hadir ? 'CHECKIN_HADIR' : 'BATAL_HADIR', v.jenis + ' ' + v.name + ' (' + v.kecamatan_name + ') - Operator: ' + (v.operator_name || '-'));
    clearPublicCache();

    var out = Object.assign({}, v);
    delete out._rowIndex;
    return { ok: true, village: out };
  } finally {
    lock.releaseLock();
  }
}

function apiStaffCheckInKasiTrantib(token, payload) {
  var actor = requireStaff(token);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ss = getSpreadsheet();
    var kSheet = ss.getSheetByName(SHEET_NAMES.KECAMATAN);
    var rows = readSheetObjects(kSheet, KECAMATAN_HEADERS, ['kasi_trantib_hadir'], ['wilayah_id', 'desk_number']);
    var target = null;
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].id === payload.kecamatanId) {
        target = rows[i];
        break;
      }
    }
    if (!target) throw new Error('Kecamatan tidak ditemukan.');

    var nowStr = nowWibIso();
    target.kasi_trantib_hadir = Boolean(payload.kasi_trantib_hadir);
    target.kasi_trantib_name = String(payload.kasi_trantib_name || '').trim();
    target.kasi_trantib_phone = String(payload.kasi_trantib_phone || '').trim();
    target.kasi_trantib_notes = String(payload.kasi_trantib_notes || '').trim();
    target.kasi_trantib_checkin_at = target.kasi_trantib_hadir ? (target.kasi_trantib_checkin_at || nowStr) : '';
    target.kasi_trantib_checked_by = target.kasi_trantib_hadir ? actor.full_name : '';

    var values = KECAMATAN_HEADERS.map(function (h) {
      return target[h] !== undefined ? target[h] : '';
    });
    kSheet.getRange(target._rowIndex, 7, 1, 1).setNumberFormat('@');
    kSheet.getRange(target._rowIndex, 1, 1, KECAMATAN_HEADERS.length).setValues([values]);

    appendLog(ss, '', target.id, actor.full_name, actor.role, 'CHECKIN_KASI_TRANTIB', 'Kec. ' + target.name + ' (' + (target.kasi_trantib_hadir ? 'Hadir: ' + target.kasi_trantib_name : 'Dibatalkan') + ')');
    clearPublicCache();

    delete target._rowIndex;
    return { ok: true, kecamatan: target };
  } finally {
    lock.releaseLock();
  }
}

function apiStaffUpdateDeskProgress(token, payload) {
  var actor = requireStaff(token);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ss = getSpreadsheet();
    var found = findVillageRow(ss, payload.villageId);
    var v = found.row;
    var nowStr = nowWibIso();

    if (!v.hadir) {
      v.hadir = true;
      if (!v.checkin_at) v.checkin_at = nowStr;
      if (!v.checkin_by) v.checkin_by = actor.full_name;
    }
    if (!v.draf_awal_dibagikan) {
      v.draf_awal_dibagikan = true;
      if (!v.draf_awal_at) v.draf_awal_at = nowStr;
    }

    if (payload.desk_assigned) v.desk_assigned = toNum(payload.desk_assigned);
    if (!v.desk_started_at) v.desk_started_at = nowStr;
    v.desk_petugas_id = actor.id;
    v.desk_petugas_name = actor.full_name;
    v.anggota_sk_lama = toNum(payload.anggota_sk_lama);
    v.anggota_sk_baru = toNum(payload.anggota_sk_baru);
    v.anggota_aslinmas = toNum(payload.anggota_aslinmas);
    v.anggota_kendala_nik = toNum(payload.anggota_kendala_nik);
    v.rekon_notes = String(payload.rekon_notes || '').trim();

    if (payload.base64Data && payload.fileName) {
      var ts = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMMdd_HHmm');
      var extMatch = String(payload.fileName).match(/(\.[a-zA-Z0-9]+)$/);
      var ext = extMatch ? extMatch[1] : '.docx';
      var stdDraftName = 'DRAF_SK_' + sanitizeFilenamePart(v.kecamatan_name) + '_' + sanitizeFilenamePart(v.jenis + '_' + v.name) + '_' + ts + ext;
      var saved = saveBase64ToDrive(ss, '01_Draf_SK', v, payload.fileName, payload.mimeType || 'application/octet-stream', payload.base64Data, stdDraftName);
      v.draf_file_url = saved.fileUrl;
      v.draf_file_name = saved.fileName;
    }

    var targetStatus = payload.status === 'DRAF_TERKUMPUL' ? 'DRAF_TERKUMPUL' : 'PENDAMPINGAN_DESK';
    v.status = targetStatus;
    if (targetStatus === 'DRAF_TERKUMPUL') {
      v.draf_dikumpulkan_at = nowStr;
    }
    v.updated_at = nowStr;

    writeVillageRow(found.sheet, v);
    appendLog(ss, v.id, v.kecamatan_id, actor.full_name, actor.role, 'DESK_' + targetStatus, v.jenis + ' ' + v.name + ' (Desk ' + v.desk_assigned + ') - SK Baru: ' + v.anggota_sk_baru + ', ASLINMAS: ' + v.anggota_aslinmas);
    clearPublicCache();

    var out = Object.assign({}, v);
    delete out._rowIndex;
    return { ok: true, village: out };
  } finally {
    lock.releaseLock();
  }
}

function apiStaffUploadFinalPdfManual(token, payload) {
  var actor = requireStaff(token);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ss = getSpreadsheet();
    var found = findVillageRow(ss, payload.villageId);
    var v = found.row;

    if (!payload.base64Data) {
      return { ok: false, error: 'File PDF tidak ditemukan.' };
    }

    var existingCount = getVillagePdfCount(ss, v.id);
    if (existingCount === 0 && v.pdf_final_url) existingCount = 1;
    var nextVersion = existingCount + 1;
    var verTag = nextVersion === 1 ? 'AWAL' : 'REV' + (nextVersion - 1);
    var ts = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMMdd_HHmmss');
    var stdName = 'SK_FINAL_' + sanitizeFilenamePart(v.kecamatan_name) + '_' + sanitizeFilenamePart(v.jenis + '_' + v.name) + '_' + verTag + '_' + ts + '.pdf';
    var saved = saveBase64ToDrive(ss, '02_SK_Final_PDF', v, payload.fileName || stdName, 'application/pdf', payload.base64Data, stdName);

    var nowStr = nowWibIso();
    var nomorSk = String(payload.nomorSkFinal || v.nomor_sk_final || '').trim();
    var tanggalSk = String(payload.tanggalSkFinal || v.tanggal_sk_final || '').trim();
    var submission = appendPdfSubmissionHistory(ss, v, {
      nomor_sk: nomorSk,
      tanggal_sk: tanggalSk,
      file_name: saved.fileName,
      file_url: saved.fileUrl,
      upload_source: 'PIC_ADMIN',
      uploaded_by: actor.full_name,
      uploaded_at: nowStr,
      revision_note: String(payload.revisionNote || '').trim(),
    });

    v.pdf_final_url = saved.fileUrl;
    v.pdf_final_name = saved.fileName;
    v.pdf_uploaded_at = nowStr;
    v.pdf_upload_source = 'PIC_ADMIN';
    v.nomor_sk_final = nomorSk;
    v.tanggal_sk_final = tanggalSk;
    v.status = 'PDF_TERKIRIM';
    v.updated_at = nowStr;

    writeVillageRow(found.sheet, v);
    appendLog(ss, v.id, v.kecamatan_id, actor.full_name, actor.role, 'UPLOAD_PDF_PIC', 'Upload manual oleh PIC (' + submission.label + '): ' + saved.fileName);
    clearPublicCache();

    var out = Object.assign({}, v);
    delete out._rowIndex;
    return { ok: true, village: out, submission: submission };
  } finally {
    lock.releaseLock();
  }
}

function apiStaffVerifyFinalPdf(token, payload) {
  var actor = requireStaff(token);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ss = getSpreadsheet();
    var found = findVillageRow(ss, payload.villageId);
    var v = found.row;
    var nowStr = nowWibIso();

    v.verif_ttd_kades = Boolean(payload.verif_ttd_kades);
    v.verif_stempel = Boolean(payload.verif_stempel);
    v.verif_sesuai_draf = Boolean(payload.verif_sesuai_draf);
    v.verif_notes = String(payload.verif_notes || '').trim();
    v.verified_at = nowStr;
    v.verified_by = actor.full_name;
    v.status = payload.decision === 'TERVERIFIKASI' ? 'TERVERIFIKASI' : 'REVISI_PDF';
    v.updated_at = nowStr;

    writeVillageRow(found.sheet, v);
    appendLog(ss, v.id, v.kecamatan_id, actor.full_name, actor.role, 'VERIFIKASI_' + v.status, v.jenis + ' ' + v.name + (v.verif_notes ? ' | Catatan: ' + v.verif_notes : ''));
    clearPublicCache();

    var out = Object.assign({}, v);
    delete out._rowIndex;
    return { ok: true, village: out };
  } finally {
    lock.releaseLock();
  }
}

// ============================================================================
// ADMIN OPERATIONS
// ============================================================================

function apiAdminGetControlData(token) {
  requireAdmin(token);
  ensureDatabaseReady();
  var ss = getSpreadsheet();
  var uSheet = ss.getSheetByName(SHEET_NAMES.USERS);
  var users = readSheetObjects(uSheet, USERS_HEADERS, ['is_active'], ['desk_number']).map(function (u) {
    delete u._rowIndex;
    delete u.password_hash;
    return u;
  });
  var lSheet = ss.getSheetByName(SHEET_NAMES.LOGS);
  var logs = readSheetObjects(lSheet, LOG_HEADERS, [], []).map(function (l) {
    delete l._rowIndex;
    return l;
  });
  logs.reverse();
  return { ok: true, users: users, logs: logs.slice(0, 200) };
}

function apiAdminSaveUser(token, payload) {
  var actor = requireAdmin(token);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ss = getSpreadsheet();
    var uSheet = ss.getSheetByName(SHEET_NAMES.USERS);
    var users = readSheetObjects(uSheet, USERS_HEADERS, ['is_active'], ['desk_number']);
    var username = String(payload.username || '').trim().toLowerCase();
    if (!username) throw new Error('Username wajib diisi.');

    var target = null;
    for (var i = 0; i < users.length; i++) {
      if (payload.id && users[i].id === payload.id) {
        target = users[i];
        break;
      }
      if (!payload.id && users[i].username.toLowerCase() === username) {
        throw new Error('Username "' + username + '" sudah dipakai.');
      }
    }

    var nowStr = nowWibIso();
    if (target) {
      target.username = username;
      target.full_name = String(payload.full_name || target.full_name).trim();
      target.role = payload.role === 'admin' ? 'admin' : 'petugas';
      target.desk_number = toNum(payload.desk_number);
      target.phone = String(payload.phone || '').trim();
      target.is_active = Boolean(payload.is_active);
      if (payload.password && String(payload.password).trim().length > 0) {
        target.password_hash = hashPassword(String(payload.password).trim());
      }
      var rowVals = USERS_HEADERS.map(function (h) { return target[h]; });
      uSheet.getRange(target._rowIndex, 1, 1, USERS_HEADERS.length).setValues([rowVals]);
      appendLog(ss, '', '', actor.full_name, 'admin', 'UPDATE_USER', 'Ubah akun ' + username);
    } else {
      if (!payload.password || String(payload.password).trim().length < 4) {
        throw new Error('Password awal minimal 4 karakter.');
      }
      var newId = 'usr-' + Date.now();
      var newRow = [
        newId,
        username,
        hashPassword(String(payload.password).trim()),
        String(payload.full_name || username).trim(),
        payload.role === 'admin' ? 'admin' : 'petugas',
        toNum(payload.desk_number),
        String(payload.phone || '').trim(),
        Boolean(payload.is_active !== false),
        nowStr,
      ];
      uSheet.appendRow(newRow);
      appendLog(ss, '', '', actor.full_name, 'admin', 'CREATE_USER', 'Tambah akun ' + username);
    }
    clearPublicCache();
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function apiAdminUpdateDeskAssignments(token, payload) {
  var actor = requireAdmin(token);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ss = getSpreadsheet();
    var kSheet = ss.getSheetByName(SHEET_NAMES.KECAMATAN);
    var kRows = readSheetObjects(kSheet, KECAMATAN_HEADERS, ['kasi_trantib_hadir'], ['wilayah_id', 'desk_number']);
    var mapAssign = {};
    (payload.kecamatanAssignments || []).forEach(function (a) {
      mapAssign[a.kecamatanId] = toNum(a.desk_number);
    });

    var updatedKecVals = kRows.map(function (k) {
      if (mapAssign[k.id] !== undefined) {
        k.desk_number = mapAssign[k.id];
      }
      return KECAMATAN_HEADERS.map(function (h) { return k[h]; });
    });
    if (updatedKecVals.length > 0) {
      kSheet.getRange(2, 1, updatedKecVals.length, KECAMATAN_HEADERS.length).setValues(updatedKecVals);
    }

    if (payload.syncVillages !== false) {
      var dSheet = ss.getSheetByName(SHEET_NAMES.DESA);
      var dRows = readSheetObjects(
        dSheet,
        DESA_HEADERS,
        ['hadir', 'bawa_laptop', 'bawa_sk_terakhir', 'bawa_fc_ktp', 'bawa_fc_aslinmas', 'draf_awal_dibagikan', 'verif_ttd_kades', 'verif_stempel', 'verif_sesuai_draf'],
        ['wilayah_id', 'desk_assigned', 'anggota_sk_lama', 'anggota_sk_baru', 'anggota_aslinmas', 'anggota_kendala_nik']
      );
      var updatedDesaVals = dRows.map(function (v) {
        if (mapAssign[v.kecamatan_id] !== undefined) {
          v.desk_assigned = mapAssign[v.kecamatan_id];
        }
        return DESA_HEADERS.map(function (h) { return v[h]; });
      });
      if (updatedDesaVals.length > 0) {
        dSheet.getRange(2, 1, updatedDesaVals.length, DESA_HEADERS.length).setValues(updatedDesaVals);
      }
    }

    appendLog(ss, '', '', actor.full_name, 'admin', 'UPDATE_DESK_ASSIGNMENTS', 'Pembaruan penugasan Desk Kecamatan');
    clearPublicCache();
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function apiAdminUpdateSettings(token, payload) {
  var actor = requireAdmin(token);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ss = getSpreadsheet();
    var sSheet = ss.getSheetByName(SHEET_NAMES.SETTINGS);
    var current = readSettingsMap(ss);
    var prevDeskCount = Math.max(1, Math.min(12, toNum(current.desk_count || 4) || 4));
    var keys = [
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
    keys.forEach(function (k) {
      if (payload[k] !== undefined) {
        current[k] = String(payload[k]);
      }
    });
    var nextDeskCount = Math.max(1, Math.min(12, toNum(current.desk_count || 4) || 4));
    current.desk_count = String(nextDeskCount);
    current.show_login_account_info = current.show_login_account_info === 'false' ? 'false' : 'true';

    var nextLogoUrl = current.app_logo_data_url && isValidMediaDataUrl(current.app_logo_data_url) ? current.app_logo_data_url : '';
    var nextKopUrl = current.kop_surat_data_url && isValidMediaDataUrl(current.kop_surat_data_url) ? current.kop_surat_data_url : '';
    current.app_logo_data_url = nextLogoUrl;
    current.kop_surat_data_url = nextKopUrl;

    var rootFolderForSettings = null;
    try {
      rootFolderForSettings = ensureDriveRootFolder(current);
      if (!current.drive_root_folder_id) {
        current.drive_root_folder_id = rootFolderForSettings.getId();
      }
      current.drive_root_folder_url = rootFolderForSettings.getUrl();
    } catch (e) {
      // Ignore folder error
    }

    if (rootFolderForSettings && (nextLogoUrl || nextKopUrl || current.media_config_file_id)) {
      try {
        current.media_config_file_id = writeMediaConfigToDrive(
          rootFolderForSettings,
          current.media_config_file_id,
          nextLogoUrl,
          nextKopUrl
        );
      } catch (e) {
        // Fallback cleanly to Settings cells if Drive write temporarily fails
      }
    }

    if (nextDeskCount < prevDeskCount) {
      var kSheet = ss.getSheetByName(SHEET_NAMES.KECAMATAN);
      var kRows = readSheetObjects(kSheet, KECAMATAN_HEADERS, ['kasi_trantib_hadir'], ['wilayah_id', 'desk_number']);
      var kChanged = false;
      var kVals = kRows.map(function (k) {
        if (k.desk_number > nextDeskCount) {
          k.desk_number = nextDeskCount;
          kChanged = true;
        }
        return KECAMATAN_HEADERS.map(function (h) { return k[h]; });
      });
      if (kChanged && kVals.length > 0) {
        kSheet.getRange(2, 1, kVals.length, KECAMATAN_HEADERS.length).setValues(kVals);
      }

      var dSheet = ss.getSheetByName(SHEET_NAMES.DESA);
      var dRows = readSheetObjects(
        dSheet,
        DESA_HEADERS,
        ['hadir', 'bawa_laptop', 'bawa_sk_terakhir', 'bawa_fc_ktp', 'bawa_fc_aslinmas', 'draf_awal_dibagikan', 'verif_ttd_kades', 'verif_stempel', 'verif_sesuai_draf'],
        ['wilayah_id', 'desk_assigned', 'anggota_sk_lama', 'anggota_sk_baru', 'anggota_aslinmas', 'anggota_kendala_nik']
      );
      var dChanged = false;
      var dVals = dRows.map(function (v) {
        if (v.desk_assigned > nextDeskCount) {
          v.desk_assigned = nextDeskCount;
          dChanged = true;
        }
        return DESA_HEADERS.map(function (h) { return v[h]; });
      });
      if (dChanged && dVals.length > 0) {
        dSheet.getRange(2, 1, dVals.length, DESA_HEADERS.length).setValues(dVals);
      }
    }

    var CHUNK_LIMIT = 40000;
    var outRows = [];
    Object.keys(current).forEach(function (k) {
      if (k.indexOf('__chunk_') !== -1) return;
      if ((k === 'app_logo_data_url' || k === 'kop_surat_data_url') && current.media_config_file_id) {
        outRows.push([k, '']);
        return;
      }
      var val = String(current[k] === undefined || current[k] === null ? '' : current[k]);
      if (val.length <= CHUNK_LIMIT) {
        outRows.push([k, val]);
      } else {
        var totalChunks = Math.ceil(val.length / CHUNK_LIMIT);
        for (var ci = 0; ci < totalChunks; ci++) {
          outRows.push([k + '__chunk_' + ci, val.slice(ci * CHUNK_LIMIT, (ci + 1) * CHUNK_LIMIT)]);
        }
      }
    });
    sSheet.clearContents();
    sSheet.getRange(1, 1, 1, 2).setValues([SETTINGS_HEADERS]).setBackground('#1e293b').setFontColor('#ffffff').setFontWeight('bold');
    if (outRows.length > 0) {
      sSheet.getRange(2, 2, outRows.length, 1).setNumberFormat('@');
      sSheet.getRange(2, 1, outRows.length, 2).setValues(outRows);
    }

    appendLog(ss, '', '', actor.full_name, 'admin', 'UPDATE_SETTINGS', 'Pembaruan pengaturan aplikasi, kop surat, pimpinan, desk, & login');
    clearPublicCache();
    return { ok: true, settings: current };
  } finally {
    lock.releaseLock();
  }
}

function apiAdminUpdateVillageMeta(token, payload) {
  var actor = requireAdmin(token);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var ss = getSpreadsheet();
    var found = findVillageRow(ss, payload.villageId);
    var v = found.row;
    var nowStr = nowWibIso();
    var actionDetail = [];

    if (payload.regenerateKode) {
      v.kode_upload = generateUploadCode(v.kecamatan_name);
      actionDetail.push('Kode Upload baru: ' + v.kode_upload);
    }
    if (payload.desk_assigned) {
      v.desk_assigned = toNum(payload.desk_assigned);
      actionDetail.push('Desk -> ' + v.desk_assigned);
    }
    if (payload.resetStatusToBelumHadir) {
      v.hadir = false;
      v.checkin_at = '';
      v.bawa_laptop = false;
      v.bawa_sk_terakhir = false;
      v.bawa_fc_ktp = false;
      v.bawa_fc_aslinmas = false;
      v.draf_awal_dibagikan = false;
      v.draf_awal_at = '';
      v.status = 'BELUM_HADIR';
      actionDetail.push('Reset status ke BELUM_HADIR');
    }
    v.updated_at = nowStr;

    writeVillageRow(found.sheet, v);
    appendLog(ss, v.id, v.kecamatan_id, actor.full_name, 'admin', 'ADMIN_UPDATE_DESA', v.jenis + ' ' + v.name + ': ' + actionDetail.join(', '));
    clearPublicCache();

    var out = Object.assign({}, v);
    delete out._rowIndex;
    return { ok: true, village: out };
  } finally {
    lock.releaseLock();
  }
}
