import { Injectable, signal } from '@angular/core';
import { AppNotification } from '../../shared/models';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly _toasts = signal<AppNotification[]>([]);
  readonly toasts = this._toasts.asReadonly();

  private readonly _inbox = signal<AppNotification[]>([
    {
      id: 'n1',
      type: 'info',
      title: 'Rappel de rendez-vous',
      message: 'Consultation de cardiologie confirmée demain à 10h30.',
      timestamp: 'Il y a 15 min',
      read: false,
    },
    {
      id: 'n2',
      type: 'success',
      title: 'Document médical disponible',
      message: 'Résultats d’analyses sanguines ajoutés au dossier.',
      timestamp: 'Il y a 2 h',
      read: false,
    },
    {
      id: 'n3',
      type: 'warning',
      title: 'Facture en attente',
      message: 'La facture FAC-2026-0142 arrive à échéance le 30/12.',
      timestamp: 'Hier',
      read: true,
    },
  ]);
  readonly inbox = this._inbox.asReadonly();

  unreadCount(): number {
    return this._inbox().filter((n) => !n.read).length;
  }

  show(
    type: AppNotification['type'],
    message: string,
    title?: string,
    durationMs = 4500
  ): void {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    this._toasts.update((list) => [...list, { id, type, title, message }]);
    if (durationMs > 0) {
      setTimeout(() => this.dismiss(id), durationMs);
    }
  }

  success(message: string, title = 'Succès'): void {
    this.show('success', message, title);
  }

  error(message: string, title = 'Erreur'): void {
    this.show('error', message, title, 6000);
  }

  warning(message: string, title = 'Attention'): void {
    this.show('warning', message, title, 5000);
  }

  info(message: string, title = 'Information'): void {
    this.show('info', message, title);
  }

  dismiss(id: string): void {
    this._toasts.update((list) => list.filter((t) => t.id !== id));
  }

  markAllRead(): void {
    this._inbox.update((list) => list.map((n) => ({ ...n, read: true })));
  }

  markRead(id: string): void {
    this._inbox.update((list) => list.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }
}
