'use client';

import { useInApp } from '@/app/hooks/useInApp';
import NotInApp from '@/app/components/NotInApp';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { toast } from 'react-hot-toast';
import { collection, getCountFromServer, query, where } from 'firebase/firestore';
import { FiArrowUpRight, FiCheck } from 'react-icons/fi';
import { useAuth } from '@/app/context/AuthContext';
import { auth, db } from '@/app/lib/firebase';
import { getUserProfile } from '@/app/lib/user';
import { UserProfile } from '@/app/models/User';
import ProtectedRoute from '@/app/components/ProtectedRoute';
import { Spinner } from '@/app/components/editorial/forms';
import { useDetectedCurrency, Currency } from '@/app/hooks/useDetectedCurrency';

const FREE_LIMIT = 15;

type Cycle = 'monthly' | 'yearly';
type DateLike = { toDate?: () => Date } | Date | null | undefined;

// Billing fields the Stripe webhook keeps on the user's profile.
interface BillingProfile extends UserProfile {
  stripeCustomerId?: string;
  billingCycle?: Cycle;
  currentPeriodEnd?: DateLike;
  cancelAtPeriodEnd?: boolean;
  pendingTier?: string;
  pendingBillingCycle?: Cycle;
}

const PLANS: { id: Cycle; name: string; price: Record<Currency, string>; per: string; note: string }[] = [
  { id: 'yearly', name: 'Yearly', price: { USD: '$24.99', CAD: 'C$34.49' }, per: '/ year', note: 'Costs less than eight months of monthly.' },
  { id: 'monthly', name: 'Monthly', price: { USD: '$3.49', CAD: 'C$4.82' }, per: '/ month', note: 'Cancel whenever you like.' },
];

const PRO_FEATURES = ['Unlimited recipes', 'Friends and their cookbooks', 'Send recipes to friends', 'Priority support'];

function toDate(raw: DateLike): Date | null {
  if (!raw) return null;
  if (raw instanceof Date) return raw;
  return typeof raw.toDate === 'function' ? raw.toDate() : null;
}

function formatDate(raw: DateLike): string | null {
  const d = toDate(raw);
  return d ? d.toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' }) : null;
}

const pillInk =
  'inline-flex items-center justify-center gap-2 rounded-full bg-cast-iron text-cream px-6 py-3 font-bold shadow-[0_14px_30px_-12px_rgba(44,26,14,0.55)] transition-all duration-300 enabled:hover:-translate-y-0.5 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tomato';
const pillOutline =
  'inline-flex items-center justify-center gap-2 rounded-full border-2 border-cast-iron/20 text-cast-iron px-5 py-2.5 font-bold transition-colors hover:border-cast-iron/50 disabled:opacity-50';

function Section({ title, note, children, delay = 0 }: { title: string; note?: string; children: React.ReactNode; delay?: number }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay }}
      className="grid grid-cols-1 lg:grid-cols-12 gap-x-12 gap-y-6 border-t-2 border-cast-iron py-10"
    >
      <div className="lg:col-span-4">
        <h2 className="font-display font-semibold text-cast-iron text-[1.75rem] leading-tight tracking-[-0.02em]">{title}</h2>
        {note && <p className="mt-2 text-steel leading-relaxed max-w-xs">{note}</p>}
      </div>
      <div className="lg:col-span-8 min-w-0">{children}</div>
    </motion.section>
  );
}

function Notice({ title, children, action, tone = 'warn' }: { title: string; children: React.ReactNode; action?: React.ReactNode; tone?: 'warn' | 'good' }) {
  return (
    <div
      role="status"
      className={`mb-8 flex flex-col sm:flex-row sm:items-center gap-4 rounded-r-xl border-l-4 px-5 py-4 ${
        tone === 'good' ? 'border-light-green bg-light-green/10' : 'border-tomato bg-tomato/10'
      }`}
    >
      <div className="flex-1">
        <p className="font-bold text-cast-iron">{title}</p>
        <p className="mt-0.5 text-steel leading-relaxed">{children}</p>
      </div>
      {action}
    </div>
  );
}

function BillingPageContent() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<BillingProfile | null>(null);
  const [recipeCount, setRecipeCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [portalLoading, setPortalLoading] = useState(false);
  const [checkoutPlan, setCheckoutPlan] = useState<Cycle | null>(null);
  const [cycle, setCycle] = useState<Cycle>('yearly');
  const [currency, setCurrency] = useDetectedCurrency();
  const [showSuccess, setShowSuccess] = useState(false);
  const [upgradePolling, setUpgradePolling] = useState(false);
  const [pollingTimedOut, setPollingTimedOut] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('success') === 'true') {
      setShowSuccess(true);
      setUpgradePolling(true);
      window.history.replaceState({}, '', '/billing');
    }
  }, []);

  useEffect(() => {
    if (!user) return;

    if (!upgradePolling) {
      getUserProfile(user.uid)
        .then(data => {
          const p = data as BillingProfile | null;
          setProfile(p);
          if (p?.pendingBillingCycle === 'monthly') setCycle('monthly');
        })
        .catch(() => toast.error('Billing didn’t load. Try refreshing.'))
        .finally(() => setLoading(false));
      return;
    }

    // After checkout the webhook lands a few seconds later. Poll until the plan
    // flips to Pro (about 15 seconds at most) so the page never contradicts itself.
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout>;
    let cancelled = false;
    const poll = async () => {
      const data = (await getUserProfile(user.uid)) as BillingProfile | null;
      if (cancelled) return;
      attempts += 1;
      if (data?.tier === 'Pro' || attempts >= 8) {
        setProfile(data);
        setLoading(false);
        setUpgradePolling(false);
        if (data?.tier !== 'Pro') { setPollingTimedOut(true); setShowSuccess(false); }
      } else {
        timer = setTimeout(poll, 2000);
      }
    };
    poll();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [user, upgradePolling]);

  // Free plan: show how much of the 15 they've used.
  useEffect(() => {
    if (!user || !profile || profile.tier !== 'Free') return;
    getCountFromServer(query(collection(db, 'recipes'), where('userId', '==', user.uid)))
      .then(snap => setRecipeCount(snap.data().count))
      .catch(() => setRecipeCount(null));
  }, [user, profile]);

  const openPortal = async () => {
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

  const startCheckout = async (planId: Cycle) => {
    if (!user) return;
    setCheckoutPlan(planId);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/stripe/create-checkout-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ planId, currency }),
      });
      const data = await res.json();
      if (data.url) { window.location.href = data.url; return; }
      toast.error('Checkout didn’t start. Try again.');
    } catch {
      toast.error('Something went wrong.');
    }
    setCheckoutPlan(null);
  };

  const tier = profile?.tier;
  const isPro = tier === 'Pro';
  const isBeta = tier === 'Beta Tester';
  const isPastDue = isPro && profile?.subscriptionStatus === 'past_due';
  const isLapsed = tier === 'Free' && !!profile?.subscriptionLapsedAt;
  const showPlans = !!profile && !isPro && !isBeta;
  // Only show the renewal date if it's still ahead. A past date means the webhook missed an update.
  const periodEndDate = toDate(profile?.currentPeriodEnd);
  const periodEnd = periodEndDate && periodEndDate.getTime() > Date.now() ? formatDate(periodEndDate) : null;
  const lapsedOn = formatDate(profile?.subscriptionLapsedAt as DateLike);

  const lede = !profile ? '' :
    isBeta ? 'You’re a beta tester, so Pro is on us.' :
    isPro ? 'You’re on Pro. Thanks for keeping Syft going.' :
    isLapsed ? 'Your recipes are all still here. Pick Pro back up whenever you like.' :
    'You’re on the free plan.';

  return (
    <ProtectedRoute>
      <div className="bg-eggshell min-h-screen">
        <div className="container mx-auto max-w-6xl px-6 pt-10 sm:pt-12 pb-24">
          <motion.header initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="mb-10">
            <h1 className="font-display font-semibold text-cast-iron text-[clamp(2.75rem,6vw,4.5rem)] leading-[0.95] tracking-[-0.04em]">
              Billing.
            </h1>
            {lede && <p className="mt-4 text-lg text-steel max-w-xl">{lede}</p>}
          </motion.header>

          {showSuccess && !upgradePolling && (
            <Notice tone="good" title="You’re on Pro.">Everything’s unlocked. Go add all the recipes.</Notice>
          )}
          {pollingTimedOut && (
            <Notice title="Your payment went through.">
              Pro can take a minute or two to switch on. Refresh in a moment.
            </Notice>
          )}
          {isPastDue && (
            <Notice
              title="Your last payment didn’t go through."
              action={
                <button type="button" onClick={openPortal} disabled={portalLoading} className={`${pillOutline} shrink-0 self-start sm:self-auto`}>
                  {portalLoading ? <><Spinner light={false} /> Opening...</> : 'Update card'}
                </button>
              }
            >
              Stripe will try again. Update your card so you don’t lose Pro.
            </Notice>
          )}

          {loading ? (
            <div className="border-t-2 border-cast-iron py-16 flex items-center gap-3 text-steel" aria-busy="true">
              <Spinner light={false} />
              {upgradePolling ? 'Switching on Pro...' : 'Loading your plan...'}
            </div>
          ) : (
            <>
              <Section title="Your plan">
                <div className="rounded-xl bg-cream border border-cast-iron/10 p-6 sm:p-8">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6">
                    <div>
                      <p className="font-display font-semibold text-cast-iron text-[clamp(2rem,4vw,2.75rem)] leading-none tracking-[-0.03em]">
                        {isBeta ? 'Beta tester' : isPro ? 'Syft Pro' : 'Free'}
                      </p>

                      {isPro && (
                        <p className="mt-3 text-steel">
                          {profile?.billingCycle === 'yearly' ? 'Billed yearly.' : profile?.billingCycle === 'monthly' ? 'Billed monthly.' : null}
                          {periodEnd && (profile?.cancelAtPeriodEnd
                            ? <> Ends <span className="font-bold text-cast-iron">{periodEnd}</span>. You keep Pro until then.</>
                            : <> Renews <span className="font-bold text-cast-iron">{periodEnd}</span>.</>)}
                        </p>
                      )}
                      {isBeta && <p className="mt-3 text-steel">Everything in Pro, free while you help test.</p>}
                      {!isPro && !isBeta && (
                        <p className="mt-3 text-steel">
                          {isLapsed && lapsedOn ? `Pro ended ${lapsedOn}. ` : ''}Up to {FREE_LIMIT} recipes.
                        </p>
                      )}
                    </div>

                    {isPro && profile?.stripeCustomerId && (
                      <button type="button" onClick={openPortal} disabled={portalLoading} className={`${pillOutline} shrink-0 self-start`}>
                        {portalLoading ? <><Spinner light={false} /> Opening...</> : <>Manage billing <FiArrowUpRight className="w-4 h-4" aria-hidden="true" /></>}
                      </button>
                    )}
                  </div>

                  {!isPro && !isBeta && recipeCount !== null && (
                    <div className="mt-6">
                      <div className="flex items-baseline justify-between text-sm">
                        <span className="font-bold text-cast-iron">{Math.min(recipeCount, FREE_LIMIT)} of {FREE_LIMIT} recipes used</span>
                        {recipeCount > FREE_LIMIT && <span className="text-tomato font-bold">{recipeCount - FREE_LIMIT} read only</span>}
                      </div>
                      <div className="mt-2 h-2 rounded-full bg-cast-iron/10 overflow-hidden" aria-hidden="true">
                        <div
                          className={`h-full rounded-full ${recipeCount >= FREE_LIMIT - 2 ? 'bg-tomato' : 'bg-light-green'}`}
                          style={{ width: `${Math.min(100, (recipeCount / FREE_LIMIT) * 100)}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {isPro && profile?.stripeCustomerId && (
                    <p className="mt-6 pt-5 border-t border-cast-iron/10 text-sm text-steel">
                      Update your card, switch between monthly and yearly, get receipts or cancel. It all happens on Stripe.
                    </p>
                  )}
                </div>
              </Section>

              {showPlans && (
                <Section
                  title={isLapsed ? 'Come back to Pro' : 'Go Pro'}
                  note={isLapsed ? 'Your read-only recipes unlock the moment you’re back.' : 'More room, and your friends in the mix.'}
                  delay={0.1}
                >
                  {profile?.pendingTier && (
                    <p className="mb-5 text-steel">
                      You picked <span className="font-bold text-cast-iron">Pro {profile.pendingBillingCycle === 'yearly' ? 'yearly' : 'monthly'}</span> when you signed up. It’s ready when you are.
                    </p>
                  )}

                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 mb-8">
                    {PRO_FEATURES.map(f => (
                      <li key={f} className="flex items-center gap-2.5 text-cast-iron">
                        <FiCheck className="w-4 h-4 text-light-green shrink-0" aria-hidden="true" />
                        {f}
                      </li>
                    ))}
                  </ul>

                  <fieldset>
                    <legend className="sr-only">Billing cycle</legend>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {PLANS.map(plan => {
                        const on = cycle === plan.id;
                        return (
                          <label
                            key={plan.id}
                            className={`relative flex flex-col rounded-xl border-2 p-5 cursor-pointer transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-tomato ${
                              on ? 'border-cast-iron bg-white' : 'border-cast-iron/10 bg-white/60 hover:border-cast-iron/30'
                            }`}
                          >
                            <input type="radio" name="cycle" value={plan.id} checked={on} onChange={() => setCycle(plan.id)} className="sr-only" />
                            <span className="flex items-center justify-between gap-3">
                              <span className="font-bold text-cast-iron">{plan.name}</span>
                              <span aria-hidden="true" className={`w-5 h-5 shrink-0 rounded-full border-2 flex items-center justify-center ${on ? 'border-cast-iron' : 'border-cast-iron/30'}`}>
                                {on && <span className="w-2.5 h-2.5 rounded-full bg-tomato" />}
                              </span>
                            </span>
                            <span className="mt-3 flex items-baseline gap-1.5">
                              <span className="font-display font-semibold text-cast-iron text-4xl tracking-[-0.03em] tabular-nums">{plan.price[currency]}</span>
                              <span className="text-steel">{plan.per}</span>
                            </span>
                            <span className="mt-1 text-sm text-steel">{plan.note}</span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>

                  <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-4">
                    <button type="button" onClick={() => startCheckout(cycle)} disabled={!!checkoutPlan} className={pillInk}>
                      {checkoutPlan ? <><Spinner /> Opening checkout...</> : `Go Pro, ${cycle}`}
                    </button>
                    <div className="flex items-center gap-1 text-sm" role="group" aria-label="Currency">
                      {(['USD', 'CAD'] as Currency[]).map(c => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setCurrency(c)}
                          aria-pressed={currency === c}
                          className={`rounded-full px-3 py-1 font-bold transition-colors ${currency === c ? 'bg-cast-iron text-cream' : 'text-steel hover:text-cast-iron'}`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="mt-4 text-sm text-steel">Payments run through Stripe. Cancel any time from this page.</p>
                </Section>
              )}

              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.6, delay: 0.2 }}
                className="border-t-2 border-cast-iron pt-8 text-steel"
              >
                Something off with a charge?{' '}
                <Link href="/contact" className="font-bold text-cast-iron underline decoration-tomato decoration-2 underline-offset-4">
                  Tell us
                </Link>{' '}
                and we’ll sort it out.
              </motion.p>
            </>
          )}
        </div>
      </div>
    </ProtectedRoute>
  );
}

export default function BillingPage() {
  // Inside the Android app there's no checkout (Google Play billing rules).
  const inApp = useInApp();
  return inApp ? <NotInApp /> : <BillingPageContent />;
}
