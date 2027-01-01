'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import {
    User,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signInWithPopup,
    signInWithCredential,
    getRedirectResult,
    GoogleAuthProvider,
    signOut,
    onAuthStateChanged,
    updateProfile,
    sendEmailVerification
} from 'firebase/auth';
import { auth, db } from '../lib/firebase';
import { hasNativeGoogle, nativeGoogleCredential, nativeGoogleSignOut, NATIVE_GOOGLE_ERROR } from '../lib/nativeGoogle';
import { forgetNativePush } from '@/app/lib/nativePush';
import { forgetBrowserPush } from '@/app/lib/browserPush';
import { doc, setDoc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { copyPhotoFromWeb } from '@/lib/cloudinary';
import { useRouter, usePathname, useSelectedLayoutSegments } from 'next/navigation';
import OpeningScreen from '@/app/components/OpeningScreen';
import { UserProfile, DEFAULT_USER_SETTINGS } from '../models/User';
import { needsSignIn, showsBeforeSignIn } from '@/app/lib/privatePages';
import { rememberSignedIn, wasSignedIn } from '@/app/lib/signedInHint';
import { isInApp } from '@/app/hooks/useInApp';

/** Sends our own styled verification email. Falls back to Firebase's plain one if that fails. */
async function sendVerification(user: User) {
    try {
        const token = await user.getIdToken();
        const res = await fetch('/api/auth/send-verification', {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok || res.status === 429) return;
    } catch {}
    await sendEmailVerification(user);
}

interface AuthContextType {
    user: User | null;
    userProfile: UserProfile | null;
    loading: boolean;
    signUp: (email: string, password: string, displayName?: string, tier?: 'Free' | 'Pro', billingCycle?: 'monthly' | 'yearly') => Promise<void>;
    signIn: (email: string, password: string) => Promise<void>;
    /** onSigningIn fires once Google has handed back an account, while Syft finishes signing in. */
    signInWithGoogle: (onSigningIn?: () => void) => Promise<void>;
    logout: () => Promise<void>;
    resendVerificationEmail: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export function useAuth() {
    return useContext(AuthContext);
}

const createUserProfile = async (
    user: User,
    displayName?: string,
    tier: 'Free' | 'Pro' = 'Free',
    billingCycle?: 'monthly' | 'yearly'
) => {
    const userRef = doc(db, 'users', user.uid);
    const userDoc = await getDoc(userRef);

    if (!userDoc.exists()) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const profileData: Record<string, any> = {
            ...DEFAULT_USER_SETTINGS,
            displayName: displayName || user.displayName || null,
            email: user.email,
            photoURL: null, // Google's is added below, once it's been checked
            tier: 'Free', // Always Free until payment confirmed
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        };

        // Store upgrade intent so we can notify when billing goes live
        if (tier === 'Pro' && billingCycle) {
            profileData.pendingTier = 'Pro';
            profileData.pendingBillingCycle = billingCycle;
        }

        await setDoc(userRef, profileData);

        // Their Google photo, checked and copied like any other. Signing up never waits long for it.
        if (user.photoURL) {
            const google = user.photoURL;
            const added = (async () => {
                const photoURL = await copyPhotoFromWeb(google, await user.getIdToken());
                await updateDoc(userRef, { photoURL });
            })().catch(() => {});
            await Promise.race([added, new Promise(done => setTimeout(done, 4000))]);
        }

        // Fire and forget, never block or break signup. The server reads the details itself.
        user.getIdToken().then(token => fetch('/api/users/notify-signup', {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` },
        })).catch(() => {});
    }
};

// Function to fetch user profile from Firestore
const fetchUserProfile = async (userId: string): Promise<UserProfile | null> => {
    try {
        const userRef = doc(db, 'users', userId);
        const userDoc = await getDoc(userRef);
        
        if (!userDoc.exists()) {
            return null;
        }
        
        return {
            id: userDoc.id,
            ...userDoc.data(),
            createdAt: userDoc.data().createdAt?.toDate() || new Date(),
            updatedAt: userDoc.data().updatedAt?.toDate() || new Date()
        } as UserProfile;
    } catch (error) {
        console.error('Error fetching user profile:', error);
        return null;
    }
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
    const [loading, setLoading] = useState(true);
    const router = useRouter();
    const pathname = usePathname();
    const openPage = showsBeforeSignIn(useSelectedLayoutSegments());
    // Our code is running, and nobody was signed in here before: an open page needn't wait. In the
    // app it does, because the frame around the page depends on who's signed in.
    const [strangerReady, setStrangerReady] = useState(false);
    useEffect(() => { setStrangerReady(!isInApp() && !wasSignedIn()); }, []);

    useEffect(() => {
        getRedirectResult(auth)
            .then(async (result) => {
                if (!result) return;
                await createUserProfile(result.user);
                const profile = await fetchUserProfile(result.user.uid);
                if (profile) setUserProfile(profile);
                router.push('/recipes');
            })
            .catch((error) => {
                if ((error as { code?: string }).code !== 'auth/cancelled-popup-request') {
                    console.error('Redirect sign-in error:', error);
                }
            });
    }, [router]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        let mounted = true;

        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            if (!mounted) return;
            rememberSignedIn(!!user);

            if (user) {
                // Just confirmed their email: get a token that says so, or friends and sharing
                // would stay refused until the old one runs out.
                if (user.emailVerified) {
                    try {
                        if (!(await user.getIdTokenResult()).claims.email_verified) await user.getIdToken(true);
                    } catch { /* offline: it refreshes by itself within the hour */ }
                }
                await createUserProfile(user);
                setUser(user);
                
                // Fetch user profile from Firestore
                const profile = await fetchUserProfile(user.uid);
                if (profile) {
                    setUserProfile(profile);
                }
                
                // Only redirect if we're on the login page and not already authenticated
                if (pathname === '/login') {
                    router.push('/recipes');
                }
            } else {
                setUser(null);
                setUserProfile(null);
                if (needsSignIn(pathname)) {
                    router.push('/login');
                }
            }
            setLoading(false);
        });

        return () => {
            mounted = false;
            unsubscribe();
        };
    }, [router, pathname]);

    // Pro is bought on the website, so someone on Free may come back to the app having upgraded.
    const uid = user?.uid;
    const isFree = userProfile?.tier === 'Free';
    useEffect(() => {
        if (!uid || !isFree) return;
        const refresh = async () => {
            if (document.visibilityState !== 'visible') return;
            const profile = await fetchUserProfile(uid);
            // Only when it changed, and only if they're still signed in as the same person.
            if (profile && profile.tier !== 'Free' && auth.currentUser?.uid === uid) setUserProfile(profile);
        };
        document.addEventListener('visibilitychange', refresh);
        return () => document.removeEventListener('visibilitychange', refresh);
    }, [uid, isFree]);

    // Backing out of Google always surfaces as this code, which the sign-in screens ignore.
    const cancelled = () => Object.assign(new Error('Cancelled.'), { code: 'auth/cancelled-popup-request' });

    const signInWithGoogle = async (onSigningIn?: () => void) => {
        const provider = new GoogleAuthProvider();

        try {
            let result;
            if (hasNativeGoogle()) {
                // Inside the Android app: Google blocks its page in WebViews, so use Android's account picker.
                const credential = await nativeGoogleCredential();
                if (!credential) throw cancelled();
                onSigningIn?.();
                result = await signInWithCredential(auth, credential);
            } else {
                result = await signInWithPopup(auth, provider);
                onSigningIn?.();
            }
            await createUserProfile(result.user);
            const profile = await fetchUserProfile(result.user.uid);
            if (profile) setUserProfile(profile);
        } catch (error) {
            const code = (error as { code?: string }).code;
            if (code === 'auth/cancelled-popup-request' || code === 'auth/popup-closed-by-user') throw cancelled();
            if (code === NATIVE_GOOGLE_ERROR) throw error;
            if (code === 'auth/account-exists-with-different-credential') {
                throw new Error('An account with this email already exists. Please sign in with your email and password instead.');
            }
            console.error('Authentication error:', error);
            throw error;
        }
    };

    const value = {
        user,
        userProfile,
        loading,
        signUp: async (email: string, password: string, displayName?: string, tier?: 'Free' | 'Pro', billingCycle?: 'monthly' | 'yearly') => {
            const result = await createUserWithEmailAndPassword(auth, email, password);
            if (displayName) {
                await updateProfile(result.user, { displayName });
            }
            await sendVerification(result.user);
            await createUserProfile(result.user, displayName, tier, billingCycle);
            const profile = await fetchUserProfile(result.user.uid);
            if (profile) {
                setUserProfile(profile);
            }
        },
        signIn: async (email: string, password: string) => {
            const result = await signInWithEmailAndPassword(auth, email, password);
            if (!result.user.emailVerified) {
                try { await sendVerification(result.user); } catch {}
                await signOut(auth);
                throw new Error('email-not-verified');
            }
            await createUserProfile(result.user);
            const profile = await fetchUserProfile(result.user.uid);
            if (profile) {
                setUserProfile(profile);
            }
        },
        signInWithGoogle,
        logout: async () => {
            if (auth.currentUser) await Promise.all([forgetNativePush(auth.currentUser), forgetBrowserPush()]);
            await signOut(auth);
            await nativeGoogleSignOut();
            setUserProfile(null);
        },
        resendVerificationEmail: async () => {
            if (auth.currentUser) {
                await sendVerification(auth.currentUser);
            }
        },
    };

    return (
        <AuthContext.Provider value={value}>
            {/* First in the HTML, so it's up before a slow connection has fetched the page's words. */}
            <OpeningScreen loading={loading && !(openPage && strangerReady)} />
            {(!loading || openPage) && children}
        </AuthContext.Provider>
    );
}