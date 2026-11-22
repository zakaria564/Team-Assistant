
import { collection, addDoc, serverTimestamp, query, where, getDocs, limit, orderBy } from "firebase/firestore";
import { db } from "./firebase";

export type NotificationType = 'success' | 'error' | 'warning' | 'info';
export type NotificationCategory = 'player' | 'coach' | 'event' | 'finance' | 'admin';

interface CreateNotificationParams {
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  category: NotificationCategory;
  link?: string;
  metadata?: Record<string, any>;
}

/**
 * Crée une notification persistante dans Firestore
 */
export const createNotification = async (params: CreateNotificationParams) => {
  try {
    // Vérification de doublon récent (facultatif mais recommandé)
    await addDoc(collection(db, "notifications"), {
      ...params,
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.error("Erreur lors de la création de la notification:", error);
  }
};
