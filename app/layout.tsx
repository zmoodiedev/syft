import { Nunito, Fraunces } from "next/font/google";
import "@/app/globals.css";
import Script from "next/script";
import { Metadata, Viewport } from 'next';
import ClientLayout from './components/ClientLayout';
import { FontAwesomeScript } from '@/app/components/FontAwesome';
import GoogleAnalytics from '@/app/components/GoogleAnalytics';

const jakarta = Nunito({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const baloo_2 = Fraunces({
  variable: "--font-baloo_2",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
  style: ["normal", "italic"],
});

const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_ID || '';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL('https://syft.cooking'),
  title: 'Syft - Save and share recipes',
  description: 'Save recipes from almost any site, keep them in your own cookbook, and share them with friends. No ads, no clutter.',
  keywords: ['recipe manager', 'recipe organizer', 'cooking', 'recipes', 'food', 'meal planning'],
  authors: [{ name: 'Syft' }],
  creator: 'Syft',
  publisher: 'Syft',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon.svg', type: 'image/svg+xml' },
    ],
    apple: '/apple-touch-icon.png',
  },
  manifest: '/site.webmanifest',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://syft.cooking',
    siteName: 'Syft',
    title: 'Syft - Save and share recipes',
    description: 'Save recipes from almost any site, keep them in your own cookbook, and share them with friends. No ads, no clutter.',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Syft - Save and share recipes',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Syft - Save and share recipes',
    description: 'Save recipes from almost any site, keep them in your own cookbook, and share them with friends. No ads, no clutter.',
    images: ['/twitter-image.png'],
    creator: '@syft_app',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="theme-color" content="#F7F3E9" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <Script
          src="https://kit.fontawesome.com/843ef57212.js"
          crossOrigin="anonymous"
          strategy="beforeInteractive"
        />
        {/* Service worker — required for PWA installability and Web Share Target */}
        <Script id="sw-register" strategy="afterInteractive">
          {`if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');`}
        </Script>

        {/* Google Analytics loads only after the visitor allows it (see GoogleAnalytics) */}
        {GA_MEASUREMENT_ID && <GoogleAnalytics id={GA_MEASUREMENT_ID} />}
        <FontAwesomeScript />
      </head>
      <body
        className={`${jakarta.variable} ${baloo_2.variable} antialiased min-h-screen flex flex-col bg-background text-foreground overflow-x-hidden`}
      >
        <ClientLayout>
          {children}
        </ClientLayout>
      </body>
    </html>
  );
} 