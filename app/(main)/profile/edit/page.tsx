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
import DeleteAccountModal from '@/app/components/DeleteAccountModal';
import SignInMethods from '@/app/components/account/SignInMethods';
import { uploadImage, deleteImage } from '@/lib/cloudinary';
import { auth } from '@/app/lib/firebase';
import { Spinner } from '@/app/components/editorial/forms';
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
  'w-full bg-white border border-cast-iron/15 rounded-xl py-3 px-4 text-cast-iron placeholder:text-steel/50 ' +
  'focus:outline-none focus:ring-2 focus:ring-light-green/25 focus:border-light-green transition-colors';

const pillOutline =
  'inline-flex items-center justify-center gap-2 rounded-full border-2 border-cast-iron/20 text-cast-iron px-5 py-2 font-bold transition-colors hover:border-cast-iron/50 disabled:opacity-50';
const pillInk =
  'inline-flex items-center justify-center gap-2 rounded-full bg-cast-iron text-cream px-6 py-2.5 font-bold shadow-[0_14px_30px_-12px_rgba(44,26,14,0.55)] transition-all duration-300 enabled:hover:-translate-y-0.5 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tomato';

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-x-12 gap-y-6 border-t-2 border-cast-iron py-10">
      <div className="lg:col-span-4">
        <h2 className="font-display font-semibold text-cast-iron text-[1.75rem] leading-tight tracking-[-0.02em]">{title}</h2>
        {note && <p className="mt-2 text-steel leading-relaxed max-w-xs">{note}</p>}
      </div>
      <div className="lg:col-span-8 min-w-0">{children}</div>
    </section>
  );
}

function Choice({
  name, value, checked, onChange, title, note,
}: { name: string; value: string; checked: boolean; onChange: () => void; title: string; note: string }) {
  return (
    <label className={`flex items-start gap-3 rounded-xl border-2 p-4 cursor-pointer transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-tomato ${
      checked ? 'border-cast-iron bg-white' : 'border-cast-iron/10 bg-white/60 hover:border-cast-iron/30'
    }`}>
      <input type="radio" name={name} value={value} checked={checked} onChange={onChange} className="sr-only" />
      <span aria-hidden="true" className={`mt-0.5 w-5 h-5 shrink-0 rounded-full border-2 flex items-center justify-center ${checked ? 'border-cast-iron' : 'border-cast-iron/30'}`}>
        {checked && <span className="w-2.5 h-2.5 rounded-full bg-tomato" />}
      </span>
      <span>
        <span className="block font-bold text-cast-iron">{title}</span>
        <span className="block text-sm text-steel mt-0.5">{note}</span>
      </span>
    </label>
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
      className={`relative w-12 h-7 shrink-0 rounded-full transition-colors disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tomato ${on ? 'bg-light-green' : 'bg-cast-iron/20'}`}
    >
      <span className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5' : ''}`} />
    </button>
  );
}

export default function EditProfilePage() {
  const { user } = useAuth();
  const router = useRouter();
  const { isSupported, isSubscribed, subscribe, unsubscribe } = usePushNotification();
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
  const [pushPermission, setPushPermission] = useState<NotificationPermission | 'unsupported'>('unsupported');
  const fileRef = useRef<HTMLInputElement>(null);
  const savedRef = useRef(false);

  useEffect(() => {
    if (typeof Notification !== 'undefined') setPushPermission(Notification.permission);
  }, [isSubscribed]);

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
      if (isSubscribed) await unsubscribe();
      else await subscribe();
    } finally {
      setPushLoading(false);
      if (typeof Notification !== 'undefined') setPushPermission(Notification.permission);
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
    router.push('/');
  };

  if (loading) {
    return (
      <div className="bg-eggshell min-h-screen">
        <div className="container mx-auto max-w-6xl px-6 pt-12 pb-24 animate-pulse" aria-busy="true">
          <div className="h-4 w-28 rounded-full bg-cast-iron/10" />
          <div className="mt-6 h-16 w-72 rounded-xl bg-cast-iron/10" />
          <div className="mt-12 h-56 rounded-xl bg-cast-iron/10" />
          <div className="mt-8 h-40 rounded-xl bg-cast-iron/10" />
        </div>
      </div>
    );
  }

  const photo = removePhoto ? null : imagePreview || profile.photoURL || null;
  const initial = (form.displayName || profile.email || '?').trim().charAt(0).toUpperCase();
  const isPro = profile.tier === 'Pro' || profile.tier === 'Beta Tester';

  return (
    <div className="bg-eggshell min-h-screen">
      <DeleteAccountModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={handleDeleteAccount}
        userProfile={profile as UserProfile}
      />

      <div className="container mx-auto max-w-6xl px-6 pt-10 sm:pt-12 pb-32">
        <motion.header initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="mb-10">
          <Link href={`/profile/${user?.uid}`} className="inline-flex items-center gap-1.5 text-sm font-bold text-steel hover:text-cast-iron transition-colors">
            <FiArrowLeft className="w-4 h-4" aria-hidden="true" />
            Your profile
          </Link>
          <h1 className="mt-5 font-display font-semibold text-cast-iron text-[clamp(2.75rem,6vw,4.5rem)] leading-[0.95] tracking-[-0.04em]">
            Edit profile.
          </h1>
        </motion.header>

        <form id="profile-form" onSubmit={handleSubmit} noValidate>
          <Section title="You" note="How you show up to friends.">
            <div className="flex flex-col sm:flex-row gap-8">
              {/* Photo */}
              <div
                className="shrink-0"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); pickPhoto(e.dataTransfer.files?.[0]); }}
              >
                <div className="relative w-36 -rotate-2">
                  <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 rotate-3 w-16 h-5 bg-tomato/25 border border-tomato/20 z-10" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    aria-label="Change photo"
                    className="group block w-full aspect-square rounded-[6px] bg-white p-2 shadow-[0_24px_50px_-24px_rgba(44,26,14,0.55)] border border-cast-iron/10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tomato"
                  >
                    <span className="relative block h-full w-full rounded-[3px] overflow-hidden bg-tomato/15">
                      {photo ? (
                        <Image src={photo} alt="" fill sizes="144px" className="object-cover" unoptimized={photo.startsWith('blob:')} />
                      ) : (
                        <span className="absolute inset-0 flex items-center justify-center font-display font-semibold text-tomato text-6xl" aria-hidden="true">{initial}</span>
                      )}
                      <span className="absolute inset-0 bg-cast-iron/55 text-cream text-sm font-bold flex items-center justify-center opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity">
                        Change
                      </span>
                    </span>
                  </button>
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  tabIndex={-1}
                  onChange={(e) => { pickPhoto(e.target.files?.[0]); e.target.value = ''; }}
                />
                <div className="mt-5 flex items-center gap-4 text-sm font-bold">
                  <button type="button" onClick={() => fileRef.current?.click()} className="text-cast-iron underline decoration-tomato decoration-2 underline-offset-4">
                    {photo ? 'Change photo' : 'Add a photo'}
                  </button>
                  {photo && (
                    <button
                      type="button"
                      onClick={() => { setImageFile(null); setImagePreview(null); setRemovePhoto(true); }}
                      className="text-steel hover:text-tomato transition-colors"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              {/* Name and bio */}
              <div className="flex-1 min-w-0 space-y-5">
                <div>
                  <label htmlFor="displayName" className="block text-sm font-bold text-cast-iron mb-2">Name</label>
                  <input
                    id="displayName"
                    type="text"
                    autoComplete="name"
                    maxLength={60}
                    value={form.displayName}
                    onChange={(e) => { set('displayName', e.target.value); setNameError(''); }}
                    aria-invalid={!!nameError}
                    aria-describedby={nameError ? 'name-error' : undefined}
                    className={`${inputClass} ${nameError ? 'border-tomato' : ''}`}
                  />
                  {nameError && <p id="name-error" role="alert" className="mt-2 text-sm font-bold text-tomato">{nameError}</p>}
                </div>
                <div>
                  <div className="flex items-baseline justify-between gap-4 mb-2">
                    <label htmlFor="bio" className="block text-sm font-bold text-cast-iron">Bio</label>
                    <span className={`text-xs tabular-nums ${form.bio.length > BIO_MAX - 20 ? 'text-tomato font-bold' : 'text-steel'}`}>
                      {form.bio.length} / {BIO_MAX}
                    </span>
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
                {profile.email && (
                  <p className="text-sm text-steel">
                    Signed in as <span className="font-bold text-cast-iron break-all">{profile.email}</span>
                  </p>
                )}
              </div>
            </div>
          </Section>

          <Section title="Privacy" note="Your recipes have their own setting on each recipe.">
            <fieldset>
              <legend className="font-bold text-cast-iron mb-3">Can people find you in search?</legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Choice name="profileVisibility" value="public" checked={form.profileVisibility === 'public'} onChange={() => set('profileVisibility', 'public')}
                  title="Yes" note="Friends can search your name or email to add you." />
                <Choice name="profileVisibility" value="private" checked={form.profileVisibility === 'private'} onChange={() => set('profileVisibility', 'private')}
                  title="No" note="You won’t show up. You can still send requests yourself." />
              </div>
            </fieldset>
            <fieldset className="mt-8">
              <legend className="font-bold text-cast-iron mb-3">Who can see your friends list?</legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Choice name="friendsVisibility" value="public" checked={form.friendsVisibility === 'public'} onChange={() => set('friendsVisibility', 'public')}
                  title="Anyone" note="It shows on your profile for everyone." />
                <Choice name="friendsVisibility" value="private" checked={form.friendsVisibility === 'private'} onChange={() => set('friendsVisibility', 'private')}
                  title="Just my friends" note="Everyone else sees it’s private." />
              </div>
            </fieldset>
          </Section>
        </form>

        {/* These apply right away, so they live outside the form. */}
        {user && (
          <Section title="Sign in" note="Ways into this account. Set up both and either one works.">
            <SignInMethods user={user} />
          </Section>
        )}

        <Section title="Plan">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl bg-cream border border-cast-iron/10 p-5">
            <div>
              <p className="font-display font-semibold text-cast-iron text-2xl tracking-[-0.02em]">
                {profile.tier === 'Beta Tester' ? 'Beta tester' : isPro ? 'Syft Pro' : 'Free'}
              </p>
              <p className="mt-1 text-steel">
                {profile.tier === 'Beta Tester'
                  ? 'Everything in Pro, on the house. Thanks for testing.'
                  : isPro ? 'Unlimited recipes, friends and sharing.' : inApp ? 'Up to 15 recipes.' : 'Up to 15 recipes. Pro adds unlimited recipes, friends and sharing.'}
              </p>
            </div>
            {inApp ? null : profile.tier === 'Pro' ? (
              <button type="button" onClick={handleManageSubscription} disabled={portalLoading} className={`${pillOutline} shrink-0 self-start sm:self-auto`}>
                {portalLoading ? <><Spinner light={false} /> Opening...</> : <>Manage billing <FiArrowUpRight className="w-4 h-4" aria-hidden="true" /></>}
              </button>
            ) : !isPro ? (
              <Link href="/billing" className={`${pillInk} shrink-0 self-start sm:self-auto`}>Go Pro</Link>
            ) : null}
          </div>
        </Section>

        {isSupported && (
          <Section title="Notifications">
            <div className="flex items-start justify-between gap-6">
              <div>
                <p className="font-bold text-cast-iron">Push notifications on this device</p>
                <p className="mt-1 text-steel">
                  {pushPermission === 'denied'
                    ? 'Blocked in your browser settings. Allow notifications for Syft there to turn this on.'
                    : 'Friend requests and recipes sent to you.'}
                </p>
              </div>
              <Switch
                on={isSubscribed}
                disabled={pushLoading || pushPermission === 'denied'}
                onToggle={togglePush}
                label="Push notifications on this device"
              />
            </div>
          </Section>
        )}

        <Section title="Delete account">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-steel max-w-md">Deletes your profile, recipes, photos and friends for good. There’s no undo.</p>
            <button
              type="button"
              onClick={() => setShowDeleteModal(true)}
              className="shrink-0 self-start sm:self-auto rounded-full border-2 border-tomato/40 text-tomato px-5 py-2 font-bold transition-colors hover:bg-tomato hover:text-white hover:border-tomato"
            >
              Delete my account
            </button>
          </div>
        </Section>
      </div>

      {/* Save bar: shows once something changes */}
      <AnimatePresence>
        {dirty && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-x-0 bottom-4 z-40 px-4 pointer-events-none"
          >
            <div className="pointer-events-auto mx-auto w-full sm:w-fit flex items-center justify-end gap-x-4 rounded-full bg-white border border-cast-iron/10 shadow-[0_20px_50px_-20px_rgba(44,26,14,0.5)] pl-6 pr-2 py-2">
              <p className="mr-auto sm:mr-0 text-sm text-steel">Unsaved changes</p>
              <button type="button" onClick={discard} disabled={saving} className="text-sm font-bold text-steel hover:text-cast-iron transition-colors px-2">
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
