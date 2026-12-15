/**
 * SERVICE WORKER - TEAM MANAGER PRO
 * Gère la mise à jour forcée et le fonctionnement hors-ligne
 */

const CACHE_NAME = 'team-manager-v2';
const PRECACHE_ASSETS = [
  '/',
  '/dashboard',
  '/manifest.json'
];

// Installation : Mise en cache immédiate des fichiers de base
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_ASSETS);
    })
  );
});

// Activation : Nettoyage des anciens caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  return self.clients.claim();
});

// Stratégie de Fetch : Network First (Priorité Réseau)
// On cherche toujours la version la plus récente en ligne.
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Ignorer les requêtes vers Firebase Auth ou Firestore pour éviter les conflits
  if (
    url.origin !== self.location.origin || 
    event.request.method !== 'GET' ||
    url.pathname.includes('_next') ||
    url.pathname.includes('api')
  ) {
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        // Si on a du réseau, on met à jour le cache et on renvoie la réponse
        if (response && response.status === 200) {
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
        }
        return response;
      })
      .catch(() => {
        // Si pas de réseau (Hors-ligne), on cherche dans le cache
        return caches.match(event.request);
      })
  );
});

// Écouter les messages de mise à jour forcée
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});