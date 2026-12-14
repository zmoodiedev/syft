'use client'

import { MotionConfig } from 'framer-motion';

/** Honors the OS "reduce motion" setting for every animation on the home page. */
export default function HomeMotion({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
