"use client";

import Image from "next/image";
import Link from "next/link";
import Logo from "./Logo";
import { useAuth } from "@/app/context/AuthContext";
import { useInApp } from '@/app/hooks/useInApp';

// Torn paper edge: the dark footer rises over the end of the page above, whatever its color.
const DECKLE =
  "M0,16 L0,5.9 L8,9.8 L15,8.4 L25,2.7 L37,2.4 L48,2.8 L55,7.1 L71,3.5 L80,9.5 L97,8.9 L108,13.7 L115,12.3 L124,3.7 L132,5.7 L147,4.2 L160,9.7 L171,8.6 L178,2.7 L186,10.2 L197,5.8 L210,7.4 L220,11.5 L234,4.9 L247,8.3 L264,10.8 L273,13.8 L281,7.0 L296,3.8 L307,2.5 L321,11.2 L334,12.5 L344,10.3 L357,9.0 L369,12.1 L386,7.7 L400,2.7 L414,9.8 L432,11.9 L442,6.6 L456,2.3 L467,4.0 L475,2.7 L490,3.6 L499,6.7 L515,3.0 L527,8.6 L543,11.8 L560,5.3 L571,6.3 L587,13.5 L595,4.1 L604,4.8 L616,9.1 L625,2.0 L636,6.4 L649,13.4 L663,8.2 L676,10.1 L683,12.8 L698,12.5 L714,6.7 L725,3.2 L738,2.7 L745,4.5 L753,6.1 L760,2.0 L768,3.2 L778,2.3 L794,9.4 L802,5.0 L812,6.4 L820,12.2 L838,7.6 L850,3.0 L857,6.1 L866,11.9 L874,2.3 L891,8.3 L899,8.5 L905,8.3 L923,12.4 L938,5.1 L948,4.0 L963,8.4 L979,6.0 L987,11.7 L1005,12.2 L1021,11.8 L1036,4.7 L1048,6.3 L1054,2.3 L1064,5.1 L1078,13.5 L1089,13.2 L1107,13.5 L1117,4.6 L1126,4.4 L1135,9.5 L1151,12.1 L1163,9.8 L1179,3.0 L1193,12.9 L1208,11.0 L1220,4.1 L1235,6.0 L1251,13.7 L1262,6.8 L1279,10.7 L1287,3.5 L1295,12.9 L1311,3.8 L1326,13.8 L1340,6.2 L1353,3.6 L1359,13.7 L1373,8.3 L1390,7.2 L1407,11.9 L1415,5.0 L1425,4.9 L1438,5.1 L1440,8 L1440,16 Z";

const columns = [
  {
    label: "Syft",
    links: [
      { href: "/pricing", text: "Pricing" },
      { href: "/about", text: "Who we are" },
      { href: "/roadmap", text: "Roadmap" },
      { href: "/contact", text: "Contact" },
    ],
  },
  {
    label: "The fine print",
    links: [
      { href: "/terms-of-service", text: "Terms of Service" },
      { href: "/privacy-policy", text: "Privacy Policy" },
      { href: "/cookie-preferences", text: "Cookie Preferences" },
    ],
  },
];

export default function Footer() {
  const { user } = useAuth();
  const inApp = useInApp();

  return (
    <footer className="relative bg-spruce text-white pb-[var(--banner-space,0px)]">
      <svg
        viewBox="0 0 1440 16"
        preserveAspectRatio="none"
        className="absolute bottom-full left-0 w-full h-3 -mb-px text-spruce pointer-events-none"
        aria-hidden="true"
      >
        <path d={DECKLE} fill="currentColor" />
      </svg>

      <div className="container mx-auto max-w-7xl px-6 pt-16 lg:pt-20">
        <div className="grid grid-cols-2 lg:grid-cols-12 gap-x-8 gap-y-12 lg:gap-10 items-end">

          {/* Sign-off. The sign-up pitch only shows to people without an account. */}
          <div className="col-span-2 lg:col-span-5 self-start lg:pb-12">
            <p className="font-display font-semibold text-white text-[clamp(1.75rem,3vw,2.5rem)] leading-[1.05] tracking-[-0.03em] text-balance max-w-md">
              Now go cook something good.
            </p>
            {!user && (
              <>
                <p className="mt-4 text-white/65 leading-relaxed max-w-sm">
                  Save recipes, cook from them, and pass them on to friends. No ads, no life stories.
                </p>
                <Link
                  href="/signup"
                  className="group mt-7 inline-flex items-center gap-3 rounded-full bg-white text-spruce pl-6 pr-1.5 py-1.5 text-sm font-bold transition-transform duration-300 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lemon"
                >
                  Start your cookbook
                  <span className="w-8 h-8 rounded-full bg-lemon text-spruce flex items-center justify-center transition-transform duration-300 group-hover:-rotate-45">
                    <svg viewBox="0 0 20 20" fill="none" className="w-4 h-4" aria-hidden="true">
                      <path d="M4 10h11m0 0-4.5-4.5M15 10l-4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                </Link>
              </>
            )}
          </div>

          {columns.map((col) => (
            <nav key={col.label} aria-label={col.label} className="lg:col-span-2 self-start pb-0 lg:pb-10">
              <p className="mb-4 text-sm font-bold text-white/65">{col.label}</p>
              <ul className="space-y-3">
                {col.links.filter((l) => !(inApp && l.href === '/pricing')).map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      className="text-white/70 hover:text-white underline decoration-transparent decoration-2 underline-offset-[6px] hover:decoration-garden transition-colors"
                    >
                      {l.text}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          {/* Ollie and Arthur, sitting on the bottom rule */}
          <div className="col-span-2 lg:col-span-3 flex justify-end lg:justify-center -mb-px" aria-hidden="true">
            <Image
              src="/images/branding/ollie_arthur.png"
              alt=""
              width={1006}
              height={728}
              className="w-44 sm:w-52 lg:w-60 h-auto translate-y-[6%]"
            />
          </div>
        </div>
      </div>

      <div className="relative border-t border-white/15">
        <div className="container mx-auto max-w-7xl px-6 py-5 flex items-center justify-between gap-4 text-sm text-white/65">
          <Link href="/" aria-label="Syft home" className="text-white hover:opacity-80 transition-opacity">
            <Logo className="h-9 w-auto" variant="reversed" />
          </Link>
          <span>© {new Date().getFullYear()} Syft</span>
        </div>
      </div>
    </footer>
  );
}
