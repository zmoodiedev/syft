'use client';

import NavProgress from './NavProgress';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from '../context/AuthContext';
import { FriendsProvider } from '../context/FriendsContext';
import { useEffect } from 'react';
import { useFriends } from '../context/FriendsContext';
import CookieConsent from './CookieConsent';
import PushNotificationPrompt from './PushNotificationPrompt';

function TitleNotifications() {
  const { sharedRecipes } = useFriends();
  
  useEffect(() => {
    if (sharedRecipes.length > 0) {
      document.title = `(${sharedRecipes.length}) Syft - Save and share recipes`;
    } else {
      document.title = 'Syft - Save and share recipes';
    }
    
    return () => {
      document.title = 'Syft - Save and share recipes';
    };
  }, [sharedRecipes]);
  
  return null;
}

function ClientLayoutContent({ children }: { children: React.ReactNode }) {
  return (
    <>
      <TitleNotifications />
      <CookieConsent />
      <PushNotificationPrompt />
      <NavProgress />
      <Toaster
        position="top-center"
        toastOptions={{
          style: {
            background: '#FFFFFF',
            color: 'var(--color-spruce)',
            boxShadow: '0 8px 24px rgba(var(--shadow-rgb), 0.12)',
            padding: '12px 16px',
            borderRadius: '14px',
            fontSize: '14px',
            fontWeight: '500',
          },
          success: {
            style: {
              background: 'var(--color-garden)',
              color: 'white',
            },
            iconTheme: {
              primary: 'white',
              secondary: 'var(--color-garden)',
            },
          },
          error: {
            style: {
              background: 'var(--color-paprika-deep)',
              color: 'white',
            },
            iconTheme: {
              primary: 'white',
              secondary: 'var(--color-paprika-deep)',
            },
          },
          duration: 4000,
        }}
      />
      {children}
    </>
  );
}

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <FriendsProvider>
        <ClientLayoutContent>
          {children}
        </ClientLayoutContent>
      </FriendsProvider>
    </AuthProvider>
  );
} 