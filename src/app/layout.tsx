
import type {Metadata} from 'next';
import './globals.css';
import { Toaster } from "@/components/ui/toaster";
import { FirebaseErrorListener } from "@/components/FirebaseErrorListener";

export const metadata: Metadata = {
  title: 'TEAM MANAGER PRO',
  description: 'Gestion complète d’un club de football professionnelle',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'TEAM MANAGER',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
        <meta name="theme-color" content="#090E1A" />
        <link rel="icon" href="/football-logo-32.png" type="image/png" sizes="any" />
        <link rel="apple-touch-icon" href="/football-logo-192.png" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
         <script
            dangerouslySetInnerHTML={{
              __html: `
                (function() {
                  const theme = localStorage.getItem('theme');
                  if (theme === 'dark' || (!theme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
                    document.documentElement.classList.add('dark');
                  }
                  
                  // Versioning for Cache Busting
                  const APP_VERSION = '1.0.5';
                  
                  // Register Service Worker for PWA with update detection
                  if ('serviceWorker' in navigator) {
                    window.addEventListener('load', function() {
                      navigator.serviceWorker.register('/sw.js?v=' + APP_VERSION).then(function(registration) {
                        console.log('SW registered with version:', APP_VERSION);
                        
                        // Check for updates every time the page is focused
                        window.addEventListener('focus', () => {
                          registration.update();
                        });

                        registration.onupdatefound = () => {
                          const installingWorker = registration.installing;
                          if (installingWorker) {
                            installingWorker.onstatechange = () => {
                              if (installingWorker.state === 'installed' && navigator.serviceWorker.controller) {
                                // New version available, force reload
                                window.location.reload();
                              }
                            };
                          }
                        };
                      }, function(err) {
                        console.log('SW registration failed: ', err);
                      });
                    });

                    // Listen for controlling service worker change
                    let refreshing = false;
                    navigator.serviceWorker.addEventListener('controllerchange', () => {
                      if (!refreshing) {
                        window.location.reload();
                        refreshing = true;
                      }
                    });
                  }
                })();
              `,
            }}
          />
      </head>
      <body className="font-body antialiased min-h-screen">
        <FirebaseErrorListener />
        {children}
        <Toaster />
      </body>
    </html>
  );
}
