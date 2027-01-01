import { Metadata } from 'next';
import HomeHero from '@/app/components/home/HomeHero';
import Declutter from '@/app/components/home/Declutter';
import Contents from '@/app/components/home/Contents';
import ShareChapter from '@/app/components/home/ShareChapter';
import HomeFAQ from '@/app/components/home/HomeFAQ';
import Closing from '@/app/components/home/Closing';
import { STRUCTURED_DATA } from '@/app/lib/site';

export const metadata: Metadata = {
  title: "Syft - Save and share recipes",
  description: "Save recipes from almost any site, keep them in your own cookbook, and share them with friends. No ads, no clutter.",
};

export default function Home() {
  return (
    <div className="home-wrap">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }} />
      <HomeHero />
      <Declutter />
      <ShareChapter />
      <Contents />
      <HomeFAQ />
      <Closing />
    </div>
  );
}
