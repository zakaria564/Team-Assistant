
'use client';

import { useEffect } from 'react';
import { errorEmitter } from '@/firebase/error-emitter';

/**
 * Composant d'écoute global pour les erreurs de permissions Firestore.
 * En développement, il propage l'erreur vers l'overlay de Next.js.
 */
export function FirebaseErrorListener() {
  useEffect(() => {
    errorEmitter.on('permission-error', (error) => {
      // On jette l'erreur pour qu'elle soit capturée par l'overlay de développement
      throw error;
    });
  }, []);

  return null;
}
