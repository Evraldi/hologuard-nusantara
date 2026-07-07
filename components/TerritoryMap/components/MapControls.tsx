import { MutableRefObject } from 'react';
import mapboxgl from 'mapbox-gl';
import { NotificationPanel } from './NotificationPanel';
import { LayerControl } from './LayerControl';
import { Notification } from '../hooks';

interface MapControlsProps {
  // Notification props
  isNotificationOpen: boolean;
  notifications: Notification[];
  mapRef: MutableRefObject<mapboxgl.Map | null>;
  onNotificationToggle: () => void;
  onMarkAllRead: () => void;

  // Layer control props
  isLayerControlOpen: boolean;
  showConservationLayer: boolean;
  uploadedFiles: Array<{ name: string; featureCount: number; visible: boolean }>;
  zones: Array<{ name: string; bbox: [number, number, number, number] }>;
  isZoneListCollapsed: boolean;
  onLayerControlToggle: () => void;
  onToggleConservationLayer: () => void;
  onToggleFileVisibility: (index: number) => void;
  onToggleZoneList: () => void;
  onZoneClick: (bbox: [number, number, number, number]) => void;

  // Upload & Drawer controls
  onUploadClick: () => void;
  isDrawerOpen: boolean;
  onDrawerToggle: () => void;
}

export const MapControls = ({
  isNotificationOpen,
  notifications,
  mapRef,
  onNotificationToggle,
  onMarkAllRead,
  isLayerControlOpen,
  showConservationLayer,
  uploadedFiles,
  zones,
  isZoneListCollapsed,
  onLayerControlToggle,
  onToggleConservationLayer,
  onToggleFileVisibility,
  onToggleZoneList,
  onZoneClick,
  onUploadClick,
  isDrawerOpen,
  onDrawerToggle,
}: MapControlsProps) => {
  return (
    <div className="absolute top-4 right-4 z-20 flex gap-2">
      {/* Notification Button */}
      <NotificationPanel
        isOpen={isNotificationOpen}
        notifications={notifications}
        mapRef={mapRef}
        onToggle={onNotificationToggle}
        onMarkAllRead={onMarkAllRead}
      />

      {/* Upload GeoJSON Button */}
      <button
        onClick={onUploadClick}
        className="p-2 bg-purple-600 bg-opacity-80 rounded-full text-white hover:bg-purple-700 transition-colors"
        title="Upload GeoJSON for Testing"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="w-5 h-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
          />
        </svg>
      </button>

      {/* Layer Control Button */}
      <LayerControl
        isOpen={isLayerControlOpen}
        showConservationLayer={showConservationLayer}
        uploadedFiles={uploadedFiles}
        zones={zones}
        isZoneListCollapsed={isZoneListCollapsed}
        onToggle={onLayerControlToggle}
        onToggleConservationLayer={onToggleConservationLayer}
        onToggleFileVisibility={onToggleFileVisibility}
        onToggleZoneList={onToggleZoneList}
        onZoneClick={onZoneClick}
        onUploadClick={onUploadClick}
      />

      {/* Toggle Sidebar Button */}
      <button
        onClick={onDrawerToggle}
        className="bg-white p-2 rounded-lg shadow-md hover:bg-gray-100 transition-colors"
        title={isDrawerOpen ? 'Sembunyikan Sidebar' : 'Tampilkan Sidebar'}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="h-6 w-6 text-gray-700"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d={isDrawerOpen ? 'M6 18L18 6M6 6l12 12' : 'M4 6h16M4 12h16M4 18h16'}
          />
        </svg>
      </button>
    </div>
  );
};
