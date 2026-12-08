import type { CameraPlan, GeoPoint } from './location-geometry';

export type Map3DMode = 'HYBRID' | 'SATELLITE' | 'ROADMAP';

interface CameraOptions extends Partial<CameraPlan> {
  altitudeMode?: 'ABSOLUTE' | 'RELATIVE_TO_GROUND';
}

export interface Map3DElement extends HTMLElement {
  center: CameraPlan['center'] | null;
  range: number | null;
  tilt: number | null;
  heading: number | null;
  mode: Map3DMode | null;
  flyCameraTo(options: { endCamera: CameraOptions; durationMillis?: number }): void;
  flyCameraAround(options: { camera: CameraOptions; durationMillis?: number; repeatCount?: number }): void;
  stopCameraAnimation(): void;
}

interface Map3DElementOptions extends Partial<CameraPlan> {
  mode: Map3DMode;
  description?: string;
  language?: string;
  gestureHandling?: 'AUTO' | 'COOPERATIVE' | 'GREEDY';
}

interface Polygon3DElementOptions {
  path: GeoPoint[];
  altitudeMode?: 'CLAMP_TO_GROUND';
  fillColor?: string;
  strokeColor?: string;
  strokeWidth?: number;
  drawsOccludedSegments?: boolean;
}

interface Marker3DElementOptions {
  position: GeoPoint & { altitude?: number };
  altitudeMode?: 'CLAMP_TO_GROUND' | 'RELATIVE_TO_GROUND';
  extruded?: boolean;
  label?: string;
}

export interface Maps3DLibrary {
  Map3DElement: new (options: Map3DElementOptions) => Map3DElement;
  Polygon3DElement: new (options: Polygon3DElementOptions) => HTMLElement;
  Marker3DElement: new (options: Marker3DElementOptions) => HTMLElement;
}

export interface StreetMapOptions {
  center: GeoPoint;
  zoom: number;
  mapId: string;
  gestureHandling: 'cooperative' | 'greedy' | 'none' | 'auto';
  clickableIcons: boolean;
  mapTypeControl: boolean;
  streetViewControl: boolean;
  fullscreenControl: boolean;
}

interface CircleOptions {
  map: unknown;
  center: GeoPoint;
  radius: number;
  strokeColor: string;
  strokeOpacity: number;
  strokeWeight: number;
  fillColor: string;
  fillOpacity: number;
  clickable: boolean;
}

interface AdvancedMarkerOptions {
  map: unknown;
  position: GeoPoint;
  title: string;
}

export interface StreetMapLibrary {
  Map: new (element: HTMLElement, options: StreetMapOptions) => unknown;
  Circle: new (options: CircleOptions) => unknown;
  AdvancedMarkerElement: new (options: AdvancedMarkerOptions) => unknown;
}
