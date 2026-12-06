import React, { useState } from 'react';
import { Lock, LogIn, AlertTriangle, Info, Shield } from 'lucide-react';
import { api } from '../services/api';
import type { AppUser } from '../types';

interface LoginModalProps {
  onSuccess: (token: string, user: AppUser) => void;
  onCancel: () => void;
  showAccountInfo?: boolean;
  appName?: string;
  deskCount?: number;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  onSuccess,
  onCancel,
  showAccountInfo = true,
  appName = 'Bidang Linmas Satpol PP Kab. Tangerang',
  deskCount = 4,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showHint, setShowHint] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.login({ username: username.trim(), password });
      if (!res.ok || !res.token || !res.user) {
        setError(res.error || 'Login gagal.');
      } else {
        onSuccess(res.token, res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghubungi server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 460, margin: '28px auto' }}>
      <div className="card card-pad">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <div style={{ width: 42, height: 42, borderRadius: 10, background: '#0f172a', color: '#fbbf24', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Shield size={22} />
          </div>
          <div>
            <h2 style={{ fontSize: 17, fontWeight: 800 }}>Login Petugas / Administrator</h2>
            <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              {appName}
            </p>
          </div>
        </div>

        {error && (
          <div className="alert alert-danger" style={{ marginBottom: 12 }}>
            <AlertTriangle size={17} style={{ flexShrink: 0 }} />
            <div>{error}</div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid" style={{ gap: 12 }}>
          <div>
            <label className="field-label">Username</label>
            <input
              className="input"
              placeholder="Contoh: admin / registrasi / petugas1"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoFocus
              required
            />
          </div>
          <div>
            <label className="field-label">Password</label>
            <input
              type="password"
              className="input"
              placeholder="Masukkan password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 4 }}>
            <button type="button" className="btn" onClick={onCancel}>
              Kembali ke Dashboard Umum
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              <LogIn size={15} /> {loading ? 'Memeriksa...' : 'Masuk'}
            </button>
          </div>
        </form>

        {showAccountInfo && (
          <div style={{ marginTop: 16, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
            <button
              type="button"
              className="btn btn-sm"
              style={{ width: '100%' }}
              onClick={() => setShowHint((v) => !v)}
            >
              <Info size={14} /> {showHint ? 'Sembunyikan Info Akun Bawaan' : 'Lihat Info Akun Bawaan (Setup Awal)'}
            </button>

            {showHint && (
              <div style={{ marginTop: 10, padding: 10, borderRadius: 8, background: 'var(--bg-subtle)', border: '1px solid var(--border)', fontSize: 12 }}>
                <div style={{ fontWeight: 700, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Lock size={13} /> Akun Default Awal (Segera ubah di menu Admin):
                </div>
                <div>• <strong>Admin:</strong> <code>admin</code> / <code>SatpolPP2026!</code></div>
                <div>• <strong>Meja Registrasi:</strong> <code>registrasi</code> / <code>Linmas2026!</code></div>
                {Array.from({ length: Math.max(1, Math.min(12, deskCount)) }, (_, i) => i + 1).map((d) => (
                  <div key={d}>
                    • <strong>Petugas Desk {d}:</strong> <code>petugas{d}</code> / <code>{d <= 4 ? `Desk${d}@2026` : '(sesuai pengaturan Admin)'}</code>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
