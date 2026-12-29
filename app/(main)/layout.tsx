import "@/app/globals.css";

import MainChrome from "@/app/components/app/MainChrome";

export default function MainLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <MainChrome>{children}</MainChrome>;
}
