import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { DemoDataService } from '../../core/services/demo-data.service';
import { NotificationService } from '../../core/services/notification.service';
import { ConfirmationDialog } from '../../shared/components/confirmation-dialog/confirmation-dialog';
import { DataTable, TableColumn } from '../../shared/components/data-table/data-table';
import { Icon } from '../../shared/components/icon/icon';
import { PageHeader } from '../../shared/components/page-header/page-header';
import { SearchBar } from '../../shared/components/search-bar/search-bar';
import { StatCard } from '../../shared/components/stat-card/stat-card';
import { StatusBadge } from '../../shared/components/status-badge/status-badge';
import { User, UserRole } from '../../shared/models';

@Component({
  selector: 'app-identite',
  imports: [
    FormsModule,
    ReactiveFormsModule,
    Icon,
    PageHeader,
    StatCard,
    SearchBar,
    StatusBadge,
    DataTable,
    ConfirmationDialog,
  ],
  template: `
    <app-page-header
      title="Identité & Utilisateurs"
      subtitle="Gestion des comptes patients, praticiens et administrateurs, des rôles et des statuts."
      [breadcrumbs]="[{ label: 'Dashboard', route: '/dashboard' }, { label: 'Identité' }]"
    >
      @if (auth.hasRole(['ADMIN'])) {
        <button type="button" class="btn btn-primary" (click)="openCreateModal()">
          <app-icon name="plus" [size]="17" />
          Nouvel utilisateur
        </button>
      }
    </app-page-header>

    <div class="alert alert-info mb-4">
      <app-icon name="info" [size]="18" />
      <span>
        <strong>Intégration Backend :</strong> <code>POST /api/auth/login</code>, <code>POST /api/auth/register</code>,
        <code>GET /api/users/me</code> et <code>GET /api/users/{{'{id}'}}/exists</code> sont disponibles sur
        <code>origin/develop</code>. La liste complète et le CRUD admin affichent ici des <strong>données de démonstration</strong>.
      </span>
    </div>

    <div class="grid grid-4 mb-4">
      <app-stat-card label="Total comptes" [value]="allUsers().length" icon="users" tone="navy" />
      <app-stat-card label="Patients" [value]="countByRole('PATIENT')" icon="heart" tone="turquoise" />
      <app-stat-card label="Praticiens" [value]="countByRole('MEDECIN')" icon="stethoscope" tone="violet" />
      <app-stat-card label="Comptes actifs" [value]="activeCount()" icon="check-circle" tone="success" />
    </div>

    <div class="card">
      <div class="toolbar">
        <app-search-bar [(value)]="search" placeholder="Rechercher par nom, email ou téléphone..." />
        <div class="toolbar-group">
          <select class="filter-select" [ngModel]="roleFilter()" (ngModelChange)="roleFilter.set($event); page.set(1)">
            <option value="">Tous les rôles</option>
            <option value="PATIENT">Patient</option>
            <option value="MEDECIN">Praticien</option>
            <option value="ADMIN">Administrateur</option>
          </select>
          <select class="filter-select" [ngModel]="statutFilter()" (ngModelChange)="statutFilter.set($event); page.set(1)">
            <option value="">Tous les statuts</option>
            <option value="ACTIF">Actif</option>
            <option value="INACTIF">Inactif</option>
            <option value="SUSPENDU">Suspendu</option>
          </select>
        </div>
      </div>

      <app-data-table
        [columns]="columns"
        [totalItems]="filteredUsers().length"
        [pageSize]="6"
        [(page)]="page"
        emptyTitle="Aucun utilisateur trouvé"
        emptyMessage="Modifiez vos critères de recherche ou créez un nouveau compte."
      >
        @for (user of pagedUsers(); track user.id) {
          <tr>
            <td>
              <div class="flex items-center gap-3">
                <span class="avatar avatar-sm">{{ initials(user) }}</span>
                <div>
                  <div class="fw-600">{{ fullName(user) }}</div>
                  <div class="text-xs text-muted">ID #{{ user.id }}</div>
                </div>
              </div>
            </td>
            <td>
              <div>{{ user.email }}</div>
              <div class="text-xs text-muted">{{ user.telephone || 'Non renseigné' }}</div>
            </td>
            <td>
              <div class="flex gap-2 flex-wrap">
                @for (r of user.roles; track r) {
                  <app-status-badge [status]="r" [dot]="false" />
                }
              </div>
            </td>
            <td class="text-secondary">{{ user.specialite || user.cabinetNom || '—' }}</td>
            <td><app-status-badge [status]="user.statut || 'ACTIF'" /></td>
            <td style="text-align:right">
              <div class="flex gap-2 justify-end">
                <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="selectedUser.set(user)" title="Détails">
                  <app-icon name="eye" [size]="16" />
                </button>
                @if (auth.hasRole(['ADMIN'])) {
                  <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="openEditModal(user)" title="Modifier">
                    <app-icon name="edit" [size]="16" />
                  </button>
                  <button type="button" class="btn btn-ghost btn-icon btn-sm" style="color:var(--ml-danger)" (click)="userToDelete.set(user)" title="Supprimer">
                    <app-icon name="trash" [size]="16" />
                  </button>
                }
              </div>
            </td>
          </tr>
        }
      </app-data-table>
    </div>

    <!-- Détails utilisateur -->
    @if (selectedUser(); as u) {
      <div class="modal-backdrop" (click)="selectedUser.set(null)">
        <div class="modal-panel" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>Fiche utilisateur</h3>
            <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="selectedUser.set(null)">
              <app-icon name="x" [size]="18" />
            </button>
          </div>
          <div class="modal-body">
            <div class="flex items-center gap-4 mb-4">
              <span class="avatar avatar-lg">{{ initials(u) }}</span>
              <div>
                <h2 style="margin-bottom:4px">{{ fullName(u) }}</h2>
                <div class="flex gap-2 items-center flex-wrap">
                  @for (r of u.roles; track r) { <app-status-badge [status]="r" [dot]="false" /> }
                  <app-status-badge [status]="u.statut || 'ACTIF'" />
                </div>
              </div>
            </div>
            <div class="detail-grid">
              <div><small>Email</small><strong>{{ u.email }}</strong></div>
              <div><small>Téléphone</small><strong>{{ u.telephone || 'Non renseigné' }}</strong></div>
              <div><small>Identifiant</small><strong>#{{ u.id }}</strong></div>
              <div><small>Inscription</small><strong>{{ u.dateCreation || '—' }}</strong></div>
              @if (u.specialite) { <div><small>Spécialité</small><strong>{{ u.specialite }}</strong></div> }
              @if (u.cabinetNom) { <div><small>Cabinet</small><strong>{{ u.cabinetNom }}</strong></div> }
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary" (click)="selectedUser.set(null)">Fermer</button>
            @if (auth.hasRole(['ADMIN'])) {
              <button type="button" class="btn btn-primary" (click)="editFromDetail(u)">Modifier</button>
            }
          </div>
        </div>
      </div>
    }

    <!-- Création / Modification utilisateur -->
    @if (formModalOpen()) {
      <div class="modal-backdrop" (click)="formModalOpen.set(false)">
        <div class="modal-panel" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3>{{ editingId() ? 'Modifier l’utilisateur' : 'Créer un utilisateur' }}</h3>
            <button type="button" class="btn btn-ghost btn-icon btn-sm" (click)="formModalOpen.set(false)">
              <app-icon name="x" [size]="18" />
            </button>
          </div>
          <form [formGroup]="form" (ngSubmit)="saveUser()">
            <div class="modal-body form-grid">
              <div class="form-field">
                <label class="form-label">Prénom <span class="req">*</span></label>
                <input class="form-control" formControlName="prenom" />
              </div>
              <div class="form-field">
                <label class="form-label">Nom <span class="req">*</span></label>
                <input class="form-control" formControlName="nom" />
              </div>
              <div class="form-field full">
                <label class="form-label">Email <span class="req">*</span></label>
                <input type="email" class="form-control" formControlName="email" />
              </div>
              <div class="form-field">
                <label class="form-label">Téléphone</label>
                <input class="form-control" formControlName="telephone" />
              </div>
              <div class="form-field">
                <label class="form-label">Rôle <span class="req">*</span></label>
                <select class="form-control" formControlName="role">
                  <option value="PATIENT">Patient</option>
                  <option value="MEDECIN">Praticien</option>
                  <option value="ADMIN">Administrateur</option>
                </select>
              </div>
              <div class="form-field">
                <label class="form-label">Statut</label>
                <select class="form-control" formControlName="statut">
                  <option value="ACTIF">Actif</option>
                  <option value="INACTIF">Inactif</option>
                  <option value="SUSPENDU">Suspendu</option>
                </select>
              </div>
              <div class="form-field">
                <label class="form-label">Spécialité (praticien)</label>
                <input class="form-control" formControlName="specialite" placeholder="Ex. Cardiologie" />
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" (click)="formModalOpen.set(false)">Annuler</button>
              <button type="submit" class="btn btn-primary">
                {{ editingId() ? 'Enregistrer' : 'Créer' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    <app-confirmation-dialog
      [open]="userToDelete() !== null"
      title="Supprimer l’utilisateur ?"
      [message]="'Cette action retirera ' + (userToDelete() ? fullName(userToDelete()!) : '') + ' de la liste de démonstration.'"
      confirmLabel="Supprimer"
      (confirmed)="confirmDelete()"
      (cancelled)="userToDelete.set(null)"
    />
  `,
  styles: `
    .justify-end { justify-content: flex-end; }
    .detail-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; }
    .detail-grid small { display: block; font-size: 0.75rem; color: var(--ml-text-muted); margin-bottom: 2px; }
    .detail-grid strong { font-size: 0.9rem; color: var(--ml-navy); }
    code { background: rgba(16, 38, 75, 0.08); padding: 1px 5px; border-radius: 4px; font-size: 0.78rem; }
  `,
})
export class Identite {
  readonly auth = inject(AuthService);
  private readonly demo = inject(DemoDataService);
  private readonly notifications = inject(NotificationService);
  private readonly fb = inject(FormBuilder);

  readonly search = signal('');
  readonly roleFilter = signal('');
  readonly statutFilter = signal('');
  readonly page = signal(1);

  readonly selectedUser = signal<User | null>(null);
  readonly userToDelete = signal<User | null>(null);
  readonly formModalOpen = signal(false);
  readonly editingId = signal<number | null>(null);

  readonly allUsers = this.demo.users;

  readonly columns: TableColumn[] = [
    { key: 'nom', label: 'Utilisateur' },
    { key: 'contact', label: 'Contact' },
    { key: 'roles', label: 'Rôle' },
    { key: 'specialite', label: 'Spécialité / Cabinet' },
    { key: 'statut', label: 'Statut' },
    { key: 'actions', label: 'Actions', align: 'right' },
  ];

  readonly form = this.fb.nonNullable.group({
    prenom: ['', Validators.required],
    nom: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    telephone: [''],
    role: ['PATIENT' as UserRole, Validators.required],
    statut: ['ACTIF' as 'ACTIF' | 'INACTIF' | 'SUSPENDU'],
    specialite: [''],
  });

  readonly filteredUsers = computed(() => {
    const q = this.search().toLowerCase().trim();
    const role = this.roleFilter();
    const statut = this.statutFilter();
    return this.allUsers().filter((u) => {
      const matchQ =
        !q ||
        this.fullName(u).toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.telephone ?? '').includes(q);
      const matchRole = !role || u.roles.includes(role as UserRole);
      const matchStatut = !statut || (u.statut ?? 'ACTIF') === statut;
      return matchQ && matchRole && matchStatut;
    });
  });

  readonly pagedUsers = computed(() => {
    const start = (this.page() - 1) * 6;
    return this.filteredUsers().slice(start, start + 6);
  });

  countByRole(role: UserRole): number {
    return this.allUsers().filter((u) => u.roles.includes(role)).length;
  }

  activeCount(): number {
    return this.allUsers().filter((u) => (u.statut ?? 'ACTIF') === 'ACTIF').length;
  }

  fullName(u: User): string {
    return u.prenom ? `${u.prenom} ${u.nom}` : u.nom;
  }

  initials(u: User): string {
    const n = this.fullName(u).replace('Dr. ', '').trim();
    const parts = n.split(/\s+/);
    return parts.length >= 2 ? `${parts[0][0]}${parts[1][0]}`.toUpperCase() : n.slice(0, 2).toUpperCase();
  }

  openCreateModal(): void {
    this.editingId.set(null);
    this.form.reset({ prenom: '', nom: '', email: '', telephone: '', role: 'PATIENT', statut: 'ACTIF', specialite: '' });
    this.formModalOpen.set(true);
  }

  openEditModal(u: User): void {
    this.editingId.set(u.id);
    this.form.reset({
      prenom: u.prenom ?? '',
      nom: u.nom,
      email: u.email,
      telephone: u.telephone ?? '',
      role: u.roles[0] ?? 'PATIENT',
      statut: u.statut ?? 'ACTIF',
      specialite: u.specialite ?? '',
    });
    this.formModalOpen.set(true);
  }

  editFromDetail(u: User): void {
    this.selectedUser.set(null);
    this.openEditModal(u);
  }

  saveUser(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const id = this.editingId();
    if (id !== null) {
      this.demo.users.update((list) =>
        list.map((u) =>
          u.id === id
            ? { ...u, prenom: v.prenom, nom: v.nom, email: v.email, telephone: v.telephone, roles: [v.role], statut: v.statut, specialite: v.specialite || undefined }
            : u
        )
      );
      this.notifications.success('Utilisateur mis à jour (mode démonstration).');
    } else {
      const nextId = Math.max(...this.allUsers().map((u) => u.id), 300) + 1;
      this.demo.users.update((list) => [
        {
          id: nextId, prenom: v.prenom, nom: v.nom, email: v.email, telephone: v.telephone,
          roles: [v.role], statut: v.statut, specialite: v.specialite || undefined,
          dateCreation: new Date().toISOString().slice(0, 10),
        },
        ...list,
      ]);
      this.notifications.success('Utilisateur ajouté (mode démonstration).');
    }
    this.formModalOpen.set(false);
  }

  confirmDelete(): void {
    const target = this.userToDelete();
    if (!target) return;
    this.demo.users.update((list) => list.filter((u) => u.id !== target.id));
    this.userToDelete.set(null);
    this.notifications.success('Utilisateur retiré (mode démonstration).');
  }
}
