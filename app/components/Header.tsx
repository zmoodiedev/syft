'use client';

import Link from "next/link";
import { usePathname } from "next/navigation";
import Logo from "./Logo";
import { useState, useEffect } from "react";
import Navbar from "./Navbar";

export default function Header() {
    const pathname = usePathname();
    const isHomePage = pathname === '/';
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
        return () => setMounted(false);
    }, []);

    // Home floats over the hero; every other page gets a paper bar with a hairline rule.
    const shell = `w-full h-[var(--header-height)] px-4 py-4 z-[100] ${
        isHomePage ? 'absolute' : 'relative bg-mint border-b border-spruce/10'
    }`;

    if (!mounted) {
        return (
            <header className={shell}>
                <div className="container mx-auto max-w-7xl px-2 flex flex-row items-center h-full gap-8">
                    <div className="h-[52px] sm:h-[60px] aspect-[1301/957]" />
                    <div className="h-[40px] w-[100px]" />
                </div>
            </header>
        );
    }

    return (
        <header className={shell}>
            <div className="container mx-auto max-w-7xl px-2 flex flex-row items-center h-full gap-8">
                <Link href="/" aria-label="Syft home" className="shrink-0 transition-opacity hover:opacity-80">
                    <Logo className="h-[52px] sm:h-[60px] w-auto text-garden" />
                </Link>

                <Navbar />
            </div>
        </header>
    );
}
