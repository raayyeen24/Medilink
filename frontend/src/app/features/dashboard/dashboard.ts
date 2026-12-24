import { Component, inject } from '@angular/core';
import { AuthService } from '../../core/services/auth.service';
import { AdminDashboard } from './admin-dashboard/admin-dashboard';
import { PatientDashboard } from './patient-dashboard/patient-dashboard';
import { PraticienDashboard } from './praticien-dashboard/praticien-dashboard';

@Component({
  selector: 'app-dashboard',
  imports: [PatientDashboard, PraticienDashboard, AdminDashboard],
  template: `
    @switch (auth.activeRole()) {
      @case ('ADMIN') {
        <app-admin-dashboard />
      }
      @case ('MEDECIN') {
        <app-praticien-dashboard />
      }
      @default {
        <app-patient-dashboard />
      }
    }
  `,
})
export class Dashboard {
  readonly auth = inject(AuthService);
}
