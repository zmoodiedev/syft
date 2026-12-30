'use client';

import { useState, useEffect, useRef, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'react-hot-toast';
import { FiArrowLeft, FiArrowUpRight } from 'react-icons/fi';
import { useAuth } from '@/app/context/AuthContext';
import { getUserProfile, updateUserProfile } from '@/app/lib/user';
import { UserProfile } from '@/app/models/User';
import { usePushNotification } from '@/app/hooks/usePushNotification';
import { openNativePushSettings } from '@/app/lib/nativePush';
import DeleteAccountModal from '@/app/components/DeleteAccountModal';
import SignInMethods from '@/app/components/account/SignInMethods';
import { uploadImage, deleteImage } from '@/lib/cloudinary';
import { auth } from '@/app/lib/firebase';
import { Spinner } from '@/app/components/editorial/forms';
import { Sprig } from '@/app/components/editorial/PassedAround';
import { useInApp } from '@/app/hooks/useInApp';

const BIO_MAX = 160;
const PHOTO_MAX_MB = 15;

/** The only fields this page edits. Saving sends just these, never tier or subscription data. */
interface Editable {
  displayName: string;
  bio: string;
  profileVisibility: 'public' | 'private';
  friendsVisibility: 'public' | 'private';
}

const inputClass =
  'w-full bg-white border border-spruce/15 rounded-xl py-3 px-4 text-spruce placeholder:text-moss/50 ' +
  'focus:outline-none focus:ring-2 focus:ring-garden/25 focus:border-garden transition-colors';

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-garden';
const pillOutline =
  `inline-flex items-center justify-center gap-2 rounded-full border-2 border-spruce/15 text-spruce px-5 py-2 font-bold transition-colors hover:border-spruce/40 disabled:opacity-60 ${focusRing}`;
const pillInk =
  `inline-flex items-center justify-center gap-2 rounded-full bg-garden text-white px-6 py-2.5 font-bold transition-colors enabled:hover:bg-spruce disabled:opacity-60 ${focusRing}`;

function Card({ title, note, children }: { title: string; note?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-spruce/10 bg-white p-6 sm:p-8 shadow-sm">
      <h2 className="font-display font-semibold text-spruce text-2xl leading-tight tracking-[-0.02em]">{title}</h2>
      {note && <p className="mt-1.5 text-moss">{note}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

/** One setting: what it is on the left, its control on the right (underneath on phones). */
function SettingRow({ id, title, note, children }: { id?: string; title: string; note: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-x-8 gap-y-3 py-5 first:pt-0 last:pb-0">
      <div className="min-w-0">
        <p id={id && `${id}-title`} className="font-bold text-spruce">{title}</p>
        <div id={id && `${id}-note`} className="mt-0.5 text-moss" aria-live="polite">{note}</div>
      </div>
      {children}
    </div>
  );
}

/** Picks one of two or three short answers. The note beside it explains the one that's chosen. */
function Segmented<T extends string>({ id, value, options, onChange }: {
  id: string; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-labelledby={`${id}-title`} aria-describedby={`${id}-note`} className="inline-flex shrink-0 self-start sm:self-auto rounded-full bg-pistachio-soft p-1">
      {options.map(o => (
        <label
          key={o.value}
          className={`relative cursor-pointer rounded-full px-5 py-2 text-sm font-bold whitespace-nowrap transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-garden ${
            value === o.value ? 'bg-garden text-white' : 'text-spruce hover:bg-white/60'
          }`}
        >
          <input type="radio" name={id} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="sr-only" />
          {o.label}
        </label>
      ))}
    </div>
  );
}

function Switch({ on, onToggle, disabled, label }: { on: boolean; onToggle: () => void; disabled?: boolean; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={onToggle}
      className={`relative w-12 h-7 shrink-0 rounded-full transition-colors disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-garden ${on ? 'bg-garden' : 'bg-spruce/20'}`}
    >
      <span className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5' : ''}`} />
    </button>
  );
}

export default function EditProfilePage() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const { isSupported, isSubscribed, isBlocked, subscribe, unsubscribe } = usePushNotification();
  const [pushLoading, setPushLoading] = useState(false);
  const [profile, setProfile] = useState<Partial<UserProfile>>({});
  const [form, setForm] = useState<Editable>({ displayName: '', bio: '', profileVisibility: 'public', friendsVisibility: 'public' });
  const [saved, setSaved] = useState<Editable | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [portalLoading, setPortalLoading] = useState(false);
  // No Stripe links inside the Android app (Play billing rules).
  const inApp = useInApp();
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [nameError, setNameError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const savedRef = useRef(false);

  useEffect(() => {
    if (!user && !loading) router.push('/login');
  }, [user, loading, router]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const data = (await getUserProfile(user.uid)) as UserProfile | null;
        if (data) {
          setProfile(data);
          const initial: Editable = {
            displayName: data.displayName || '',
            bio: data.bio || '',
            profileVisibility: data.profileVisibility === 'private' ? 'private' : 'public',
            friendsVisibility: data.friendsVisibility === 'private' ? 'private' : 'public',
          };
          setForm(initial);
          setSaved(initial);
        }
      } catch (error) {
        console.error('Error loading profile:', error);
        toast.error('Your profile didn’t load. Try refreshing.');
      } finally {
        setLoading(false);
      }
    })();
  }, [user]);

  // Free the preview's memory when it changes.
  useEffect(() => () => { if (imagePreview) URL.revokeObjectURL(imagePreview); }, [imagePreview]);

  const dirty = !!saved && (
    form.displayName !== saved.displayName ||
    form.bio !== saved.bio ||
    form.profileVisibility !== saved.profileVisibility ||
    form.friendsVisibility !== saved.friendsVisibility ||
    !!imageFile || removePhoto
  );

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { if (!savedRef.current) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const set = <K extends keyof Editable>(key: K, value: Editable[K]) => setForm(f => ({ ...f, [key]: value }));

  const pickPhoto = (file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.error('That isn’t an image.'); return; }
    if (file.size > PHOTO_MAX_MB * 1024 * 1024) { toast.error(`Pick a photo under ${PHOTO_MAX_MB}MB.`); return; }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setRemovePhoto(false);
  };

  const discard = () => {
    if (saved) setForm(saved);
    setImageFile(null);
    setImagePreview(null);
    setRemovePhoto(false);
    setNameError('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !saved) return;
    if (!form.displayName.trim()) {
      setNameError('Add a name so friends know it’s you.');
      document.getElementById('displayName')?.focus();
      return;
    }
    setSaving(true);
    try {
      const token = await user.getIdToken();
      const oldPhoto = profile.photoURL || null;
      let photoURL: string | null | undefined;
      if (imageFile) photoURL = await uploadImage(imageFile, token);
      else if (removePhoto) photoURL = null;

      await updateUserProfile(user.uid, {
        displayName: form.displayName.trim(),
        bio: form.bio.trim(),
        profileVisibility: form.profileVisibility,
        friendsVisibility: form.friendsVisibility,
        ...(photoURL !== undefined ? { photoURL } : {}),
      });

      // Only now that the new photo is saved, tidy up the old one.
      if (photoURL !== undefined && oldPhoto && oldPhoto.includes('res.cloudinary.com')) {
        deleteImage(oldPhoto, token).catch(err => console.error('Error deleting old photo:', err));
      }

      savedRef.current = true;
      toast.success('Profile saved');
      router.push(`/profile/${user.uid}`);
    } catch (error) {
      console.error('Error updating profile:', error);
      toast.error('That didn’t save. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleManageSubscription = async () => {
    if (!auth.currentUser) return;
    setPortalLoading(true);
    try {
      const token = await auth.currentUser.getIdToken();
      const res = await fetch('/api/stripe/create-portal-session', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.url) window.location.href = data.url;
      else toast.error('Billing didn’t open. Try again.');
    } catch {
      toast.error('Something went wrong.');
    } finally {
      setPortalLoading(false);
    }
  };

  const togglePush = async () => {
    setPushLoading(true);
    try {
      const done = await (isSubscribed ? unsubscribe() : subscribe());
      if (!done && inApp) toast.error('That didn’t work. Try again.');
    } finally {
      setPushLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!user) return;
    const token = await user.getIdToken();
    const res = await fetch('/api/users/delete-account', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error('Failed to delete account');
    savedRef.current = true;
    // The account is gone, so drop the session too, then load the home page fresh (in the
    // app, middleware.ts makes that the start screen).
    try { await logout(); } catch {}
    window.location.replace('/');
  };

  if (loading) {
    return (
      <div className="bg-mint min-h-screen">
        <div className="container mx-auto max-w-6xl px-6 pt-8 sm:pt-12 pb-24 animate-pulse" aria-busy="true">
          <div className="h-4 w-28 rounded-full bg-spruce/10" />
          <div className="mt-5 h-14 w-72 rounded-xl bg-spruce/10" />
          <div className="mt-8 grid gap-6 lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-10">
            <div className="h-44 lg:h-[28rem] rounded-2xl bg-spruce/10" />
            <div className="space-y-6">
              <div className="h-72 rounded-2xl bg-spruce/10" />
              <div className="h-56 rounded-2xl bg-spruce/10" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  const photo = removePhoto ? null : imagePreview || profile.photoURL || null;
  const initial = (form.displayName || profile.email || '?').trim().charAt(0).toUpperCase();
  const isPro = profile.tier === 'Pro' || profile.tier === 'Beta Tester';

  return (
    <div className="bg-mint min-h-screen">
      <DeleteAccountModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={handleDeleteAccount}
        userProfile={profile as UserProfile}
      />

      <div className="container mx-auto max-w-6xl px-6 pt-8 sm:pt-12 pb-32">
        <header>
          <Link href={`/profile/${user?.uid}`} className={`inline-flex items-center gap-1.5 text-sm font-bold text-moss hover:text-spruce transition-colors ${focusRing}`}>
            <FiArrowLeft className="w-4 h-4" aria-hidden="true" />
            Your profile
          </Link>
          <h1 className="mt-4 font-display font-semibold text-spruce text-[clamp(2.5rem,6vw,4.25rem)] leading-[0.95] tracking-[-0.04em]">
            Edit profile.
          </h1>
        </header>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mt-8 sm:mt-10 grid items-start gap-6 lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-10"
        >
          {/* How you'll look to friends. Changes as you type. */}
          <aside
            aria-label="Preview"
            className="lg:sticky lg:top-8"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); pickPhoto(e.dataTransfer.files?.[0]); }}
          >
            <div className="paper-grain overflow-hidden rounded-2xl bg-pistachio px-5 py-6 sm:px-8 lg:px-7 lg:pt-12 lg:pb-7">
              <Sprig className="hidden lg:block absolute -right-3 -top-10 w-24 rotate-[28deg]" />
              <div className="relative -rotate-[0.6deg] lg:-rotate-1 flex items-center gap-5 rounded-[6px] border border-spruce/10 bg-white p-4 shadow-[0_24px_50px_-24px_rgba(var(--shadow-rgb),0.55)] lg:block lg:p-5">
                <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 rotate-2 w-16 h-5 bg-lemon/80" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  aria-label={photo ? 'Change photo' : 'Add a photo'}
                  className={`group relative block shrink-0 w-24 lg:w-full aspect-square overflow-hidden rounded-[4px] bg-pistachio-soft ${focusRing}`}
                >
                  {photo ? (
                    <Image src={photo} alt="" fill sizes="(max-width: 1024px) 108px, 270px" className="object-cover" unoptimized={photo.startsWith('blob:')} />
                  ) : (
                    <span className="absolute inset-0 flex items-center justify-center font-display font-semibold text-garden text-5xl lg:text-8xl" aria-hidden="true">{initial}</span>
                  )}
                  <span className="absolute inset-0 bg-spruce/55 text-white text-sm font-bold flex items-center justify-center opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity" aria-hidden="true">
                    {photo ? 'Change' : 'Add'}
                  </span>
                </button>
                <div className="min-w-0 lg:mt-4">
                  <p className="font-display font-semibold text-spruce text-2xl leading-tight tracking-[-0.02em] break-words line-clamp-2">
                    {form.displayName.trim() || 'Your name'}
                  </p>
                  <p className="mt-1 text-sm text-moss leading-relaxed break-words line-clamp-3 lg:line-clamp-none">
                    {form.bio.trim() || 'Your bio goes here.'}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-center gap-6 text-sm font-bold text-spruce">
                <button type="button" onClick={() => fileRef.current?.click()} className={`py-1 underline decoration-garden decoration-2 underline-offset-4 ${focusRing}`}>
                  {photo ? 'Change photo' : 'Add a photo'}
                </button>
                {photo && (
                  <button
                    type="button"
                    onClick={() => { setImageFile(null); setImagePreview(null); setRemovePhoto(true); }}
                    className={`py-1 hover:underline underline-offset-4 ${focusRing}`}
                  >
                    Remove
                  </button>
                )}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(e) => { pickPhoto(e.target.files?.[0]); e.target.value = ''; }}
              />
            </div>
          </aside>

          <div className="min-w-0 space-y-6">
            <form id="profile-form" onSubmit={handleSubmit} noValidate className="space-y-6">
              <Card title="About you">
                <div className="space-y-5">
                  <div>
                    <label htmlFor="displayName" className="block text-sm font-bold text-spruce mb-2">Name</label>
                    <input
                      id="displayName"
                      type="text"
                      autoComplete="name"
                      maxLength={60}
                      value={form.displayName}
                      onChange={(e) => { set('displayName', e.target.value); setNameError(''); }}
                      aria-invalid={!!nameError}
                      aria-describedby={nameError ? 'name-error' : undefined}
                      className={`${inputClass} ${nameError ? 'border-paprika' : ''}`}
                    />
                    {nameError && <p id="name-error" role="alert" className="mt-2 text-sm font-bold text-paprika-deep">{nameError}</p>}
                  </div>
                  <div>
                    <div className="flex items-baseline justify-between gap-4 mb-2">
                      <label htmlFor="bio" className="block text-sm font-bold text-spruce">Bio</label>
                      {form.bio.length > BIO_MAX / 2 && (
                        <span className={`text-sm tabular-nums ${form.bio.length > BIO_MAX - 20 ? 'text-garden font-bold' : 'text-moss'}`}>
                          {BIO_MAX - form.bio.length} left
                        </span>
                      )}
                    </div>
                    <textarea
                      id="bio"
                      rows={3}
                      maxLength={BIO_MAX}
                      value={form.bio}
                      onChange={(e) => set('bio', e.target.value)}
                      placeholder="What do you love to cook?"
                      className={`${inputClass} resize-none leading-relaxed`}
                    />
                  </div>
                </div>
              </Card>

              <Card title="Privacy" note="Each recipe also has its own setting.">
                <div className="divide-y divide-spruce/10">
                  <SettingRow
                    id="profileVisibility"
                    title="Can people find you in search?"
                    note={form.profileVisibility === 'public' ? 'Friends can search your name or email to add you.' : 'You won’t show up. You can still send requests yourself.'}
                  >
                    <Segmented
                      id="profileVisibility"
                      value={form.profileVisibility}
                      onChange={(v) => set('profileVisibility', v)}
                      options={[{ value: 'public', label: 'Yes' }, { value: 'private', label: 'No' }]}
                    />
                  </SettingRow>
                  <SettingRow
                    id="friendsVisibility"
                    title="Who can see your friends list?"
                    note={form.friendsVisibility === 'public' ? 'It shows on your profile for everyone.' : 'Everyone else sees it’s private.'}
                  >
                    <Segmented
                      id="friendsVisibility"
                      value={form.friendsVisibility}
                      onChange={(v) => set('friendsVisibility', v)}
                      options={[{ value: 'public', label: 'Anyone' }, { value: 'private', label: 'Just friends' }]}
                    />
                  </SettingRow>
                </div>
              </Card>
            </form>

            {/* These apply right away, so they live outside the form. */}
            <Card title="Account" note={profile.email && <>Signed in as <span className="font-bold text-spruce [overflow-wrap:anywhere]">{profile.email}</span></>}>
              <div className="divide-y divide-spruce/10">
                {user && <div className="pb-5"><SignInMethods user={user} /></div>}

                <SettingRow
                  title={profile.tier === 'Beta Tester' ? 'Beta tester' : isPro ? 'Syft Pro' : 'Free plan'}
                  note={profile.tier === 'Beta Tester'
                    ? 'Everything in Pro, on the house. Thanks for testing.'
                    : isPro ? 'Unlimited recipes, friends and sharing.' : `Up to 15 recipes. Pro adds unlimited recipes, friends and sharing.${inApp ? ' You can get it on the Syft website.' : ''}`}
                >
                  {inApp ? null : profile.tier === 'Pro' ? (
                    <button type="button" onClick={handleManageSubscription} disabled={portalLoading} className={`${pillOutline} shrink-0 self-start sm:self-auto`}>
                      {portalLoading ? <><Spinner light={false} /> Opening...</> : <>Manage billing <FiArrowUpRight className="w-4 h-4" aria-hidden="true" /></>}
                    </button>
                  ) : !isPro ? (
                    <Link href="/billing" className={`${pillInk} hover:bg-spruce shrink-0 self-start sm:self-auto`}>Go Pro</Link>
                  ) : null}
                </SettingRow>

                {isSupported && (
                  <div className="flex items-center justify-between gap-6 pt-5">
                    <div>
                      <p className="font-bold text-spruce">Notifications on this device</p>
                      <p className="mt-0.5 text-moss">
                        {!isBlocked
                          ? 'Friend requests and recipes sent to you.'
                          : inApp
                            ? 'Turned off in your phone’s settings. Allow notifications for Syft there first.'
                            : 'Blocked in your browser settings. Allow notifications for Syft there to turn this on.'}
                      </p>
                      {isBlocked && inApp && (
                        <button
                          type="button"
                          onClick={() => openNativePushSettings()}
                          className="mt-2 font-bold text-spruce underline decoration-garden decoration-2 underline-offset-4"
                        >
                          Open settings
                        </button>
                      )}
                    </div>
                    <Switch
                      on={isSubscribed}
                      disabled={pushLoading || isBlocked}
                      onToggle={togglePush}
                      label="Notifications on this device"
                    />
                  </div>
                )}
              </div>
            </Card>

            <section aria-label="Delete account" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-6 sm:px-8 pt-2">
              <p className="text-moss max-w-md">Deleting your account removes your profile, recipes, photos and friends for good.</p>
              <button
                type="button"
                onClick={() => setShowDeleteModal(true)}
                className={`shrink-0 self-start sm:self-auto py-1 font-bold text-paprika-deep hover:underline decoration-2 underline-offset-4 ${focusRing}`}
              >
                Delete my account
              </button>
            </section>
          </div>
        </motion.div>
      </div>

      {/* Save bar: shows once something changes */}
      <AnimatePresence>
        {dirty && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-x-0 bottom-[calc(var(--app-bottom,0px)+1rem)] z-40 px-4 pointer-events-none"
          >
            <div className="pointer-events-auto mx-auto w-full sm:w-fit flex items-center justify-end gap-x-4 rounded-full bg-white border border-spruce/10 shadow-[0_20px_50px_-20px_rgba(var(--shadow-rgb),0.5)] pl-6 pr-2 py-2">
              <p className="mr-auto sm:mr-0 text-sm text-moss">Unsaved changes</p>
              <button type="button" onClick={discard} disabled={saving} className="text-sm font-bold text-moss hover:text-spruce transition-colors px-2">
                Discard
              </button>
              <button type="submit" form="profile-form" disabled={saving} className={`${pillInk} whitespace-nowrap`}>
                {saving ? <><Spinner /> Saving...</> : 'Save'}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
