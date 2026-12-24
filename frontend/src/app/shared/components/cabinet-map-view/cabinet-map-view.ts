import {
  AfterViewInit,
  Component,
  ElementRef,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild,
  input,
  output,
  signal,
} from '@angular/core';
import * as L from 'leaflet';
import { Cabinet } from '../../models';
import { Icon } from '../icon/icon';

interface RouteInfo {
  cabinetNom: string;
  distanceKm: number;
  durationMin: number;
  originLat: number;
  originLng: number;
  destLat: number;
  destLng: number;
  externalUrl: string;
}

@Component({
  selector: 'app-cabinet-map-view',
  imports: [Icon],
  template: `
    <div class="cab-map-wrapper card">
      <div class="cab-map-header">
        <div>
          <div class="card-title flex items-center gap-2">
            <app-icon name="map-pin" [size]="18" />
            Carte interactive des cabinets
          </div>
          <div class="card-subtitle">
            {{ geolocatedCount() }} / {{ cabinets().length }} cabinet(s) géolocalisé(s)
            @if (geolocatedCount() < cabinets().length) {
              — cliquez sur « Modifier » sur un cabinet sans coordonnées pour le placer sur la carte.
            }
          </div>
        </div>
        <div class="flex gap-2 flex-wrap">
          @if (selectedCabinet(); as sel) {
            @if (hasCoords(sel)) {
              <button
                type="button"
                class="btn btn-primary btn-sm"
                [disabled]="routing()"
                (click)="calculateRoute(sel)"
              >
                @if (routing()) {
                  <span class="spinner spinner-sm"></span>
                } @else {
                  <app-icon name="compass" [size]="15" />
                }
                Calculer l'itinéraire
              </button>
              <a
                class="btn btn-secondary btn-sm"
                [href]="externalDirectionsUrl(sel)"
                target="_blank"
                rel="noopener noreferrer"
              >
                <app-icon name="external-link" [size]="14" />
                Ouvrir OSM
              </a>
            }
          }
          @if (routeInfo()) {
            <button type="button" class="btn btn-ghost btn-sm" (click)="clearRoute()">
              Effacer trajet
            </button>
          }
        </div>
      </div>

      <div #mapEl class="cab-leaflet-map" aria-label="Carte des cabinets médicaux"></div>

      @if (routeError()) {
        <div class="alert alert-warning mt-3">
          <app-icon name="alert" [size]="16" />
          <span class="flex-1">{{ routeError() }}</span>
          @if (selectedCabinet(); as sel) {
            @if (hasCoords(sel)) {
              <a
                class="btn btn-secondary btn-sm"
                [href]="externalDirectionsUrl(sel)"
                target="_blank"
                rel="noopener noreferrer"
              >
                Navigation externe
              </a>
            }
          }
        </div>
      }

      @if (routeInfo(); as info) {
        <div class="route-summary mt-3">
          <app-icon name="check-circle" [size]="18" />
          <div class="flex-1">
            <strong>Itinéraire vers {{ info.cabinetNom }}</strong>
            <div class="text-sm text-secondary">
              Distance : <strong>{{ info.distanceKm.toFixed(1) }} km</strong> ·
              Durée estimée (voiture, OSRM) : <strong>{{ info.durationMin }} min</strong>
            </div>
          </div>
          <a
            class="btn btn-secondary btn-sm"
            [href]="info.externalUrl"
            target="_blank"
            rel="noopener noreferrer"
          >
            Ouvrir la navigation
          </a>
        </div>
      }
    </div>
  `,
  styles: `
    .cab-map-wrapper { padding: 16px; }
    .cab-map-header {
      display: flex; align-items: flex-start; justify-content: space-between;
      gap: 12px; flex-wrap: wrap; margin-bottom: 12px;
    }
    .cab-leaflet-map {
      width: 100%; height: 340px; border-radius: 12px;
      border: 1px solid var(--ml-border); overflow: hidden; z-index: 1;
    }
    .route-summary {
      display: flex; align-items: center; gap: 12px; flex-wrap: wrap;
      padding: 12px 14px; border-radius: 12px;
      background: var(--ml-turquoise-soft); border: 1px solid var(--ml-turquoise);
      color: var(--ml-navy);
    }
    .flex-1 { flex: 1; }
  `,
})
export class CabinetMapView implements AfterViewInit, OnChanges, OnDestroy {
  readonly cabinets = input<Cabinet[]>([]);
  readonly selectedCabinet = input<Cabinet | null>(null);
  readonly cabinetClicked = output<Cabinet>();

  @ViewChild('mapEl') private mapEl?: ElementRef<HTMLDivElement>;

  private map?: L.Map;
  private markersLayer?: L.LayerGroup;
  private routeLayer?: L.LayerGroup;

  readonly routing = signal(false);
  readonly routeError = signal<string | null>(null);
  readonly routeInfo = signal<RouteInfo | null>(null);

  private readonly markerIcon = L.divIcon({
    className: 'ml-cab-pin',
    html: `<div style="width:26px;height:26px;border-radius:50% 50% 50% 0;background:#0f274c;transform:rotate(-45deg);border:2px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center;"><div style="width:9px;height:9px;border-radius:50%;background:#12b8b0;transform:rotate(45deg);"></div></div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 26],
    popupAnchor: [0, -24],
  });

  private readonly userIcon = L.divIcon({
    className: 'ml-user-pin',
    html: `<div style="width:16px;height:16px;border-radius:50%;background:#2563eb;border:3px solid #fff;box-shadow:0 0 0 4px rgba(37,99,235,.25);"></div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });

  geolocatedCount(): number {
    return this.cabinets().filter((c) => this.hasCoords(c)).length;
  }

  hasCoords(c: Cabinet): boolean {
    return (
      c.latitude !== null &&
      c.latitude !== undefined &&
      c.longitude !== null &&
      c.longitude !== undefined &&
      !Number.isNaN(Number(c.latitude)) &&
      !Number.isNaN(Number(c.longitude))
    );
  }

  externalDirectionsUrl(c: Cabinet, originLat?: number, originLng?: number): string {
    if (originLat !== undefined && originLng !== undefined) {
      return `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${originLat}%2C${originLng}%3B${c.latitude}%2C${c.longitude}`;
    }
    return `https://www.openstreetmap.org/?mlat=${c.latitude}&mlon=${c.longitude}#map=16/${c.latitude}/${c.longitude}`;
  }

  ngAfterViewInit(): void {
    if (!this.mapEl) return;
    this.map = L.map(this.mapEl.nativeElement, {
      center: [36.8065, 10.1815], // Tunis par défaut
      zoom: 12,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(this.map);

    this.markersLayer = L.layerGroup().addTo(this.map);
    this.routeLayer = L.layerGroup().addTo(this.map);
    this.renderMarkers();
    setTimeout(() => this.map?.invalidateSize(), 150);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (this.map && (changes['cabinets'] || changes['selectedCabinet'])) {
      this.renderMarkers();
      if (changes['selectedCabinet']) {
        this.focusSelected();
      }
    }
  }

  ngOnDestroy(): void {
    this.map?.remove();
  }

  private renderMarkers(): void {
    if (!this.map || !this.markersLayer) return;
    this.markersLayer.clearLayers();
    const bounds: L.LatLngExpression[] = [];

    for (const c of this.cabinets()) {
      if (!this.hasCoords(c)) continue;
      const lat = Number(c.latitude);
      const lng = Number(c.longitude);
      const m = L.marker([lat, lng], { icon: this.markerIcon }).addTo(this.markersLayer);
      const safeNom = this.escapeHtml(c.nom);
      const safeAddr = this.escapeHtml(`${c.adresse}, ${c.ville}`);
      const safeTel = this.escapeHtml(c.telephone || '');
      m.bindPopup(
        `<div style="min-width:180px"><strong>${safeNom}</strong><div style="font-size:12px;margin-top:4px">${safeAddr}</div><div style="font-size:12px;color:#64748b;margin-top:2px">${safeTel}</div><div style="font-size:11px;color:#0f766e;margin-top:4px">${lat.toFixed(5)}, ${lng.toFixed(5)}</div></div>`
      );
      m.on('click', () => this.cabinetClicked.emit(c));
      bounds.push([lat, lng]);
    }

    if (bounds.length === 1) {
      this.map.setView(bounds[0], 14);
    } else if (bounds.length > 1) {
      this.map.fitBounds(L.latLngBounds(bounds).pad(0.25));
    }
  }

  private focusSelected(): void {
    const sel = this.selectedCabinet();
    if (!this.map || !sel || !this.hasCoords(sel)) return;
    this.map.setView([Number(sel.latitude), Number(sel.longitude)], 14, { animate: true });
  }

  clearRoute(): void {
    this.routeLayer?.clearLayers();
    this.routeInfo.set(null);
    this.routeError.set(null);
  }

  calculateRoute(cab: Cabinet): void {
    this.routeError.set(null);
    this.routeInfo.set(null);
    this.routeLayer?.clearLayers();

    if (!this.hasCoords(cab)) {
      this.routeError.set("Ce cabinet n'a pas encore de coordonnées GPS.");
      return;
    }
    if (!navigator.geolocation) {
      this.routeError.set(
        "La géolocalisation n'est pas supportée par votre navigateur. Utilisez le lien de navigation externe."
      );
      return;
    }

    this.routing.set(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const originLat = pos.coords.latitude;
        const originLng = pos.coords.longitude;
        const destLat = Number(cab.latitude);
        const destLng = Number(cab.longitude);

        try {
          const url = `https://router.project-osrm.org/route/v1/driving/${originLng},${originLat};${destLng},${destLat}?overview=full&geometries=geojson`;
          const res = await fetch(url);
          if (!res.ok) {
            throw new Error(`OSRM HTTP ${res.status}`);
          }
          const data = await res.json();
          const route = data?.routes?.[0];
          if (!route || !route.geometry?.coordinates?.length) {
            throw new Error('Aucun itinéraire trouvé');
          }

          const latLngs: L.LatLngExpression[] = route.geometry.coordinates.map(
            (pt: [number, number]) => [pt[1], pt[0]] as [number, number]
          );

          if (this.map && this.routeLayer) {
            L.marker([originLat, originLng], { icon: this.userIcon })
              .bindPopup('Votre position actuelle')
              .addTo(this.routeLayer);
            const line = L.polyline(latLngs, {
              color: '#12b8b0',
              weight: 5,
              opacity: 0.9,
            }).addTo(this.routeLayer);
            this.map.fitBounds(line.getBounds().pad(0.2));
          }

          this.routeInfo.set({
            cabinetNom: cab.nom,
            distanceKm: route.distance / 1000,
            durationMin: Math.max(1, Math.round(route.duration / 60)),
            originLat,
            originLng,
            destLat,
            destLng,
            externalUrl: this.externalDirectionsUrl(cab, originLat, originLng),
          });
        } catch {
          this.routeError.set(
            "Le service de routage OSRM est temporairement indisponible. Vous pouvez ouvrir l'itinéraire directement dans OpenStreetMap."
          );
        } finally {
          this.routing.set(false);
        }
      },
      () => {
        this.routing.set(false);
        this.routeError.set(
          "Autorisez l'accès à votre position GPS dans le navigateur pour calculer l'itinéraire, ou ouvrez la navigation externe."
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  private escapeHtml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}
