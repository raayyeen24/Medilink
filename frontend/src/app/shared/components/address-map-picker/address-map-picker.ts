import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import * as L from 'leaflet';
import { Icon } from '../icon/icon';

export interface AddressSelection {
  address: string;
  latitude: number | null;
  longitude: number | null;
}

interface NominatimResult {
  display_name: string;
  lat: string;
  lon: string;
}

@Component({
  selector: 'app-address-map-picker',
  imports: [FormsModule, Icon],
  template: `
    <div class="map-picker">
      <div class="search-row">
        <div class="search-input-wrap">
          <app-icon name="search" [size]="15" />
          <input
            type="text"
            class="form-control"
            [ngModel]="searchQuery()"
            (ngModelChange)="onSearchInput($event)"
            placeholder="Rechercher une rue, un quartier, une ville..."
            autocomplete="off"
          />
          @if (searching()) {
            <span class="spinner spinner-sm"></span>
          }
        </div>
        @if (suggestions().length > 0) {
          <ul class="suggestions-list" role="listbox">
            @for (item of suggestions(); track item.lat + item.lon) {
              <li>
                <button type="button" (click)="selectSuggestion(item)">
                  <app-icon name="map-pin" [size]="14" />
                  <span>{{ item.display_name }}</span>
                </button>
              </li>
            }
          </ul>
        }
      </div>

      <div #mapContainer class="leaflet-box" aria-label="Carte interactive de sélection d'adresse"></div>
      <div class="map-hint text-xs text-muted">
        Cliquez sur la carte ou déplacez le marqueur pour positionner l'adresse exacte de la visite à domicile.
      </div>

      <div class="form-field mt-2">
        <label class="form-label">Adresse sélectionnée (modifiable) <span class="req">*</span></label>
        <input
          type="text"
          class="form-control"
          [ngModel]="address()"
          (ngModelChange)="onManualAddressChange($event)"
          placeholder="Ex. 14 Rue de la Liberté, Tunis"
        />
      </div>

      @if (latitude() !== null && longitude() !== null) {
        <div class="coords-summary">
          <app-icon name="map-pin" [size]="15" />
          <div class="flex-1 min-w-0">
            <div class="fw-600 truncate">{{ address() || 'Emplacement sélectionné sur la carte' }}</div>
            <div class="text-xs text-muted">
              Lat : {{ latitude()!.toFixed(5) }} · Lng : {{ longitude()!.toFixed(5) }}
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: `
    .map-picker { display: flex; flex-direction: column; gap: 8px; }
    .search-row { position: relative; }
    .search-input-wrap {
      position: relative; display: flex; align-items: center; gap: 8px;
    }
    .search-input-wrap app-icon {
      position: absolute; left: 11px; color: var(--ml-text-muted); pointer-events: none;
    }
    .search-input-wrap .form-control { padding-left: 34px; }
    .suggestions-list {
      position: absolute; top: 100%; left: 0; right: 0; z-index: 1000;
      margin: 4px 0 0; padding: 4px; list-style: none;
      background: var(--ml-surface); border: 1px solid var(--ml-border);
      border-radius: 10px; box-shadow: var(--ml-shadow-md); max-height: 200px; overflow-y: auto;
    }
    .suggestions-list button {
      width: 100%; border: none; background: transparent; text-align: left;
      padding: 8px 10px; border-radius: 8px; cursor: pointer;
      display: flex; align-items: flex-start; gap: 8px; font-size: 0.82rem; color: var(--ml-navy);
    }
    .suggestions-list button:hover { background: var(--ml-surface-alt); }
    .leaflet-box {
      width: 100%; height: 220px; border-radius: 12px;
      border: 1px solid var(--ml-border); overflow: hidden; z-index: 1;
    }
    .coords-summary {
      display: flex; align-items: center; gap: 10px; padding: 8px 12px;
      border-radius: 10px; background: var(--ml-turquoise-soft);
      border: 1px solid var(--ml-turquoise); color: var(--ml-navy); font-size: 0.84rem;
    }
    .flex-1 { flex: 1; }
    .min-w-0 { min-width: 0; }
    .mt-2 { margin-top: 6px; }
  `,
})
export class AddressMapPicker implements AfterViewInit, OnDestroy {
  @ViewChild('mapContainer', { static: true }) mapContainer!: ElementRef<HTMLDivElement>;

  readonly initialAddress = input<string>('');
  readonly initialLat = input<number | null>(null);
  readonly initialLng = input<number | null>(null);
  readonly selectionChange = output<AddressSelection>();

  readonly searchQuery = signal('');
  readonly address = signal('');
  readonly latitude = signal<number | null>(null);
  readonly longitude = signal<number | null>(null);
  readonly suggestions = signal<NominatimResult[]>([]);
  readonly searching = signal(false);

  private map?: L.Map;
  private marker?: L.Marker;
  private searchTimer?: ReturnType<typeof setTimeout>;

  private readonly markerIcon = L.divIcon({
    className: 'ml-map-pin-icon',
    html: `<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;background:#0ea5a4;border:3px solid #fff;box-shadow:0 3px 8px rgba(0,0,0,0.35);transform:rotate(-45deg);"></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
  });

  ngAfterViewInit(): void {
    const startLat = this.initialLat() ?? 36.8065;
    const startLng = this.initialLng() ?? 10.1815;
    if (this.initialAddress()) {
      this.address.set(this.initialAddress());
    }
    if (this.initialLat() !== null && this.initialLng() !== null) {
      this.latitude.set(this.initialLat());
      this.longitude.set(this.initialLng());
    }

    this.map = L.map(this.mapContainer.nativeElement, {
      center: [startLat, startLng],
      zoom: 13,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(this.map);

    if (this.initialLat() !== null && this.initialLng() !== null) {
      this.placeMarker(startLat, startLng, false);
    }

    this.map.on('click', (e: L.LeafletMouseEvent) => {
      this.placeMarker(e.latlng.lat, e.latlng.lng, true);
    });

    setTimeout(() => this.map?.invalidateSize(), 150);
  }

  ngOnDestroy(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.map?.remove();
  }

  onSearchInput(query: string): void {
    this.searchQuery.set(query);
    if (this.searchTimer) clearTimeout(this.searchTimer);

    const q = query.trim();
    if (q.length < 3) {
      this.suggestions.set([]);
      return;
    }

    this.searchTimer = setTimeout(() => {
      this.searching.set(true);
      fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=5&addressdetails=1`,
        { headers: { Accept: 'application/json' } }
      )
        .then((r) => r.json())
        .then((items: NominatimResult[]) => {
          this.suggestions.set(Array.isArray(items) ? items : []);
          this.searching.set(false);
        })
        .catch(() => {
          this.suggestions.set([]);
          this.searching.set(false);
        });
    }, 350);
  }

  selectSuggestion(item: NominatimResult): void {
    const lat = Number(item.lat);
    const lng = Number(item.lon);
    this.suggestions.set([]);
    this.searchQuery.set(item.display_name);
    this.address.set(item.display_name);
    this.placeMarker(lat, lng, false);
    this.map?.setView([lat, lng], 16);
    this.emitChange();
  }

  onManualAddressChange(val: string): void {
    this.address.set(val);
    this.emitChange();
  }

  private placeMarker(lat: number, lng: number, reverseGeocode: boolean): void {
    this.latitude.set(lat);
    this.longitude.set(lng);

    if (!this.map) return;

    if (!this.marker) {
      this.marker = L.marker([lat, lng], {
        draggable: true,
        icon: this.markerIcon,
      }).addTo(this.map);
      this.marker.on('dragend', () => {
        const pos = this.marker!.getLatLng();
        this.placeMarker(pos.lat, pos.lng, true);
      });
    } else {
      this.marker.setLatLng([lat, lng]);
    }

    if (reverseGeocode) {
      fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`,
        { headers: { Accept: 'application/json' } }
      )
        .then((r) => r.json())
        .then((data: { display_name?: string }) => {
          if (data?.display_name) {
            this.address.set(data.display_name);
          }
          this.emitChange();
        })
        .catch(() => this.emitChange());
    } else {
      this.emitChange();
    }
  }

  private emitChange(): void {
    this.selectionChange.emit({
      address: this.address(),
      latitude: this.latitude(),
      longitude: this.longitude(),
    });
  }
}
