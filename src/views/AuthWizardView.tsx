import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  LogOut,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { ECOSYSTEM_PARTNERS, PARTNER_MAP } from '../data/ecosystem';
import {
  isSupabaseConfigured,
  PENDING_ROLE_STORAGE_KEY,
  supabase,
  upsertUserProfile,
} from '../lib/supabase';
import type {
  AuthMode,
  CurrencyCode,
  LockedSimulation,
  PartnerRole,
  UserProfile,
} from '../types/dhid';
import {
  detectCurrencyFromLocation,
  formatIdr,
  generateDhidCode,
  isValidPartnerRole,
  validateAuthCredentials,
  validateStage1Input,
  type ValidationErrors,
} from '../utils/profitSimulator';

interface AuthWizardViewProps {
  initialMode: AuthMode;
  initialRole: PartnerRole;
  lockedSimulation: LockedSimulation | null;
  authenticatedUser: { id: string; email?: string; fullName?: string } | null;
  existingProfile: UserProfile | null;
  onBackToLanding: () => void;
  onProfileCompleted: (profile: UserProfile) => void;
  onSignOut?: () => void;
}

export function AuthWizardView({
  initialMode,
  initialRole,
  lockedSimulation,
  authenticatedUser,
  existingProfile,
  onBackToLanding,
  onProfileCompleted,
  onSignOut,
}: AuthWizardViewProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [role, setRole] = useState<PartnerRole>(
    isValidPartnerRole(existingProfile?.role) ? existingProfile.role : initialRole
  );
  const [email, setEmail] = useState(
    authenticatedUser?.email ?? existingProfile?.email ?? ''
  );
  const [password, setPassword] = useState('');

  // Stage 1 Universal 5 Fields
  const [fullName, setFullName] = useState(
    existingProfile?.full_name && existingProfile.full_name !== '-'
      ? existingProfile.full_name
      : authenticatedUser?.fullName ?? ''
  );
  const [hasNoBrand, setHasNoBrand] = useState(
    existingProfile?.brand_name === 'Belum Ada Brand'
  );
  const [brandName, setBrandName] = useState(
    existingProfile?.brand_name &&
      existingProfile.brand_name !== '-' &&
      existingProfile.brand_name !== 'Belum Ada Brand'
      ? existingProfile.brand_name
      : ''
  );
  const [whatsapp, setWhatsapp] = useState(
    existingProfile?.whatsapp && existingProfile.whatsapp !== '-'
      ? existingProfile.whatsapp
      : ''
  );
  const [cityCountry, setCityCountry] = useState(
    existingProfile?.city_country && existingProfile.city_country !== '-'
      ? existingProfile.city_country
      : 'Jakarta, Indonesia'
  );
  const [currencyOverride, setCurrencyOverride] = useState<CurrencyCode | null>(
    existingProfile?.currency ?? null
  );

  const [errors, setErrors] = useState<ValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (initialRole) {
      setRole(initialRole);
    }
  }, [initialRole]);

  const detectedCurrency = useMemo(
    () => currencyOverride ?? detectCurrencyFromLocation(cityCountry),
    [cityCountry, currencyOverride]
  );

  const selectedPartnerInfo = PARTNER_MAP[role];

  const handleGoogleOAuth = async () => {
    setSubmitError(null);
    setInfoMessage(null);

    if (!isSupabaseConfigured || !supabase) {
      setSubmitError(
        'Autentikasi Google belum aktif karena VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY belum tersedia pada repository secrets atau environment.'
      );
      return;
    }

    try {
      setOauthLoading(true);
      localStorage.setItem(PENDING_ROLE_STORAGE_KEY, role);

      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
        },
      });

      if (error) {
        setSubmitError(error.message);
        setOauthLoading(false);
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Gagal memulai sesi Google OAuth.'
      );
      setOauthLoading(false);
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setInfoMessage(null);

    const credErrors = validateAuthCredentials(email, password);
    if (Object.keys(credErrors).length > 0) {
      setErrors(credErrors);
      return;
    }
    setErrors({});

    if (!isSupabaseConfigured || !supabase) {
      setSubmitError(
        'Koneksi Supabase belum terkonfigurasi. Pastikan VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY tersedia di repository secrets atau environment.'
      );
      return;
    }

    try {
      setSubmitting(true);
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setSubmitError(error.message);
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Terjadi kesalahan saat masuk.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleStage1Submit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setInfoMessage(null);

    const stage1Errors = validateStage1Input({
      role,
      fullName,
      brandName,
      hasNoBrand,
      whatsapp,
      cityCountry,
    });

    const credErrors =
      mode === 'signup' ? validateAuthCredentials(email, password) : {};

    const combinedErrors = { ...stage1Errors, ...credErrors };
    if (Object.keys(combinedErrors).length > 0) {
      setErrors(combinedErrors);
      return;
    }
    setErrors({});

    if (!isSupabaseConfigured || !supabase) {
      setSubmitError(
        'Koneksi Supabase belum terkonfigurasi. Pastikan VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY tersedia di repository secrets atau environment.'
      );
      return;
    }

    try {
      setSubmitting(true);
      const resolvedBrandName = hasNoBrand
        ? 'Belum Ada Brand'
        : brandName.trim();

      if (mode === 'complete_profile' && authenticatedUser) {
        const { data, error } = await upsertUserProfile({
          id: authenticatedUser.id,
          email: authenticatedUser.email ?? email.trim(),
          role,
          full_name: fullName.trim(),
          brand_name: resolvedBrandName,
          whatsapp: whatsapp.trim(),
          city_country: cityCountry.trim(),
          currency: detectedCurrency,
          onboarding_code:
            existingProfile?.onboarding_code ??
            generateDhidCode(authenticatedUser.id, role),
        });

        if (error || !data) {
          setSubmitError(error ?? 'Gagal menyimpan profil ke database.');
          return;
        }

        localStorage.removeItem(PENDING_ROLE_STORAGE_KEY);
        onProfileCompleted(data);
        return;
      }

      // Stage 1 Email + Password Signup
      localStorage.setItem(PENDING_ROLE_STORAGE_KEY, role);

      const { data: signUpData, error: signUpError } =
        await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              role,
            },
          },
        });

      if (signUpError) {
        setSubmitError(signUpError.message);
        return;
      }

      const createdUser = signUpData.user;
      if (!createdUser) {
        setSubmitError('Pendaftaran tidak menghasilkan ID pengguna yang valid.');
        return;
      }

      // Persist Stage 1 profile immediately if session is active
      if (signUpData.session) {
        const { data: profileData, error: profileError } =
          await upsertUserProfile({
            id: createdUser.id,
            email: createdUser.email ?? email.trim(),
            role,
            full_name: fullName.trim(),
            brand_name: resolvedBrandName,
            whatsapp: whatsapp.trim(),
            city_country: cityCountry.trim(),
            currency: detectedCurrency,
            onboarding_code: generateDhidCode(createdUser.id, role),
          });

        if (profileError || !profileData) {
          setSubmitError(
            profileError ?? 'Akun dibuat, namun gagal menyimpan profil awal.'
          );
          return;
        }

        localStorage.removeItem(PENDING_ROLE_STORAGE_KEY);
        onProfileCompleted(profileData);
      } else {
        setInfoMessage(
          'Tautan verifikasi telah dikirim ke email Anda. Setelah konfirmasi email, Anda akan diarahkan otomatis ke ruang kerja.'
        );
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan saat memproses pendaftaran.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      {/* Minimal Header */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <BrandLogo
            showSubtitle
            size="sm"
            onClick={mode === 'complete_profile' ? undefined : onBackToLanding}
          />

          {mode === 'complete_profile' && onSignOut ? (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0F172A] px-3 py-2 rounded-lg hover:bg-slate-100 transition-colors"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onBackToLanding}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0F172A] px-3 py-2 rounded-lg hover:bg-slate-100 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Kembali ke Beranda</span>
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-xl w-full mx-auto px-4 py-8 sm:py-12">
        {/* Locked Profit Simulation Summary */}
        {lockedSimulation && (
          <div
            data-testid="locked-simulation-banner"
            className="mb-6 bg-emerald-50/70 border border-emerald-200 rounded-xl p-4"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-semibold text-[#059669]">
                Estimasi Simulasi Terkunci
              </p>
              <span className="text-xs font-mono-tabular font-semibold text-[#0F172A]">
                {lockedSimulation.code}
              </span>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-3 text-xs">
              <div>
                <span className="text-slate-500 block">Produk</span>
                <span className="font-semibold text-[#0F172A]">
                  {lockedSimulation.categoryLabel}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Kuantitas</span>
                <span className="font-mono-tabular font-semibold text-[#0F172A]">
                  {lockedSimulation.quantity.toLocaleString('id-ID')} pcs
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Modal Awal</span>
                <span className="font-mono-tabular font-semibold text-[#0F172A]">
                  {formatIdr(lockedSimulation.initialCapitalIdr)}
                </span>
              </div>
            </div>
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          {/* Mode Tabs (hidden when completing post-OAuth profile) */}
          {mode !== 'complete_profile' ? (
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setErrors({});
                  setSubmitError(null);
                }}
                className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
                  mode === 'signup'
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                Daftar Akun Baru
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrors({});
                  setSubmitError(null);
                }}
                className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
                  mode === 'login'
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                Masuk ke Ruang Kerja
              </button>
            </div>
          ) : (
            <div className="mb-6 pb-4 border-b border-slate-200">
              <p className="text-xs font-semibold text-[#059669]">
                Tahap 1 dari 2 · Lengkapi Profil Mitra
              </p>
              <h1 className="mt-1 text-xl font-bold text-[#0F172A]">
                Aktifkan Ruang Kerja {selectedPartnerInfo.shortTitle}
              </h1>
              <p className="mt-1 text-xs text-slate-500">
                Lengkapi 5 data dasar berikut agar sistem dapat menyiapkan ruang kerja sesuai peran
                Anda.
              </p>
            </div>
          )}

          {mode !== 'complete_profile' && (
            <div className="mb-6">
              <h1 className="text-xl font-bold text-[#0F172A]">
                {mode === 'login'
                  ? 'Masuk ke DomestiqHubID'
                  : 'Registrasi Mitra Ekosistem (Tahap 1)'}
              </h1>
              <p className="mt-1 text-xs text-slate-500">
                {mode === 'login'
                  ? 'Akses ruang kerja produksi, legalitas, logistik, atau pembiayaan Anda.'
                  : 'Cukup isi 5 data dasar. Verifikasi lanjutan dapat dilengkapi setelah masuk ruang kerja.'}
              </p>
            </div>
          )}

          {/* Error & Info Alerts */}
          {submitError && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-800"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
              <span>{submitError}</span>
            </div>
          )}

          {infoMessage && (
            <div
              role="status"
              className="mb-5 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-900"
            >
              <CheckCircle2
                className="w-4 h-4 shrink-0 mt-0.5 text-[#059669]"
                aria-hidden="true"
              />
              <span>{infoMessage}</span>
            </div>
          )}

          {/* Google OAuth Button (available in login & stage 1 signup) */}
          {mode !== 'complete_profile' && (
            <>
              <button
                type="button"
                onClick={handleGoogleOAuth}
                disabled={oauthLoading}
                className="w-full py-2.5 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[#0F172A] text-sm font-semibold inline-flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
              >
                {oauthLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                )}
                <span>Lanjutkan dengan Google</span>
              </button>

              <div className="my-5 flex items-center gap-3">
                <div className="flex-1 h-px bg-slate-200" />
                <span className="text-xs text-slate-400">atau dengan email</span>
                <div className="flex-1 h-px bg-slate-200" />
              </div>
            </>
          )}

          {/* Login Form */}
          {mode === 'login' && (
            <form onSubmit={handleLoginSubmit} noValidate className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Alamat Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@perusahaan.id"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669]"
                />
                {errors.email && (
                  <p className="mt-1 text-xs text-red-600">{errors.email}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Kata Sandi
                </label>
                <input
                  id="login-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669]"
                />
                {errors.password && (
                  <p className="mt-1 text-xs text-red-600">{errors.password}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                {submitting && (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                )}
                <span>Masuk ke Ruang Kerja</span>
              </button>
            </form>
          )}

          {/* Stage 1 Signup / Post-OAuth Complete Profile Form (ONLY 5 universal fields) */}
          {(mode === 'signup' || mode === 'complete_profile') && (
            <form onSubmit={handleStage1Submit} noValidate className="space-y-4">
              {/* Field 1: Role */}
              <div>
                <label
                  htmlFor="stage1-role"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  1. Peran dalam Ekosistem
                </label>
                <select
                  id="stage1-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as PartnerRole)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669]"
                >
                  {ECOSYSTEM_PARTNERS.map((p) => (
                    <option key={p.role} value={p.role}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>

              {/* Field 2: Nama Lengkap */}
              <div>
                <label
                  htmlFor="stage1-fullname"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  2. Nama Lengkap
                </label>
                <input
                  id="stage1-fullname"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Contoh: Nadia Kusuma"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669]"
                />
                {errors.fullName && (
                  <p className="mt-1 text-xs text-red-600">{errors.fullName}</p>
                )}
              </div>

              {/* Field 3: Nama Brand / Usaha + Belum punya nama brand */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="stage1-brand"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    3. Nama Brand / Usaha
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasNoBrand}
                      onChange={(e) => setHasNoBrand(e.target.checked)}
                      className="rounded border-slate-300 text-[#059669] focus:ring-[#059669]"
                    />
                    <span>Belum punya nama brand</span>
                  </label>
                </div>
                <input
                  id="stage1-brand"
                  type="text"
                  disabled={hasNoBrand}
                  value={hasNoBrand ? 'Belum Ada Brand' : brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder="Contoh: PT Botanika Nusantara / Lumina Skin"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669]"
                />
                {errors.brandName && (
                  <p className="mt-1 text-xs text-red-600">{errors.brandName}</p>
                )}
              </div>

              {/* Field 4: Nomor WhatsApp Aktif */}
              <div>
                <label
                  htmlFor="stage1-whatsapp"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  4. Nomor WhatsApp Aktif
                </label>
                <input
                  id="stage1-whatsapp"
                  type="tel"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="Contoh: +6281234567890"
                  className="w-full px-3.5 py-2.5 text-sm font-mono-tabular rounded-lg border border-slate-300 focus:outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669]"
                />
                {errors.whatsapp && (
                  <p className="mt-1 text-xs text-red-600">{errors.whatsapp}</p>
                )}
              </div>

              {/* Field 5: Kota / Negara Domisili (Auto Currency) */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="stage1-city"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    5. Kota / Negara Domisili
                  </label>
                  <span className="text-[11px] font-mono-tabular text-slate-500">
                    Mata Uang Otomatis:{' '}
                    <strong className="text-[#059669]">{detectedCurrency}</strong>
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    id="stage1-city"
                    type="text"
                    value={cityCountry}
                    onChange={(e) => {
                      setCityCountry(e.target.value);
                      setCurrencyOverride(null);
                    }}
                    placeholder="Contoh: Bandung, Indonesia / Singapore"
                    className="sm:col-span-2 px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669]"
                  />
                  <select
                    aria-label="Pilih mata uang"
                    value={detectedCurrency}
                    onChange={(e) =>
                      setCurrencyOverride(e.target.value as CurrencyCode)
                    }
                    className="px-3 py-2.5 text-sm font-mono-tabular rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669]"
                  >
                    <option value="IDR">IDR</option>
                    <option value="USD">USD</option>
                    <option value="SGD">SGD</option>
                  </select>
                </div>
                {errors.cityCountry && (
                  <p className="mt-1 text-xs text-red-600">
                    {errors.cityCountry}
                  </p>
                )}
              </div>

              {/* Email & Password for standard signup */}
              {mode === 'signup' && (
                <div className="pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="signup-email"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Email Akun
                    </label>
                    <input
                      id="signup-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="founder@brand.id"
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669]"
                    />
                    {errors.email && (
                      <p className="mt-1 text-xs text-red-600">{errors.email}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="signup-password"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Kata Sandi
                    </label>
                    <input
                      id="signup-password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:border-[#059669] focus:ring-1 focus:ring-[#059669]"
                    />
                    {errors.password && (
                      <p className="mt-1 text-xs text-red-600">
                        {errors.password}
                      </p>
                    )}
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-4 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                )}
                <span>
                  {mode === 'complete_profile'
                    ? 'Simpan & Masuk ke Ruang Kerja'
                    : 'Buat Akun & Lanjut ke Ruang Kerja'}
                </span>
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
