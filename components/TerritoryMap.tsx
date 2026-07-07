'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import 'mapbox-gl/dist/mapbox-gl.css';
import { Toaster } from 'sonner';

// Hooks
import {
  useMapInit,
  useFlightTracking,
  useShipTracking,
  useNotifications,
  useGeoJSON,
} from './TerritoryMap/hooks';

// Components
import { MapControls, DataDrawer } from './TerritoryMap/components';

const TerritoryMap = () => {
  const mapContainer = useRef<HTMLDivElement | null>(null);
  const indonesiaCenter: [number, number] = [118, -2];

  // UI State
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isFlightEnabled, setIsFlightEnabled] = useState(false);
  const [isShipEnabled, setIsShipEnabled] = useState(false);
  const [flightSearch, setFlightSearch] = useState('');
  const [shipSearch, setShipSearch] = useState('');
  const [showConservationLayer, setShowConservationLayer] = useState(true);
  const [isLayerControlOpen, setIsLayerControlOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isZoneListCollapsed, setIsZoneListCollapsed] = useState(false);
  const [zones, setZones] = useState<Array<{ name: string; bbox: [number, number, number, number] }>>([]);

  // Initialize Map
  const { mapRef, isMapLoading, error: mapError } = useMapInit({
    mapContainer,
    indonesiaCenter,
    showConservationLayer,
    onZonesLoaded: setZones,
  });

  // Notifications
  const { notifications, addNotification, markAllAsRead, simulateWarning } = useNotifications({ zones });

  // Flight Tracking
  const {
    flightData,
    isLoading: isFlightLoading,
    error: flightError,
    flightMarkersRef,
  } = useFlightTracking({
    mapRef,
    isFlightEnabled,
  });

  // Ship Tracking
  const { shipData, isMaritimeLoading, shipMarkersRef } = useShipTracking({
    mapRef,
    isShipEnabled,
    onWarning: addNotification,
  });

  // GeoJSON Upload
  const {
    customGeoJSON,
    uploadedFiles,
    fileInputRef,
    handleFileUpload,
    toggleFileVisibility,
  } = useGeoJSON({
    mapRef,
    showConservationLayer,
    onNotification: addNotification,
  });

  // Update layer visibility when showConservationLayer changes
  useEffect(() => {
    if (!mapRef.current) return;

    const map = mapRef.current;
    if (map.getLayer('konservasi-layer')) {
      map.setLayoutProperty(
        'konservasi-layer',
        'visibility',
        showConservationLayer ? 'visible' : 'none'
      );
    }
    if (customGeoJSON && map.getLayer('custom-geojson-layer')) {
      map.setLayoutProperty(
        'custom-geojson-layer',
        'visibility',
        showConservationLayer ? 'visible' : 'none'
      );
    }
    if (customGeoJSON && map.getLayer('custom-geojson-points')) {
      map.setLayoutProperty(
        'custom-geojson-points',
        'visibility',
        showConservationLayer ? 'visible' : 'none'
      );
    }
  }, [showConservationLayer, customGeoJSON, mapRef]);

  const toggleConservationLayer = useCallback(() => {
    setShowConservationLayer((prev) => !prev);
  }, []);

  const flyToZone = useCallback(
    (bbox: [number, number, number, number]) => {
      if (!mapRef.current) return;

      mapRef.current.fitBounds(
        [
          [bbox[0], bbox[1]], // Southwest coordinates
          [bbox[2], bbox[3]], // Northeast coordinates
        ],
        {
          padding: 50,
          duration: 2000,
          essential: true,
        }
      );
    },
    [mapRef]
  );

  const error = mapError || flightError;

  return (
    <div className="relative h-screen w-full">
      {/* Map Loading Indicator */}
      {isMapLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-900 bg-opacity-70 z-30">
          <div className="text-center">
            <div className="inline-block w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full animate-spin mb-2"></div>
            <p className="text-white">Initializing Map...</p>
          </div>
        </div>
      )}

      {/* Error Display */}
      {error && !isMapLoading && (
        <div className="absolute top-4 left-1/2 transform -translate-x-1/2 bg-red-600 text-white px-4 py-2 rounded z-40">
          {error}
        </div>
      )}

      {/* Map Container */}
      <div
        ref={mapContainer}
        className="absolute top-0 left-0 right-0 bottom-0 w-full h-full z-10"
        style={{ minHeight: '100vh' }}
      />

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".geojson,.json"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* Controls */}
      <MapControls
        isNotificationOpen={isNotificationOpen}
        notifications={notifications}
        mapRef={mapRef}
        onNotificationToggle={() => setIsNotificationOpen(!isNotificationOpen)}
        onMarkAllRead={markAllAsRead}
        isLayerControlOpen={isLayerControlOpen}
        showConservationLayer={showConservationLayer}
        uploadedFiles={uploadedFiles}
        zones={zones}
        isZoneListCollapsed={isZoneListCollapsed}
        onLayerControlToggle={() => setIsLayerControlOpen(!isLayerControlOpen)}
        onToggleConservationLayer={toggleConservationLayer}
        onToggleFileVisibility={toggleFileVisibility}
        onToggleZoneList={() => setIsZoneListCollapsed(!isZoneListCollapsed)}
        onZoneClick={flyToZone}
        onUploadClick={() => fileInputRef.current?.click()}
        isDrawerOpen={isDrawerOpen}
        onDrawerToggle={() => setIsDrawerOpen(!isDrawerOpen)}
      />

      {/* Data Drawer */}
      <DataDrawer
        isOpen={isDrawerOpen}
        isLoading={isFlightLoading}
        isMaritimeLoading={isMaritimeLoading}
        error={error}
        isFlightEnabled={isFlightEnabled}
        isShipEnabled={isShipEnabled}
        flightData={flightData}
        shipData={shipData}
        flightSearch={flightSearch}
        shipSearch={shipSearch}
        mapRef={mapRef}
        flightMarkersRef={flightMarkersRef}
        shipMarkersRef={shipMarkersRef}
        onClose={() => setIsDrawerOpen(false)}
        onToggleFlight={() => setIsFlightEnabled(!isFlightEnabled)}
        onToggleShip={() => setIsShipEnabled(!isShipEnabled)}
        onFlightSearchChange={setFlightSearch}
        onShipSearchChange={setShipSearch}
        onSimulateWarning={simulateWarning}
      />

      <Toaster position="top-center" expand={true} richColors />
    </div>
  );
};

export default TerritoryMap;
