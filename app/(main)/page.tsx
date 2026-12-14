import { Metadata } from 'next';
import HomeMotion from '@/app/components/home/HomeMotion';
import HomeRedirect from '@/app/components/HomeRedirect';
import HomeHero from '@/app/components/home/HomeHero';
import Declutter from '@/app/components/home/Declutter';
import Contents from '@/app/components/home/Contents';
import ShareChapter from '@/app/components/home/ShareChapter';
import HomeFAQ from '@/app/components/home/HomeFAQ';
import Closing from '@/app/components/home/Closing';

export const metadata: Metadata = {
  title: "Syft - Recipe Manager",
  description: "Save, organize, and enjoy your favorite recipes, all in one place.",
};

export default function Home() {
  return (
    <HomeMotion>
      <div className="home-wrap">
        <HomeRedirect />
        <HomeHero />
        <Declutter />
        <Contents />
        <ShareChapter />
        <HomeFAQ />
        <Closing />
      </div>
    </HomeMotion>
  );
}
