import type {
  ActivityLog,
  AppUser,
  EventSettings,
  KecamatanRecord,
  PdfSubmissionRecord,
  PublicAppState,
  VillageRecord,
} from '../types';

declare global {
  interface Window {
    google?: {
      script?: {
        run?: {
          withSuccessHandler: (cb: (res: unknown) => void) => {
            withFailureHandler: (errCb: (err: Error) => void) => Record<string, (...args: unknown[]) => void>;
          };
        };
      };
    };
  }
}

export function isGasRuntime(): boolean {
  return typeof window !== 'undefined' && Boolean(window.google?.script?.run);
}

function callRpc<T>(method: string, ...args: unknown[]): Promise<T> {
  if (isGasRuntime()) {
    return new Promise((resolve, reject) => {
      const runner = window.google!.script!.run!
        .withSuccessHandler((res) => resolve(res as T))
        .withFailureHandler((err: Error) => reject(new Error(err?.message || String(err))));
      if (typeof runner[method] !== 'function') {
        reject(new Error(`Fungsi GAS "${method}" tidak ditemukan.`));
        return;
      }
      runner[method](...args);
    });
  }

  return fetch('/api/rpc', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ method, args }),
  }).then(async (res) => {
    const json = (await res.json()) as { ok: boolean; data?: T; error?: string };
    if (!res.ok || !json.ok) {
      throw new Error(json.error || `Request gagal (${res.status})`);
    }
    return json.data as T;
  });
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file.'));
    reader.readAsDataURL(file);
  });
}

export const api = {
  getPublicState: () => callRpc<PublicAppState>('apiGetPublicState'),

  publicUploadFinalPdf: (payload: {
    villageId: string;
    isRevision: boolean;
    revisionNote: string;
    uploaderName: string;
    nomorSkFinal: string;
    tanggalSkFinal: string;
    fileName: string;
    mimeType: string;
    base64Data: string;
  }) =>
    callRpc<{
      ok: boolean;
      alreadySubmitted?: boolean;
      village?: VillageRecord;
      submission?: PdfSubmissionRecord;
      error?: string;
    }>('apiPublicUploadFinalPdf', payload),

  login: (payload: { username: string; password: string }) =>
    callRpc<{ ok: boolean; token?: string; user?: AppUser; error?: string }>('apiLogin', payload),

  verifySession: (token: string) =>
    callRpc<{ ok: boolean; user?: AppUser }>('apiVerifySession', token),

  logout: (token: string) => callRpc<{ ok: boolean }>('apiLogout', token),

  getStaffState: (token: string) => callRpc<PublicAppState>('apiGetStaffState', token),

  staffCheckInVillage: (
    token: string,
    payload: {
      villageId: string;
      hadir: boolean;
      operator_name: string;
      operator_phone: string;
      operator_jabatan: string;
      bawa_laptop: boolean;
      bawa_sk_terakhir: boolean;
      bawa_fc_ktp: boolean;
      bawa_fc_aslinmas: boolean;
      kelengkapan_notes: string;
      draf_awal_dibagikan: boolean;
    }
  ) => callRpc<{ ok: boolean; village: VillageRecord }>('apiStaffCheckInVillage', token, payload),

  staffCheckInKasiTrantib: (
    token: string,
    payload: {
      kecamatanId: string;
      kasi_trantib_hadir: boolean;
      kasi_trantib_name: string;
      kasi_trantib_phone: string;
      kasi_trantib_notes: string;
    }
  ) => callRpc<{ ok: boolean; kecamatan: KecamatanRecord }>('apiStaffCheckInKasiTrantib', token, payload),

  staffUpdateDeskProgress: (
    token: string,
    payload: {
      villageId: string;
      status: 'PENDAMPINGAN_DESK' | 'DRAF_TERKUMPUL';
      desk_assigned?: number;
      anggota_sk_lama: number;
      anggota_sk_baru: number;
      anggota_aslinmas: number;
      anggota_kendala_nik: number;
      rekon_notes: string;
      fileName?: string;
      mimeType?: string;
      base64Data?: string;
    }
  ) => callRpc<{ ok: boolean; village: VillageRecord }>('apiStaffUpdateDeskProgress', token, payload),

  staffUploadFinalPdfManual: (
    token: string,
    payload: {
      villageId: string;
      revisionNote?: string;
      nomorSkFinal: string;
      tanggalSkFinal: string;
      fileName: string;
      mimeType: string;
      base64Data: string;
    }
  ) =>
    callRpc<{ ok: boolean; village?: VillageRecord; submission?: PdfSubmissionRecord; error?: string }>(
      'apiStaffUploadFinalPdfManual',
      token,
      payload
    ),

  staffVerifyFinalPdf: (
    token: string,
    payload: {
      villageId: string;
      decision: 'TERVERIFIKASI' | 'REVISI_PDF';
      verif_ttd_kades: boolean;
      verif_stempel: boolean;
      verif_sesuai_draf: boolean;
      verif_notes: string;
    }
  ) => callRpc<{ ok: boolean; village: VillageRecord }>('apiStaffVerifyFinalPdf', token, payload),

  adminGetControlData: (token: string) =>
    callRpc<{ ok: boolean; users: AppUser[]; logs: ActivityLog[] }>('apiAdminGetControlData', token),

  adminSaveUser: (
    token: string,
    payload: {
      id?: string;
      username: string;
      full_name: string;
      role: 'admin' | 'petugas';
      desk_number: number;
      phone: string;
      is_active: boolean;
      password?: string;
    }
  ) => callRpc<{ ok: boolean }>('apiAdminSaveUser', token, payload),

  adminUpdateDeskAssignments: (
    token: string,
    payload: { kecamatanAssignments: { kecamatanId: string; desk_number: number }[]; syncVillages?: boolean }
  ) => callRpc<{ ok: boolean }>('apiAdminUpdateDeskAssignments', token, payload),

  adminUpdateSettings: (token: string, payload: EventSettings) =>
    callRpc<{ ok: boolean; settings: EventSettings }>('apiAdminUpdateSettings', token, payload),

  adminUpdateVillageMeta: (
    token: string,
    payload: {
      villageId: string;
      regenerateKode?: boolean;
      desk_assigned?: number;
      resetStatusToBelumHadir?: boolean;
    }
  ) => callRpc<{ ok: boolean; village: VillageRecord }>('apiAdminUpdateVillageMeta', token, payload),
};
