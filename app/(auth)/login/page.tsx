'use client';

import SignIn from '@/app/components/SignIn';
import AuthShell from '@/app/components/editorial/AuthShell';
import { AuthHeading, TextLink } from '@/app/components/editorial/forms';
import { useAuth } from '@/app/context/AuthContext';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';

export default function LoginPage() {
    const { user } = useAuth();
    const router = useRouter();
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
        if (user) router.push('/recipes');
    }, [user, router]);

    return (
        <AuthShell note={<>Your recipes are right where you left them.</>}>
            {mounted && (
                <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5 }}
                >
                    <AuthHeading title="Welcome back." lede="Sign in to get to your cookbook." />
                    <SignIn />
                    <p className="mt-8 text-sm text-steel">
                        New to Syft? <TextLink href="/signup">Create an account</TextLink>
                    </p>
                </motion.div>
            )}
        </AuthShell>
    );
}
