import { useState, useEffect, type FormEvent } from 'react';
import { Copy, Check } from 'lucide-react';
import Layout from '../components/Layout';
import client from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useNotes } from '../hooks/useNotes';
import { formatDate } from '../utils/formatters';
import { useSingleKeyShortcutsEnabled } from '../utils/shortcutPreferences';
import type { ApiResponse, User } from '../types';
import styles from './ProfilePage.module.css';

export default function ProfilePage() {
  const { user, logout, refreshUser } = useAuth();
  const { notes, allTags, errorMessage, fetchNotes } = useNotes();
  const [hasCopiedId, setHasCopiedId] = useState(false);
  const [singleKeyEnabled, setSingleKeyEnabled] = useSingleKeyShortcutsEnabled();

  const [profileName, setProfileName] = useState(user?.name || '');
  const [profileEmail, setProfileEmail] = useState(user?.email || '');
  const [profileFeedback, setProfileFeedback] = useState<{ text: string; isError?: boolean } | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordFeedback, setPasswordFeedback] = useState<{ text: string; isError?: boolean } | null>(null);
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  useEffect(() => {
    setProfileName(user?.name || '');
    setProfileEmail(user?.email || '');
  }, [user?.name, user?.email]);

  const safeNotes = Array.isArray(notes) ? notes.filter(Boolean) : [];
  const activeNotes = safeNotes.filter((n) => !Array.isArray(n.tags) || !n.tags.includes('archive'));
  const safeTags = (Array.isArray(allTags) ? allTags : []).filter((t) => t !== 'archive');
  const userInitial = user?.name ? user.name.charAt(0).toUpperCase() : 'U';
  const pinnedCount = activeNotes.filter((n) => n.isPinned).length;
  const memberSince = formatDate(user?.createdAt);

  const handleCopyId = async () => {
    if (!user?.id || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(user.id);
      setHasCopiedId(true);
      setTimeout(() => setHasCopiedId(false), 2000);
    } catch (err) {
      console.error('Failed to copy user ID:', err);
    }
  };

  const handleProfileSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setProfileFeedback(null);
    const trimmedName = profileName.trim();
    const trimmedEmail = profileEmail.trim();
    if (!trimmedName) {
      setProfileFeedback({ text: 'Name is required.', isError: true });
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(trimmedEmail)) {
      setProfileFeedback({ text: 'Enter a valid email address.', isError: true });
      return;
    }

    setIsSavingProfile(true);
    try {
      const response = await client.patch<ApiResponse<User>>('/users/me', {
        name: trimmedName,
        email: trimmedEmail,
      });
      if (response.data.data) {
        localStorage.setItem('notes_user_data', JSON.stringify(response.data.data));
        await refreshUser();
      }
      setProfileFeedback({ text: 'Profile updated.' });
    } catch (err: unknown) {
      const apiError = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setProfileFeedback({ text: apiError || 'Failed to update profile.', isError: true });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setPasswordFeedback(null);
    if (!currentPassword) {
      setPasswordFeedback({ text: 'Current password is required.', isError: true });
      return;
    }
    if (newPassword.length < 8) {
      setPasswordFeedback({ text: 'New password must be at least 8 characters.', isError: true });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordFeedback({ text: 'New passwords do not match.', isError: true });
      return;
    }

    setIsSavingPassword(true);
    try {
      await client.put('/users/me/password', { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordFeedback({ text: 'Password updated.' });
    } catch (err: unknown) {
      const apiError = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setPasswordFeedback({ text: apiError || 'Failed to update password.', isError: true });
    } finally {
      setIsSavingPassword(false);
    }
  };

  const handleDeleteAccount = async (event: FormEvent) => {
    event.preventDefault();
    setDeleteError('');
    if (!deletePassword) {
      setDeleteError('Enter your password to confirm account deletion.');
      return;
    }

    setIsDeletingAccount(true);
    try {
      await client.delete('/users/me', { data: { password: deletePassword } });
      logout();
    } catch (err: unknown) {
      const apiError = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
      setDeleteError(apiError || 'Failed to delete account.');
      setIsDeletingAccount(false);
    }
  };

  return (
    <Layout folders={safeTags}>
      <div className={styles.container}>
        <h1 className={styles.pageTitle}>My Profile</h1>
        {errorMessage && (
          <div className={styles.errorBanner} role="alert">
            <span>{errorMessage}</span>
            <button type="button" className={styles.retryBtn} onClick={() => fetchNotes()}>
              Retry
            </button>
          </div>
        )}
        <div className={styles.profileCard}>
          <div className={styles.headerSection}>
            <div className={styles.avatarLarge}>{userInitial}</div>
            <div className={styles.titleSection}>
              <h2 className={styles.name}>{user?.name}</h2>
              <span className={styles.email}>{user?.email}</span>
            </div>
          </div>

          <div className={styles.infoGrid}>
            <div className={styles.statBox}>
              <span className={styles.statValue}>{activeNotes.length}</span>
              <span className={styles.statLabel}>Total Notes</span>
            </div>
            <div className={styles.statBox}>
              <span className={styles.statValue}>{pinnedCount}</span>
              <span className={styles.statLabel}>Pinned Notes</span>
            </div>
            <div className={styles.statBox}>
              <span className={styles.statValue}>{safeTags.length}</span>
              <span className={styles.statLabel}>Folders</span>
            </div>
          </div>

          <div className={styles.metaSection}>
            <div className={styles.metaRow}>
              <span className={styles.metaKey}>User ID</span>
              <span className={styles.metaValueWithAction}>
                <code className={styles.monoId}>{user?.id}</code>
                {user?.id && (
                  <button
                    type="button"
                    className={styles.copyBtn}
                    onClick={handleCopyId}
                    aria-label="Copy user ID"
                    title="Copy user ID"
                  >
                    {hasCopiedId ? <Check size={13} /> : <Copy size={13} />}
                  </button>
                )}
              </span>
            </div>
            <div className={styles.metaRow}>
              <span className={styles.metaKey}>Member Since</span>
              <span className={styles.metaValue}>{memberSince}</span>
            </div>
            <div className={styles.metaRow}>
              <span className={styles.metaKey}>Account Status</span>
              <span className={styles.metaValue}>Active</span>
            </div>
            <div className={styles.preferenceRow}>
              <div className={styles.preferenceCopy}>
                <label htmlFor="single-key-shortcuts-switch" className={styles.preferenceLabel}>
                  Single key shortcuts
                </label>
                <span className={styles.preferenceHint}>
                  Use Q, /, and T outside text fields. Ctrl+K always works.
                </span>
              </div>
              <button
                id="single-key-shortcuts-switch"
                type="button"
                role="switch"
                aria-checked={singleKeyEnabled}
                aria-label="Single key shortcuts"
                className={`${styles.switchBtn} ${singleKeyEnabled ? styles.switchBtnOn : ''}`}
                onClick={() => setSingleKeyEnabled(!singleKeyEnabled)}
              >
                <span className={styles.switchThumb} />
              </button>
            </div>
          </div>

          <div className={styles.sectionGrid}>
            <form className={styles.formSection} onSubmit={handleProfileSubmit} noValidate>
              <h3 className={styles.sectionHeading}>Edit Profile</h3>
              <label className={styles.fieldLabel} htmlFor="profile-name-input">
                Name
              </label>
              <input
                id="profile-name-input"
                type="text"
                className={styles.textInput}
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                required
              />
              <label className={styles.fieldLabel} htmlFor="profile-email-input">
                Email
              </label>
              <input
                id="profile-email-input"
                type="email"
                className={styles.textInput}
                value={profileEmail}
                onChange={(e) => setProfileEmail(e.target.value)}
                required
              />
              {profileFeedback && (
                <p
                  className={profileFeedback.isError ? styles.feedbackError : styles.feedbackSuccess}
                  role={profileFeedback.isError ? 'alert' : 'status'}
                >
                  {profileFeedback.text}
                </p>
              )}
              <button type="submit" className={styles.primaryBtn} disabled={isSavingProfile}>
                {isSavingProfile ? 'Saving...' : 'Save Profile'}
              </button>
            </form>

            <form className={styles.formSection} onSubmit={handlePasswordSubmit} noValidate>
              <h3 className={styles.sectionHeading}>Change Password</h3>
              <label className={styles.fieldLabel} htmlFor="current-password-input">
                Current Password
              </label>
              <input
                id="current-password-input"
                type="password"
                className={styles.textInput}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
              <label className={styles.fieldLabel} htmlFor="new-password-input">
                New Password
              </label>
              <input
                id="new-password-input"
                type="password"
                className={styles.textInput}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
              <label className={styles.fieldLabel} htmlFor="confirm-password-input">
                Confirm New Password
              </label>
              <input
                id="confirm-password-input"
                type="password"
                className={styles.textInput}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
              {passwordFeedback && (
                <p
                  className={passwordFeedback.isError ? styles.feedbackError : styles.feedbackSuccess}
                  role={passwordFeedback.isError ? 'alert' : 'status'}
                >
                  {passwordFeedback.text}
                </p>
              )}
              <button type="submit" className={styles.primaryBtn} disabled={isSavingPassword}>
                {isSavingPassword ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          </div>

          <div className={styles.actionFooter}>
            <button
              type="button"
              className={styles.logoutBtn}
              onClick={logout}
            >
              Log Out of Session
            </button>

            {!isConfirmingDelete ? (
              <button
                type="button"
                className={styles.deleteLinkBtn}
                onClick={() => setIsConfirmingDelete(true)}
              >
                Delete Account
              </button>
            ) : (
              <form className={styles.deleteConfirmForm} onSubmit={handleDeleteAccount}>
                <label className={styles.fieldLabel} htmlFor="delete-account-password">
                  Confirm password to delete account and all notes
                </label>
                <div className={styles.deleteConfirmRow}>
                  <input
                    id="delete-account-password"
                    type="password"
                    className={styles.textInput}
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="Current password"
                    required
                  />
                  <button type="submit" className={styles.logoutBtn} disabled={isDeletingAccount}>
                    {isDeletingAccount ? 'Deleting...' : 'Confirm Delete'}
                  </button>
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    onClick={() => {
                      setIsConfirmingDelete(false);
                      setDeletePassword('');
                      setDeleteError('');
                    }}
                  >
                    Cancel
                  </button>
                </div>
                {deleteError && (
                  <p className={styles.feedbackError} role="alert">
                    {deleteError}
                  </p>
                )}
              </form>
            )}
          </div>
        </div>
      </div>
    </Layout>
  );
}
