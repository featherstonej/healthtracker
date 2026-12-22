import {
  CheckCircle2,
  KeyRound,
  Monitor,
  Moon,
  Palette,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { ErrorBanner } from '../components/ErrorBanner';
import { useAuth } from '../context/useAuth';
import { useTheme } from '../context/useTheme';
import type { ThemePreference } from '../context/themeContextValue';
import { api, getErrorMessage, getFieldErrors } from '../lib/api';
import type { BloodType } from '../types/api';

export function ProfilePage() {
  const { user, setUser } = useAuth();
  const { preference, systemTheme, setPreference } = useTheme();

  const [bloodTypes, setBloodTypes] = useState<BloodType[]>([]);
  const [firstName, setFirstName] = useState(user?.firstName ?? '');
  const [lastName, setLastName] = useState(user?.lastName ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [dateOfBirth, setDateOfBirth] = useState(user?.dateOfBirth ?? '');
  const [bloodTypeId, setBloodTypeId] = useState(
    user?.bloodType ? String(user.bloodType.id) : '',
  );

  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileFieldErrors, setProfileFieldErrors] = useState<Record<string, string>>({});
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordFieldErrors, setPasswordFieldErrors] = useState<Record<string, string>>({});
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([api.getProfile(), api.getBloodTypes()])
      .then(([profile, types]) => {
        if (!active) return;
        setBloodTypes(types);
        setUser(profile);
        setFirstName(profile.firstName);
        setLastName(profile.lastName);
        setEmail(profile.email);
        setDateOfBirth(profile.dateOfBirth ?? '');
        setBloodTypeId(profile.bloodType ? String(profile.bloodType.id) : '');
      })
      .catch((err) => {
        if (active) {
          setProfileError(getErrorMessage(err, 'Unable to load your profile details.'));
        }
      });

    return () => {
      active = false;
    };
  }, [setUser]);

  const handleProfileSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileFieldErrors({});
    setProfileSuccess(null);

    const localErrors: Record<string, string> = {};
    if (!firstName.trim()) localErrors.firstName = 'First name is required';
    if (!lastName.trim()) localErrors.lastName = 'Last name is required';
    if (!email.trim()) localErrors.email = 'Email address is required';

    if (Object.keys(localErrors).length > 0) {
      setProfileFieldErrors(localErrors);
      return;
    }

    setProfileSaving(true);
    try {
      const updated = await api.updateProfile({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        dateOfBirth: dateOfBirth || null,
        bloodTypeId: bloodTypeId ? Number(bloodTypeId) : null,
      });
      setUser(updated);
      setProfileSuccess('Your profile has been updated.');
    } catch (err) {
      setProfileError(getErrorMessage(err, 'Failed to update profile.'));
      setProfileFieldErrors(getFieldErrors(err));
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordFieldErrors({});
    setPasswordSuccess(null);

    const localErrors: Record<string, string> = {};
    if (!currentPassword) {
      localErrors.currentPassword = 'Enter your current password';
    }
    if (newPassword.length < 8) {
      localErrors.newPassword = 'New password must be at least 8 characters long';
    }
    if (newPassword !== confirmNewPassword) {
      localErrors.confirmNewPassword = 'New passwords do not match';
    }

    if (Object.keys(localErrors).length > 0) {
      setPasswordFieldErrors(localErrors);
      return;
    }

    setPasswordSaving(true);
    try {
      await api.changePassword({
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordSuccess('Your password has been updated.');
    } catch (err) {
      setPasswordError(getErrorMessage(err, 'Unable to change your password.'));
      setPasswordFieldErrors(getFieldErrors(err));
    } finally {
      setPasswordSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Profile &amp; Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Manage your personal medical profile, appearance preferences, and account security.
        </p>
      </div>

      {/* Appearance Card (explicit 3-state theme preference) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-5 flex items-center gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-400">
            <Palette className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Appearance
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Choose a light or dark color theme, or follow your device&apos;s system setting.
            </p>
          </div>
        </div>

        <div
          role="radiogroup"
          aria-label="Color theme preference"
          className="grid grid-cols-1 gap-3 sm:grid-cols-3"
        >
          {(
            [
              {
                value: 'system',
                label: 'System',
                sublabel: `Currently ${systemTheme}`,
                icon: Monitor,
              },
              {
                value: 'light',
                label: 'Light',
                sublabel: 'Always bright',
                icon: Sun,
              },
              {
                value: 'dark',
                label: 'Dark',
                sublabel: 'Easy on the eyes',
                icon: Moon,
              },
            ] as Array<{
              value: ThemePreference;
              label: string;
              sublabel: string;
              icon: typeof Monitor;
            }>
          ).map(({ value, label, sublabel, icon: Icon }) => {
            const active = preference === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setPreference(value)}
                className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                  active
                    ? 'border-teal-600 bg-teal-50/70 text-teal-900 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-200'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800'
                }`}
              >
                <Icon
                  className={`h-5 w-5 shrink-0 ${
                    active
                      ? 'text-teal-600 dark:text-teal-400'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                  aria-hidden="true"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{label}</span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">
                    {sublabel}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Personal Information Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-5 flex items-center gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-400">
            <UserIcon className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Personal Information
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Update your name, contact email, date of birth, and blood type.
            </p>
          </div>
        </div>

        <form onSubmit={handleProfileSubmit} className="space-y-4" noValidate>
          <ErrorBanner message={profileError} />

          {profileSuccess && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/70 dark:bg-emerald-950/50 dark:text-emerald-200"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>{profileSuccess}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prof-first-name" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                First Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="prof-first-name"
                type="text"
                autoComplete="given-name"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                aria-invalid={Boolean(profileFieldErrors.firstName)}
                className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-500"
              />
              {profileFieldErrors.firstName && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{profileFieldErrors.firstName}</p>
              )}
            </div>

            <div>
              <label htmlFor="prof-last-name" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Last Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="prof-last-name"
                type="text"
                autoComplete="family-name"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                aria-invalid={Boolean(profileFieldErrors.lastName)}
                className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-500"
              />
              {profileFieldErrors.lastName && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{profileFieldErrors.lastName}</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="prof-email" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Email Address <span className="text-rose-500">*</span>
            </label>
            <input
              id="prof-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(profileFieldErrors.email)}
              className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-500"
            />
            {profileFieldErrors.email && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{profileFieldErrors.email}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prof-dob" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Date of Birth
              </label>
              <input
                id="prof-dob"
                type="date"
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                aria-invalid={Boolean(profileFieldErrors.dateOfBirth)}
                className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-500"
              />
              {profileFieldErrors.dateOfBirth && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{profileFieldErrors.dateOfBirth}</p>
              )}
            </div>

            <div>
              <label htmlFor="prof-blood-type" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Blood Type
              </label>
              <select
                id="prof-blood-type"
                value={bloodTypeId}
                onChange={(e) => setBloodTypeId(e.target.value)}
                aria-invalid={Boolean(profileFieldErrors.bloodTypeId)}
                className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-500"
              >
                <option value="">Not specified</option>
                {bloodTypes.map((bt) => (
                  <option key={bt.id} value={bt.id}>
                    {bt.type}
                  </option>
                ))}
              </select>
              {profileFieldErrors.bloodTypeId && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{profileFieldErrors.bloodTypeId}</p>
              )}
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={profileSaving}
              className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-teal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:opacity-50"
            >
              {profileSaving ? 'Saving…' : 'Save Profile'}
            </button>
          </div>
        </form>
      </section>

      {/* Change Password Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-5 flex items-center gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <KeyRound className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Change Password
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Use a strong password of at least 8 characters.
            </p>
          </div>
        </div>

        <form onSubmit={handlePasswordSubmit} className="space-y-4" noValidate>
          <ErrorBanner message={passwordError} />

          {passwordSuccess && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/70 dark:bg-emerald-950/50 dark:text-emerald-200"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>{passwordSuccess}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="pwd-current"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Current Password <span className="text-rose-500">*</span>
            </label>
            <input
              id="pwd-current"
              type="password"
              autoComplete="current-password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              aria-invalid={Boolean(passwordFieldErrors.currentPassword)}
              className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-500"
            />
            {passwordFieldErrors.currentPassword && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{passwordFieldErrors.currentPassword}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pwd-new" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                New Password <span className="text-rose-500">*</span>
              </label>
              <input
                id="pwd-new"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                placeholder="Min 8 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                aria-invalid={Boolean(passwordFieldErrors.newPassword)}
                className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-500"
              />
              {passwordFieldErrors.newPassword && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{passwordFieldErrors.newPassword}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="pwd-confirm"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Confirm New Password <span className="text-rose-500">*</span>
              </label>
              <input
                id="pwd-confirm"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                placeholder="Re-enter new password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                aria-invalid={Boolean(passwordFieldErrors.confirmNewPassword)}
                className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-500"
              />
              {passwordFieldErrors.confirmNewPassword && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {passwordFieldErrors.confirmNewPassword}
                </p>
              )}
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={passwordSaving}
              className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-700 dark:focus-visible:outline-teal-500"
            >
              {passwordSaving ? 'Updating…' : 'Update Password'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
