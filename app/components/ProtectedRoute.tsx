'use client';

import { useAuth } from '../context/AuthContext';
import { HoldOpeningScreen } from '@/app/components/OpeningScreen';
import { useRouter, usePathname } from 'next/navigation';
import { useEffect } from 'react';

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
    const { user, loading } = useAuth();
    const router = useRouter();
    const pathname = usePathname();

    useEffect(() => {
        if (typeof window === 'undefined' || loading) return;

        if (!user &&
            !pathname.includes('/login') &&
            !pathname.includes('/signup') &&
            pathname !== '/' &&
            !pathname.includes('/recipes/') &&
            !pathname.includes('/profile/')) {
            router.push('/login');
        }
    }, [user, loading, router, pathname]);

    if (user ||
        pathname.includes('/login') ||
        pathname.includes('/signup') ||
        pathname === '/' ||
        pathname.includes('/recipes/') ||
        pathname.includes('/profile/')) {
        return <>{children}</>;
    }

    // On the way to sign-in.
    return <HoldOpeningScreen />;
}
