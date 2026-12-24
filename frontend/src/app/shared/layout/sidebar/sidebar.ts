import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { Icon } from '../../components/icon/icon';
import { UserRole } from '../../models';

interface NavItem {
  label: string;
  route: string;
  icon: string;
  roles?: UserRole[];
  section: 'principal' | 'modules' | 'systeme';
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', route: '/dashboard', icon: 'dashboard', section: 'principal' },
  { label: 'Identité', route: '/identite', icon: 'users', roles: ['ADMIN', 'MEDECIN'], section: 'modules' },
  { label: 'Rendez-vous', route: '/rendezvous', icon: 'calendar', section: 'modules' },
  { label: 'Dossier médical', route: '/dossier', icon: 'folder', section: 'modules' },
  { label: 'Facturation', route: '/facturation', icon: 'receipt', section: 'modules' },
  { label: 'Cabinets', route: '/cabinets', icon: 'building', section: 'modules' },
  { label: 'Administration', route: '/administration', icon: 'shield', roles: ['ADMIN'], section: 'systeme' },
  { label: 'Paramètres', route: '/parametres', icon: 'settings', section: 'systeme' },
];

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive, Icon],
  template: `
    @if (mobileOpen()) {
      <div class="sidebar-overlay" (click)="closeMobile.emit()"></div>
    }
    <aside class="sidebar" [class.collapsed]="collapsed()" [class.mobile-open]="mobileOpen()">
      <div class="brand-row">
        <a routerLink="/dashboard" class="brand" (click)="closeMobile.emit()">
          <span class="brand-mark" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path d="M12 4v16M4 12h16" stroke="white" stroke-width="3.2" stroke-linecap="round" />
            </svg>
          </span>
          @if (!collapsed()) {
            <span class="brand-text">Medi<span>Link</span></span>
          }
        </a>
        <button
          type="button"
          class="collapse-btn desktop-only"
          (click)="toggleCollapse.emit()"
          [attr.aria-label]="collapsed() ? 'Déplier le menu' : 'Réduire le menu'"
          [title]="collapsed() ? 'Déplier' : 'Réduire'"
        >
          <app-icon [name]="collapsed() ? 'chevron-right' : 'chevron-left'" [size]="16" />
        </button>
        <button
          type="button"
          class="collapse-btn mobile-only"
          (click)="closeMobile.emit()"
          aria-label="Fermer le menu"
        >
          <app-icon name="x" [size]="18" />
        </button>
      </div>

      <nav class="nav-scroll" aria-label="Navigation principale">
        <div class="nav-section">
          @if (!collapsed()) { <span class="section-label">Principal</span> }
          @for (item of principalItems(); track item.route) {
            <a
              [routerLink]="item.route"
              routerLinkActive="active"
              class="nav-item"
              [title]="collapsed() ? item.label : ''"
              (click)="closeMobile.emit()"
            >
              <app-icon [name]="item.icon" [size]="19" />
              @if (!collapsed()) { <span>{{ item.label }}</span> }
            </a>
          }
        </div>

        <div class="nav-section">
          @if (!collapsed()) { <span class="section-label">Modules</span> }
          @for (item of moduleItems(); track item.route) {
            <a
              [routerLink]="item.route"
              routerLinkActive="active"
              class="nav-item"
              [title]="collapsed() ? item.label : ''"
              (click)="closeMobile.emit()"
            >
              <app-icon [name]="item.icon" [size]="19" />
              @if (!collapsed()) { <span>{{ item.label }}</span> }
            </a>
          }
        </div>

        <div class="nav-section">
          @if (!collapsed()) { <span class="section-label">Système</span> }
          @for (item of systemItems(); track item.route) {
            <a
              [routerLink]="item.route"
              routerLinkActive="active"
              class="nav-item"
              [title]="collapsed() ? item.label : ''"
              (click)="closeMobile.emit()"
            >
              <app-icon [name]="item.icon" [size]="19" />
              @if (!collapsed()) { <span>{{ item.label }}</span> }
            </a>
          }
        </div>
      </nav>

      <div class="sidebar-footer">
        <a routerLink="/identite/profil" class="user-mini" (click)="closeMobile.emit()">
          <span class="avatar avatar-sm">{{ auth.initials() }}</span>
          @if (!collapsed()) {
            <span class="user-mini-info">
              <strong class="truncate">{{ auth.displayName() }}</strong>
              <small>{{ auth.activeRoleLabel() }}</small>
            </span>
          }
        </a>
      </div>
    </aside>
  `,
  styles: `
    .sidebar {
      position: fixed; top: 0; left: 0; bottom: 0;
      width: var(--ml-sidebar-width);
      background: var(--ml-navy);
      color: #c9d6eb;
      display: flex; flex-direction: column;
      z-index: 40;
      transition: width var(--ml-transition), transform var(--ml-transition);
    }
    .sidebar.collapsed { width: var(--ml-sidebar-collapsed); }
    .brand-row {
      height: var(--ml-navbar-height);
      padding: 0 18px;
      display: flex; align-items: center; justify-content: space-between;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }
    .brand {
      display: flex; align-items: center; gap: 11px;
      text-decoration: none; color: #ffffff;
    }
    .brand-mark {
      width: 36px; height: 36px; border-radius: 11px;
      background: linear-gradient(135deg, var(--ml-turquoise), #0d9992);
      display: inline-flex; align-items: center; justify-content: center;
      box-shadow: 0 6px 16px rgba(18, 184, 176, 0.35);
      flex-shrink: 0;
    }
    .brand-text { font-family: var(--ml-font-display); font-size: 1.25rem; font-weight: 800; letter-spacing: -0.02em; }
    .brand-text span { color: var(--ml-turquoise); }
    .collapse-btn {
      width: 28px; height: 28px; border-radius: 8px;
      background: rgba(255, 255, 255, 0.08); color: #dce7f7;
      border: none; cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
    }
    .collapse-btn:hover { background: rgba(255, 255, 255, 0.16); color: #fff; }
    .collapsed .brand-row { justify-content: center; padding: 0 10px; }
    .collapsed .collapse-btn.desktop-only {
      position: absolute; right: -13px; top: 21px;
      background: var(--ml-surface); color: var(--ml-navy);
      border: 1px solid var(--ml-border); box-shadow: var(--ml-shadow-xs);
    }
    .nav-scroll { flex: 1; overflow-y: auto; padding: 16px 12px; display: flex; flex-direction: column; gap: 18px; }
    .nav-section { display: flex; flex-direction: column; gap: 4px; }
    .section-label {
      font-size: 0.68rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em;
      color: rgba(201, 214, 235, 0.5); padding: 0 12px 6px;
    }
    .nav-item {
      display: flex; align-items: center; gap: 12px;
      padding: 10px 12px; border-radius: 10px;
      color: #c9d6eb; font-size: 0.9rem; font-weight: 500;
      text-decoration: none; transition: all var(--ml-transition);
    }
    .nav-item:hover { background: rgba(255, 255, 255, 0.08); color: #ffffff; text-decoration: none; }
    .nav-item.active {
      background: linear-gradient(90deg, rgba(18, 184, 176, 0.24), rgba(18, 184, 176, 0.08));
      color: #5eead4; font-weight: 600;
      box-shadow: inset 3px 0 0 var(--ml-turquoise);
    }
    .collapsed .nav-item { justify-content: center; padding: 11px; }
    .sidebar-footer { padding: 14px 12px; border-top: 1px solid rgba(255, 255, 255, 0.08); }
    .user-mini {
      display: flex; align-items: center; gap: 10px;
      padding: 8px; border-radius: 11px; background: rgba(255, 255, 255, 0.06);
      color: #ffffff; text-decoration: none; transition: background var(--ml-transition);
    }
    .user-mini:hover { background: rgba(255, 255, 255, 0.12); text-decoration: none; }
    .collapsed .user-mini { justify-content: center; padding: 6px; }
    .user-mini-info { display: flex; flex-direction: column; min-width: 0; }
    .user-mini-info strong { font-size: 0.84rem; color: #fff; }
    .user-mini-info small { font-size: 0.72rem; color: #8fa6ca; }
    .mobile-only { display: none; }
    .sidebar-overlay {
      display: none; position: fixed; inset: 0; background: rgba(16, 38, 75, 0.45);
      backdrop-filter: blur(2px); z-index: 35;
    }
    @media (max-width: 1024px) {
      .sidebar { transform: translateX(-100%); width: var(--ml-sidebar-width) !important; }
      .sidebar.mobile-open { transform: translateX(0); box-shadow: var(--ml-shadow-lg); }
      .sidebar-overlay { display: block; }
      .desktop-only { display: none; }
      .mobile-only { display: inline-flex; }
    }
  `,
})
export class Sidebar {
  readonly auth = inject(AuthService);

  readonly collapsed = input<boolean>(false);
  readonly mobileOpen = input<boolean>(false);
  readonly toggleCollapse = output<void>();
  readonly closeMobile = output<void>();

  private readonly visibleItems = computed(() => {
    this.auth.currentUser();
    return NAV_ITEMS.filter((item) => !item.roles || this.auth.hasRole(item.roles));
  });

  readonly principalItems = computed(() =>
    this.visibleItems().filter((i) => i.section === 'principal')
  );
  readonly moduleItems = computed(() =>
    this.visibleItems().filter((i) => i.section === 'modules')
  );
  readonly systemItems = computed(() =>
    this.visibleItems().filter((i) => i.section === 'systeme')
  );
}
