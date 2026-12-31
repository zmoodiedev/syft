'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { FiArrowLeft, FiLock, FiRefreshCw } from 'react-icons/fi';
import { useAuth } from '@/app/context/AuthContext';
import { auth } from '@/app/lib/firebase';
import { toast } from 'react-hot-toast';

import { useDetectedCurrency, Currency } from '@/app/hooks/useDetectedCurrency';
import { useIsIOS } from '@/app/hooks/useIsIOS';
import AuthShell from '@/app/components/editorial/AuthShell';
import {
    AuthHeading, Field, PasswordField, InkSubmit, OrDivider, GoogleButton, Notice, Spinner, SigningIn, TextLink,
} from '@/app/components/editorial/forms';
import { useInApp } from '@/app/hooks/useInApp';

type PlanId = 'free' | 'monthly' | 'yearly';
type Step = 1 | 2 | 3 | 4;

const PLANS: {
    id: PlanId;
    name: string;
    priceUSD: number;
    priceCAD: number;
    unit?: string;
    description: string;
    note?: string;
}[] = [
    {
        id: 'free',
        name: 'Free',
        priceUSD: 0,
        priceCAD: 0,
        description: 'Up to 15 recipes. Save from links, photos or by hand. No card needed.',
    },
    {
        id: 'yearly',
        name: 'Pro, yearly',
        priceUSD: 24.99,
        priceCAD: 34.49,
        unit: 'year',
        description: 'Unlimited recipes, friends and sharing. About 40% less than paying monthly.',
        note: 'Best value',
    },
    {
        id: 'monthly',
        name: 'Pro, monthly',
        priceUSD: 3.49,
        priceCAD: 4.82,
        unit: 'month',
        description: 'Everything in Pro. Cancel anytime.',
    },
];

const slideVariants = {
    enter: { opacity: 0, x: 20 },
    center: { opacity: 1, x: 0 },
    exit:   { opacity: 0, x: -20 },
};

const SHELL_NOTE = <>Your first 15 recipes are on us.</>;

export default function SignUpPage() {
    const { user, signUp, signInWithGoogle, resendVerificationEmail } = useAuth();
    const router = useRouter();
    const isIOS = useIsIOS();
    const inApp = useInApp();

    const [step, setStep]                       = useState<Step>(1);
    const [selectedPlan, setSelectedPlan]       = useState<PlanId>('free');
    const [currency, setCurrency]               = useDetectedCurrency();

    const [displayName, setDisplayName]         = useState('');
    const [email, setEmail]                     = useState('');
    const [password, setPassword]               = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [error, setError]                     = useState('');
    const [wentBack, setWentBack]               = useState(false);
    const [signingIn, setSigningIn]             = useState(false);
    const [submitting, setSubmitting]           = useState(false);
    const [checkoutLoading, setCheckoutLoading] = useState(false);
    const [verifying, setVerifying]             = useState(false);
    const [verifyError, setVerifyError]         = useState('');
    const [resending, setResending]             = useState(false);
    const [resendSent, setResendSent]           = useState(false);

    // The pricing page says which plan was picked: /signup?plan=yearly.
    useEffect(() => {
        const picked = new URLSearchParams(window.location.search).get('plan');
        const plan = PLANS.find(p => p.id === picked);
        if (plan) setSelectedPlan(plan.id);
    }, []);

    // The Android app can't sell Pro (Play billing rules), so it starts on the free plan.
    useEffect(() => {
        if (inApp && step === 1) {
            setSelectedPlan('free');
            setStep(2);
        }
    }, [inApp, step]);

    useEffect(() => {
        if (step === 4 && user?.emailVerified) {
            router.push(`/profile/${user.uid}`);
        }
    }, [user, router, step]);

    const formatPrice = (planId: PlanId) => {
        const p = PLANS.find(pl => pl.id === planId)!;
        const price = currency === 'USD' ? p.priceUSD : p.priceCAD;
        const symbol = currency === 'USD' ? '$' : 'C$';
        if (price === 0) return 'Free';
        return `${symbol}${price.toFixed(2)}`;
    };

    const planLabel = () => {
        if (selectedPlan === 'free') return 'Free';
        return `Pro, ${selectedPlan === 'monthly' ? 'monthly' : 'yearly'} · ${formatPrice(selectedPlan)} / ${selectedPlan === 'monthly' ? 'month' : 'year'}`;
    };

    const handleCreateAccount = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        if (!displayName.trim()) { setError('Please enter your name.'); return; }
        if (password.length < 6) { setError('Password must be at least 6 characters.'); return; }
        if (password !== confirmPassword) { setError('Passwords do not match.'); return; }

        setSubmitting(true);
        try {
            await signUp(
                email,
                password,
                displayName.trim(),
                selectedPlan === 'free' ? 'Free' : 'Pro',
                selectedPlan !== 'free' ? selectedPlan : undefined
            );
            if (selectedPlan === 'free') {
                setStep(4);
            } else {
                setStep(3);
            }
        } catch (err) {
            if (err instanceof Error) {
                const msg = err.message;
                if (msg.includes('email-already-in-use')) setError('An account with this email already exists.');
                else if (msg.includes('weak-password'))   setError('Password must be at least 6 characters.');
                else if (msg.includes('invalid-email'))   setError('Invalid email address.');
                else setError('Failed to create account. Please try again.');
            } else {
                setError('Failed to create account. Please try again.');
            }
        } finally {
            setSubmitting(false);
        }
    };

    const handleGoogleSignUp = async () => {
        try {
            await signInWithGoogle(() => setSigningIn(true));
            if (selectedPlan !== 'free') {
                setSigningIn(false);
                setStep(3);
            } else {
                router.push('/recipes');
            }
        } catch (err) {
            setSigningIn(false);
            const code = (err as { code?: string }).code;
            if (code === 'auth/cancelled-popup-request') return;
            if (code === 'app/native-google') { setError((err as Error).message); return; }
            if (code === 'auth/popup-blocked') {
                setError('Pop-up blocked. Allow pop-ups for this site in your browser settings, then try again.');
                return;
            }
            setError('Failed to sign up with Google. Please try again.');
        }
    };

    const handleStartSubscription = async () => {
        if (!auth.currentUser) return;
        setCheckoutLoading(true);
        try {
            const token = await auth.currentUser.getIdToken();
            const res = await fetch('/api/stripe/create-checkout-session', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ planId: selectedPlan, currency }),
            });
            const data = await res.json();
            if (data.url) {
                window.location.href = data.url;
            } else {
                toast.error('Could not start checkout. Please try again.');
            }
        } catch {
            toast.error('Something went wrong. Please try again.');
        } finally {
            setCheckoutLoading(false);
        }
    };

    // ── Toggle this to re-open signups ──────────────────────────────────────
    const SIGNUPS_OPEN = true;
    // ────────────────────────────────────────────────────────────────────────

    if (!SIGNUPS_OPEN) {
        return (
            <AuthShell note={SHELL_NOTE}>
                <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
                    <AuthHeading
                        title="Sign ups open soon."
                        lede="We're putting the finishing touches on Syft. Check back soon."
                    />
                    <p className="text-sm text-moss">
                        Already have an account? <TextLink href="/login">Sign in</TextLink>
                    </p>
                </motion.div>
            </AuthShell>
        );
    }

    return (
        <AuthShell note={SHELL_NOTE} wide={step === 1}>
            {signingIn && <SigningIn />}
            <AnimatePresence mode="wait">

                {step === 1 && (
                    <motion.div
                        key="step1"
                        variants={slideVariants}
                        initial="enter" animate="center" exit="exit"
                        transition={{ duration: 0.2 }}
                    >
                        <AuthHeading takeFocus={wentBack} title="Pick a plan." lede="Start free. Upgrade whenever you like." />

                        <div className="flex items-center gap-1 text-sm mb-4" role="group" aria-label="Currency">
                            <span className="text-moss mr-2">Prices in</span>
                            {(['USD', 'CAD'] as Currency[]).map(c => (
                                <button
                                    key={c}
                                    onClick={() => setCurrency(c)}
                                    aria-pressed={currency === c}
                                    className={`px-2 py-1 font-bold underline-offset-[6px] decoration-2 transition-colors ${
                                        currency === c ? 'text-spruce underline decoration-garden' : 'text-moss hover:text-spruce'
                                    }`}
                                >
                                    {c}
                                </button>
                            ))}
                        </div>

                        <fieldset className="border-t-2 border-spruce mb-8">
                            <legend className="sr-only">Plan</legend>
                            {PLANS.map(plan => {
                                const selected = selectedPlan === plan.id;
                                return (
                                    <label
                                        key={plan.id}
                                        className={`relative flex gap-4 py-5 pl-3 pr-2 border-b border-spruce/15 cursor-pointer transition-colors ${
                                            selected ? 'bg-white' : 'hover:bg-white/60'
                                        }`}
                                    >
                                        <input
                                            type="radio"
                                            name="plan"
                                            value={plan.id}
                                            checked={selected}
                                            onChange={() => setSelectedPlan(plan.id)}
                                            className="peer sr-only"
                                        />
                                        <span
                                            className={`mt-1.5 w-5 h-5 shrink-0 rounded-full border-2 flex items-center justify-center transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-garden ${
                                                selected ? 'border-spruce' : 'border-field'
                                            }`}
                                            aria-hidden="true"
                                        >
                                            {selected && <span className="w-2.5 h-2.5 rounded-full bg-garden" />}
                                        </span>
                                        <span className="flex-1 min-w-0">
                                            <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1.5">
                                                <span className="font-display text-xl sm:text-2xl font-semibold text-spruce leading-none shrink-0">{plan.name}</span>
                                                <span className="flex-1 min-w-4 border-b-2 border-dotted border-spruce/25 -translate-y-1" aria-hidden="true" />
                                                <span className="shrink-0 ml-auto text-right">
                                                    <span className="font-display text-xl sm:text-2xl font-semibold text-spruce leading-none tabular-nums">
                                                        {plan.priceUSD === 0 ? '$0' : formatPrice(plan.id)}
                                                    </span>
                                                    {plan.unit && <span className="block sm:inline text-xs text-moss sm:ml-1 mt-1 sm:mt-0">/ {plan.unit}</span>}
                                                </span>
                                            </span>
                                            <span className="block mt-2 text-sm text-moss leading-relaxed">
                                                {plan.note && <span className="font-bold text-garden">{plan.note}. </span>}
                                                {plan.description}
                                            </span>
                                        </span>
                                    </label>
                                );
                            })}
                        </fieldset>

                        <InkSubmit onClick={() => setStep(2)}>
                            Continue with {selectedPlan === 'free' ? 'Free' : `Pro, ${selectedPlan}`}
                        </InkSubmit>
                        <p className="mt-6 text-sm text-moss">
                            Already have an account? <TextLink href="/login">Sign in</TextLink>
                        </p>
                    </motion.div>
                )}

                {step === 2 && (
                    <motion.div
                        key="step2"
                        variants={slideVariants}
                        initial="enter" animate="center" exit="exit"
                        transition={{ duration: 0.2 }}
                    >
                        {!inApp && <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-8 text-sm">
                            <button
                                onClick={() => { setWentBack(true); setStep(1); setError(''); }}
                                className="inline-flex items-center gap-1.5 font-bold text-moss hover:text-spruce transition-colors"
                            >
                                <FiArrowLeft className="w-4 h-4" />
                                Change plan
                            </button>
                            <span className="text-moss">{planLabel()}</span>
                        </div>}

                        <AuthHeading
                            takeFocus
                            title="Create your account."
                            lede={selectedPlan === 'free' ? 'No card needed.' : 'Payment comes next, on Stripe.'}
                        />

                        {error && <Notice>{error}</Notice>}

                        <form onSubmit={handleCreateAccount} className="space-y-5">
                            <Field
                                label="Your name"
                                id="displayName"
                                type="text"
                                autoComplete="name"
                                value={displayName}
                                onChange={e => setDisplayName(e.target.value)}
                                placeholder="What should we call you?"
                                required
                            />
                            <Field
                                label="Email"
                                id="email"
                                type="email"
                                autoComplete="email"
                                value={email}
                                onChange={e => setEmail(e.target.value)}
                                required
                            />
                            <PasswordField
                                label="Password"
                                id="password"
                                autoComplete="new-password"
                                value={password}
                                onChange={e => setPassword(e.target.value)}
                                placeholder="At least 6 characters"
                                required
                            />
                            <PasswordField
                                label="Confirm password"
                                id="confirmPassword"
                                autoComplete="new-password"
                                value={confirmPassword}
                                onChange={e => setConfirmPassword(e.target.value)}
                                required
                            />
                            <InkSubmit type="submit" disabled={submitting} className="!mt-7">
                                {submitting
                                    ? <><Spinner />Creating account...</>
                                    : selectedPlan === 'free' ? 'Create account' : 'Continue to payment'}
                            </InkSubmit>
                        </form>

                        {!isIOS && (
                            <>
                                <OrDivider />
                                <GoogleButton onClick={handleGoogleSignUp}>Sign up with Google</GoogleButton>
                            </>
                        )}

                        <p className="mt-8 text-sm text-moss">
                            Already have an account? <TextLink href="/login">Sign in</TextLink>
                        </p>
                    </motion.div>
                )}

                {step === 3 && (
                    <motion.div
                        key="step3"
                        variants={slideVariants}
                        initial="enter" animate="center" exit="exit"
                        transition={{ duration: 0.2 }}
                    >
                        <AuthHeading
                            takeFocus
                            title="Set up billing."
                            lede="Your account is ready. Confirm your plan and we'll send you to Stripe to pay."
                        />

                        <div className="border-y-2 border-spruce py-5 mb-8">
                            <div className="flex items-baseline gap-3">
                                <span className="font-display text-xl font-semibold text-spruce shrink-0">Syft Pro</span>
                                <span className="flex-1 border-b-2 border-dotted border-spruce/25 -translate-y-1" aria-hidden="true" />
                                <span className="font-display text-xl font-semibold text-spruce tabular-nums shrink-0">
                                    {formatPrice(selectedPlan)}
                                    <span className="font-body text-sm font-normal text-moss ml-1">/ {selectedPlan === 'monthly' ? 'month' : 'year'}</span>
                                </span>
                            </div>
                            <p className="mt-2 text-sm text-moss">
                                {selectedPlan === 'monthly' ? 'Billed monthly' : 'Billed yearly, about 40% less than monthly'}, in {currency}.
                            </p>
                        </div>

                        <InkSubmit onClick={handleStartSubscription} disabled={checkoutLoading}>
                            {checkoutLoading
                                ? <><Spinner />Opening Stripe...</>
                                : <><FiLock className="w-4 h-4" />Continue to secure checkout</>}
                        </InkSubmit>
                        <p className="mt-4 text-sm text-moss">
                            Card details are entered on Stripe, not on Syft. Cancel anytime.
                        </p>
                    </motion.div>
                )}

                {step === 4 && (
                    <motion.div
                        key="step4"
                        variants={slideVariants}
                        initial="enter" animate="center" exit="exit"
                        transition={{ duration: 0.2 }}
                    >
                        <AuthHeading
                            takeFocus
                            title="Check your inbox."
                            lede={<>We sent a verification link to <span className="font-bold text-spruce">{email}</span>. Click it, then come back here.</>}
                        />

                        {verifyError && <Notice>{verifyError}</Notice>}

                        <InkSubmit
                            onClick={async () => {
                                setVerifying(true);
                                setVerifyError('');
                                try {
                                    await auth.currentUser?.reload();
                                    if (auth.currentUser?.emailVerified) {
                                        router.push(`/profile/${auth.currentUser.uid}`);
                                    } else {
                                        setVerifyError("Your email hasn't been verified yet. Check your inbox and click the link.");
                                    }
                                } catch {
                                    setVerifyError('Something went wrong. Please try again.');
                                } finally {
                                    setVerifying(false);
                                }
                            }}
                            disabled={verifying}
                        >
                            {verifying ? <><Spinner />Checking...</> : "I've verified my email"}
                        </InkSubmit>

                        <div className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-moss">
                            <span>Can&apos;t find it? Check your spam folder, or</span>
                            <button
                                onClick={async () => {
                                    setResending(true);
                                    setResendSent(false);
                                    try {
                                        await resendVerificationEmail();
                                        setResendSent(true);
                                    } catch {
                                        toast.error('Could not resend email. Please wait a moment and try again.');
                                    } finally {
                                        setResending(false);
                                    }
                                }}
                                disabled={resending}
                                className="inline-flex items-center gap-1.5 font-bold text-spruce underline decoration-garden decoration-2 underline-offset-4 disabled:opacity-60"
                            >
                                <FiRefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} aria-hidden="true" />
                                {resendSent ? 'sent again' : 'resend it'}
                            </button>
                        </div>
                    </motion.div>
                )}

            </AnimatePresence>
        </AuthShell>
    );
}
