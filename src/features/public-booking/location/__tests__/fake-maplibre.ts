import { vi } from 'vitest';
import type { MapLibre } from '../load-maplibre';

type Handler = (event?: unknown) => void;

export class FakeMap {
  static instances: FakeMap[] = [];
  readonly options: Record<string, unknown>;
  readonly controls: Array<{ control: unknown; position?: string }> = [];
  readonly sources: Record<string, unknown> = {};
  readonly layers: Array<Record<string, unknown>> = [];
  readonly handlers: Record<string, Handler[]> = {};
  pitch = 0;
  removed = false;
  readonly easeTo = vi.fn((camera: { pitch?: number }) => {
    this.pitch = camera.pitch ?? this.pitch;
  });

  constructor(options: Record<string, unknown>) {
    this.options = options;
    FakeMap.instances.push(this);
  }

  addControl(control: unknown, position?: string) {
    this.controls.push({ control, position });
    return this;
  }

  addSource(id: string, source: unknown) {
    this.sources[id] = source;
  }

  addLayer(layer: Record<string, unknown>) {
    this.layers.push(layer);
  }

  on(type: string, handler: Handler) {
    (this.handlers[type] ??= []).push(handler);
    return this;
  }

  once(type: string, handler: Handler) {
    return this.on(type, handler);
  }

  getPitch() {
    return this.pitch;
  }

  remove() {
    this.removed = true;
  }

  emit(type: string, event?: unknown) {
    for (const handler of this.handlers[type] ?? []) handler(event);
  }
}

export class FakeMarker {
  static instances: FakeMarker[] = [];
  readonly options: unknown;
  lngLat: unknown;
  map: FakeMap | null = null;

  constructor(options: unknown) {
    this.options = options;
    FakeMarker.instances.push(this);
  }

  setLngLat(lngLat: unknown) {
    this.lngLat = lngLat;
    return this;
  }

  addTo(map: FakeMap) {
    this.map = map;
    return this;
  }
}

export class FakeNavigationControl {
  readonly options: unknown;

  constructor(options?: unknown) {
    this.options = options;
  }
}

export class FakeFullscreenControl {
  readonly options: unknown;

  constructor(options?: unknown) {
    this.options = options;
  }
}

export function fakeMapLibre(): MapLibre {
  FakeMap.instances = [];
  FakeMarker.instances = [];
  return { Map: FakeMap, Marker: FakeMarker, NavigationControl: FakeNavigationControl, FullscreenControl: FakeFullscreenControl } as unknown as MapLibre;
}
