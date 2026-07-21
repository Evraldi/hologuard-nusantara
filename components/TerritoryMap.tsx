'use client'

import { useState, useEffect, useRef, useCallback } from 'react';
import mapboxgl, { Map } from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { FiLayers, FiBell } from 'react-icons/fi';
import type {
  Flight, FlightData, Ship, ShipData,
  FlightMarker, ShipMarker,
} from './TerritoryMap/types';
import { getShipTypeInfo } from '../utils/shipTypes';
import {
  createAirplaneIcon,
  updateAirplaneIcon,
  createShipIcon,
  updateShipIcon,
  createPopupHTML,
  createShipPopupHTML,
} from './TerritoryMap/markerUtils';

type TerritoryNotification = {
  id: string;
  message: string;
  timestamp: Date;
  read: boolean;
  lat?: number;
  lon?: number;
  shipName?: string;
  zoneName?: string;
  shipId?: string;
};

const TerritoryMap = () => {

  const mapContainer = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const flightMarkersRef = useRef<globalThis.Map<number, FlightMarker>>(new globalThis.Map<number, FlightMarker>());
  const shipMarkersRef = useRef<globalThis.Map<number | string, ShipMarker>>(new globalThis.Map<number | string, ShipMarker>());
  const shipsStateRef = useRef<globalThis.Map<string, Ship>>(
    new globalThis.Map<string, Ship>()
  );
  const maritimeEventSourceRef = useRef<EventSource | null>(null);
  const [flightData, setFlightData] = useState<FlightData | null>(null);
  const [shipData, setShipData] = useState<ShipData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isMaritimeLoading, setIsMaritimeLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isMapLoading, setIsMapLoading] = useState(true);
  const [isFlightEnabled, setIsFlightEnabled] = useState(false);
  const [isShipEnabled, setIsShipEnabled] = useState(false);
  const [flightSearch, setFlightSearch] = useState('');
  const [shipSearch, setShipSearch] = useState('');
  const [showConservationLayer, setShowConservationLayer] = useState(true);
  const [isLayerControlOpen, setIsLayerControlOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
    const [notifications, setNotifications] = useState<TerritoryNotification[]>([]);

  const [zones, setZones] = useState<Array<{ name: string, bbox: [number, number, number, number] }>>([]);
  const [customGeoJSON, setCustomGeoJSON] = useState<any>(null);
    const [uploadedFiles, setUploadedFiles] = useState<Array<{ name: string; featureCount: number; visible: boolean; bbox: [number, number, number, number] | null }>>([]);

    const [isZoneListCollapsed, setIsZoneListCollapsed] = useState(false);
  const [mockZoneIndex, setMockZoneIndex] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const refreshIntervalRef = useRef<NodeJS.Timeout | null>(null);

    const indonesiaCenter: [number, number] = [118, -2];

  const persistNotification = useCallback(async (message: string, timestamp = new Date(), read = false) => {
    try {
      await fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, timestamp: timestamp.toISOString(), read }),
      });
    } catch (error) {
      console.error('Failed to persist notification:', error);
    }
  }, []);


  const updateFlightMarkers = (map: mapboxgl.Map, flights: Flight[], removeMissing: boolean = true) => {
    try {
      const existingFlightIds = new Set(flightMarkersRef.current.keys());
      const currentFlightIds = new Set(flights.map(f => f.flightid));

      if (removeMissing) {
        existingFlightIds.forEach((flightId) => {
          const id = flightId as number;
          if (!currentFlightIds.has(id)) {
            const flightMarker = flightMarkersRef.current.get(id);
            if (flightMarker) {
              flightMarker.marker.remove();
              if (flightMarker.labelMarker) {
                flightMarker.labelMarker.remove();
              }
              flightMarkersRef.current.delete(id);
            }
          }
        });
      }

      flights.forEach((flight) => {
        try {
          if (flight.lat === null || flight.lat === undefined || flight.lon === null || flight.lon === undefined) {
            console.warn('Skipping flight with invalid coordinates:', flight);
            return;
          }

          const existingMarker = flightMarkersRef.current.get(flight.flightid);

          if (existingMarker) {
            const newPosition: [number, number] = [flight.lon, flight.lat];

            existingMarker.marker.setLngLat(newPosition);

            // Use the smoother update function
            updateAirplaneIcon(existingMarker.element, flight.status, flight.track);

            const popup = new mapboxgl.Popup({ offset: 25 }).setHTML(createPopupHTML(flight));
            existingMarker.marker.setPopup(popup);

            if (existingMarker.labelMarker) {
              existingMarker.labelMarker.setLngLat(newPosition);
            }
          } else {
            const el = createAirplaneIcon(flight.callsign, flight.status, flight.track);
            const popup = new mapboxgl.Popup({ offset: 25 }).setHTML(createPopupHTML(flight));

            const flightMarker = new mapboxgl.Marker(el)
              .setLngLat([flight.lon, flight.lat])
              .setPopup(popup)
              .addTo(map);

            let labelMarker: mapboxgl.Marker | undefined;
            let labelElement: HTMLElement | undefined;

            flightMarkersRef.current.set(flight.flightid, {
              marker: flightMarker,
              labelMarker,
              element: el,
              labelElement
            });
          }
        } catch (error) {
          console.error(`Error updating flight marker for ${flight.callsign}:`, error);
        }
      });

      console.log(`Updated ${flights.length} flight markers (${flightMarkersRef.current.size} total)`);
    } catch (error) {
      console.error("Error updating flight markers:", error);
    }
  };

  const updateShipMarkers = (map: mapboxgl.Map, ships: Ship[], removeMissing: boolean = false) => {
    try {
      const existingShipIds = new Set(shipMarkersRef.current.keys());
      const currentShipIds = new Set(ships.map(s => String(s.mmsi || s.imo || s.uuid || `${s.lat}-${s.lon}`)));

      if (removeMissing) {
        existingShipIds.forEach((shipId) => {
          const idStr = String(shipId);
          if (!currentShipIds.has(idStr)) {
            const shipMarker = shipMarkersRef.current.get(idStr);
            if (shipMarker) {
              shipMarker.marker.remove();
              if (shipMarker.labelMarker) {
                shipMarker.labelMarker.remove();
              }
              shipMarkersRef.current.delete(idStr);
            }
          }
        });
      }

      ships.forEach((ship) => {
        try {
          if (ship.lat === undefined || ship.lat === null || ship.lon === undefined || ship.lon === null) {
            console.warn('Ship missing coordinates:', ship);
            return;
          }

          const shipId = String(ship.uuid || ship.mmsi || ship.imo || `${ship.lat}-${ship.lon}`);
          const shipName = ship.name || ship.name_ais || 'Ship';
          const existingMarker = shipMarkersRef.current.get(shipId);

          if (existingMarker) {
            const newPosition: [number, number] = [ship.lon, ship.lat];
            existingMarker.marker.setLngLat(newPosition);
            if (ship.heading !== undefined) {
              // Use the smoother update function
              updateShipIcon(existingMarker.element, ship.heading || 0);
            }
            const popup = new mapboxgl.Popup({ offset: 25 }).setHTML(createShipPopupHTML(ship));
            existingMarker.marker.setPopup(popup);
            if (existingMarker.labelMarker) {
              existingMarker.labelMarker.setLngLat(newPosition);
            }
          } else {
            const el = createShipIcon(shipName, ship.heading || 0);
            const popup = new mapboxgl.Popup({ offset: 25 }).setHTML(createShipPopupHTML(ship));

            const shipMarker = new mapboxgl.Marker(el)
              .setLngLat([ship.lon, ship.lat])
              .setPopup(popup)
              .addTo(map);

            let labelMarker: mapboxgl.Marker | undefined;
            let labelElement: HTMLElement | undefined;

            shipMarkersRef.current.set(shipId, {
              marker: shipMarker,
              labelMarker,
              element: el,
              labelElement
            });
          }
        } catch (error) {
          console.error(`Error updating ship marker:`, error);
        }
      });

      console.log(`Updated ${ships.length} ship markers (${shipMarkersRef.current.size} total)`);
    } catch (error) {
      console.error("Error updating ship markers:", error);
    }
  };

    useEffect(() => {
    const loadNotifications = async () => {
      try {
        const response = await fetch('/api/notifications');
        if (!response.ok) return;
        const data = await response.json();
        if (Array.isArray(data.notifications)) {
          setNotifications(
            data.notifications.map((n: any) => ({
              id: String(n.id),
              message: n.message,
              timestamp: new Date(n.timestamp),
              read: Boolean(n.read),
            }))
          );
        }
      } catch (error) {
        console.error('Failed to load notifications:', error);
      }
    };

    void loadNotifications();

    const fetchTokenAndInitMap = async () => {

      try {
        setIsMapLoading(true);

        const response = await fetch('/api/mapbox-token');
        if (!response.ok) {
          throw new Error('Failed to fetch Mapbox token');
        }
        const { token } = await response.json();
        mapboxgl.accessToken = token;

        if (mapContainer.current) {
          const map = new mapboxgl.Map({
            container: mapContainer.current,
            style: 'mapbox://styles/mapbox/streets-v12',
            center: indonesiaCenter,
            zoom: 5,
            pitch: 0,
            bearing: 0,
            antialias: true,
          });

          mapRef.current = map;

          map.on('load', () => {
            console.log('Map loaded successfully');

            // Add conservation zone source and layer
            map.addSource('konservasi', {
              type: 'geojson',
              data: '/merged_konservasi.geojson',  // File is in the public directory
              generateId: true
            });

            console.log('Adding conservation zone layer...');

            // Load and parse the GeoJSON to get zone information
            fetch('/merged_konservasi.geojson')
              .then(response => response.json())
              .then(data => {
                if (data.features) {
                  const zoneList = data.features.map((feature: any) => ({
                    name: feature.properties?.nama_zona || 'Unnamed Zone',
                    bbox: feature.bbox || [
                      feature.bbox?.[0] || feature.geometry.coordinates[0][0][0],
                      feature.bbox?.[1] || feature.geometry.coordinates[0][0][1],
                      feature.bbox?.[2] || feature.geometry.coordinates[0][2]?.[0] || feature.geometry.coordinates[0][0][0],
                      feature.bbox?.[3] || feature.geometry.coordinates[0][2]?.[1] || feature.geometry.coordinates[0][0][1]
                    ]
                  }));
                  setZones(zoneList);
                }
              })
              .catch(error => console.error('Error loading zone data:', error));

            map.addLayer({
              id: 'konservasi-layer',
              type: 'fill',
              source: 'konservasi',
              layout: {},
              paint: {
                'fill-color': '#4CAF50',
                'fill-opacity': 0.3,
                'fill-outline-color': '#2E7D32'
              }
            });

            // Add hover effect
            const popup = new mapboxgl.Popup({
              closeButton: false,
              closeOnClick: false,
              className: 'custom-popup' // Menambahkan class untuk styling
            });

            map.on('mousemove', 'konservasi-layer', (e) => {
              if (e.features && e.features.length > 0) {
                const feature = e.features[0];
                const coordinates = e.lngLat;
                const namaZona = feature.properties?.nama_zona || 'Zona Konservasi';

                // Update popup position and content
                popup
                  .setLngLat(coordinates)
                  .setHTML(`
                    <div class="bg-white p-2 rounded shadow-md">
                      <div class="text-sm font-medium text-gray-800">${namaZona}</div>
                    </div>
                  `)
                  .addTo(map);

                map.getCanvas().style.cursor = 'pointer';
              }
            });

            map.on('mouseleave', 'konservasi-layer', () => {
              popup.remove();
              map.getCanvas().style.cursor = '';
            });

            // Set initial layer visibility
            if (!showConservationLayer) {
              map.setLayoutProperty('konservasi-layer', 'visibility', 'none');
            }

            setIsMapLoading(false);
            // fetchFlightData(); - Removed auto-fetch as requested
          });

          map.on('style.load', () => {
            console.log('Map style loaded');
            map.resize();
          });

          map.on('error', (e) => {
            console.error('Mapbox error details:', {
              error: e.error,
              message: e.error?.message,
              type: e.type,
              sourceId: (e as any).sourceId,
              url: (e as any).url
            });
            const errorMessage = e.error?.message || 'Unknown map error';
            setError(`Map error: ${errorMessage}`);
            setIsMapLoading(false);
          });
        }
      } catch (err) {
        console.error('Error initializing map:', err);
        setError('Failed to initialize map');
        setIsMapLoading(false);
      }
    };

    fetchTokenAndInitMap();

    return () => {
      flightMarkersRef.current.forEach((flightMarker: FlightMarker) => {
        flightMarker.marker.remove();
        if (flightMarker.labelMarker) {
          flightMarker.labelMarker.remove();
        }
      });
      flightMarkersRef.current.clear();

      shipMarkersRef.current.forEach((shipMarker: ShipMarker) => {
        shipMarker.marker.remove();
        if (shipMarker.labelMarker) {
          shipMarker.labelMarker.remove();
        }
      });
      shipMarkersRef.current.clear();


      if (refreshIntervalRef.current) {
        clearInterval(refreshIntervalRef.current);
      }

      mapRef.current?.remove();
    };
  }, []);

  const fetchFlightData = useCallback(async (silent: boolean = false) => {
    if (!silent) {
      setIsLoading(true);
    }
    setError(null);
    try {
      console.log('Fetching flight data...');
      const response = await fetch('/api/flight-radar');
      if (!response.ok) {
        throw new Error(`API responded with status: ${response.status}`);
      }
      const data = await response.json();
      console.log('Flight data received:', data);

      const flights = data.flightsList || data.flights || data.data?.flightsList || data.data?.flights || [];

      if (flights.length === 0) {
        console.warn('No flights found in response:', data);
      }

      setFlightData({ flightsList: flights });
      setIsDrawerOpen(true);

      if (mapRef.current && flights.length > 0) {
        console.log(`Updating ${flights.length} flights on map`);
        updateFlightMarkers(mapRef.current, flights);
      } else if (mapRef.current) {
        console.warn('Map is ready but no flights to display');
      }
    } catch (error) {
      console.error("Error fetching flight data:", error);
      setError(error instanceof Error ? error.message : "Failed to fetch flight data");
    } finally {
      if (!silent) {
        setIsLoading(false);
      }
    }
  }, []);

  // Effect to manage flight data when enabled/disabled
  useEffect(() => {
    if (isFlightEnabled) {
      fetchFlightData();
    } else {
      // Clear flight markers when disabled
      flightMarkersRef.current.forEach((flightMarker) => {
        flightMarker.marker.remove();
        if (flightMarker.labelMarker) {
          flightMarker.labelMarker.remove();
        }
      });
      flightMarkersRef.current.clear();
      setFlightData(null);
    }
  }, [isFlightEnabled, fetchFlightData]);

  // Effect to manage ship data (maritime SSE) when enabled/disabled
  useEffect(() => {
    if (!isShipEnabled || !mapRef.current) {
      if (maritimeEventSourceRef.current) {
        maritimeEventSourceRef.current.close();
        maritimeEventSourceRef.current = null;
      }
      
      // Clear ship markers when disabled
      shipMarkersRef.current.forEach((shipMarker) => {
        shipMarker.marker.remove();
        if (shipMarker.labelMarker) {
          shipMarker.labelMarker.remove();
        }
      });
      shipMarkersRef.current.clear();
      shipsStateRef.current.clear();
      setShipData(null);
      
      return;
    }

    if (maritimeEventSourceRef.current) {
      return;
    }

    setIsMaritimeLoading(true);

    const params = new URLSearchParams({
      south: '-11',
      west: '95',
      north: '6',
      east: '141',
    });

    const es = new EventSource(`/api/maritime?${params.toString()}`);
    maritimeEventSourceRef.current = es;

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);

        // Handle custom warning events
        if (data.type === 'warning') {
                    setNotifications(prev => {
            const next = [{
              id: Date.now().toString(),
              message: data.message,
              timestamp: new Date(data.data?.timestamp || Date.now()),
              read: false
            }, ...prev];
            void persistNotification(data.message, new Date(data.data?.timestamp || Date.now()), false);
            return next;
          });

          return;
        }

        if (!data || data.type === 'info' || data.type === 'error') {
          return;
        }

        const messageType = data.MessageType || data.messageType;
        const meta = data.MetaData || data.Metadata || {};

        if (messageType === 'PositionReport') {
          const position = data.Message?.PositionReport || data.Message?.positionReport;
          if (!position) {
            return;
          }

          const latitude = meta.latitude ?? meta.Latitude ?? position.Latitude;
          const longitude = meta.longitude ?? meta.Longitude ?? position.Longitude;
          if (latitude == null || longitude == null) {
            return;
          }

          const mmsiValue = meta.MMSI ?? position.UserID;
          if (mmsiValue == null) {
            return;
          }

          const mmsi = String(mmsiValue);
          const shipId = mmsi;

          const existing = shipsStateRef.current.get(shipId) || {};

          const ship: Ship = {
            ...existing,
            mmsi,
            lat: latitude,
            lon: longitude,
            speed: position.Sog,
            course: position.Cog,
            heading: position.TrueHeading,
            nav_status_code: position.NavigationalStatus,
            name: existing.name || meta.ShipName || meta.Name,
            callsign: existing.callsign || meta.CallSign,
            time_utc: meta.time_utc || (existing as Ship).time_utc,
          };

          if (mmsi === '352005564') {
            console.log('AIS DEBUG MMSI 352005564 (PositionReport)', {
              raw: data,
              meta,
              position,
              mappedShip: ship,
            });
          }

          shipsStateRef.current.set(shipId, ship);

          const shipsArray = Array.from(shipsStateRef.current.values());
          const shipsWithCoords = shipsArray.filter(
            (s) => s.lat != null && s.lon != null,
          ) as Ship[];

          setShipData({ ships: shipsWithCoords });

          if (mapRef.current && shipsWithCoords.length > 0) {
            updateShipMarkers(mapRef.current, shipsWithCoords);
          }

          return;
        }

        if (messageType === 'ShipStaticData') {
          const staticMsg = data.Message?.ShipStaticData || data.Message?.shipStaticData;
          if (!staticMsg) {
            return;
          }

          const mmsiValue = meta.MMSI ?? staticMsg.UserID;
          if (mmsiValue == null) {
            return;
          }

          const mmsi = String(mmsiValue);
          const shipId = mmsi;

          const existing = shipsStateRef.current.get(shipId) || {};

          const ship: Ship = {
            ...existing,
            mmsi,
            imo: staticMsg.ImoNumber ?? existing.imo,
            callsign: staticMsg.CallSign || existing.callsign,
            name: staticMsg.Name || existing.name,
            type_code: staticMsg.Type ?? existing.type_code,
            type: getShipTypeInfo(staticMsg.Type ?? 0).description,
            type_specific: staticMsg.Type ? getShipTypeInfo(staticMsg.Type).description : existing.type_specific,
            destination: staticMsg.Destination || existing.destination,
            draught: staticMsg.MaximumStaticDraught ?? existing.draught,
          };

          if (mmsi === '352005564') {
            console.log('AIS DEBUG MMSI 352005564 (ShipStaticData)', {
              raw: data,
              meta,
              staticMsg,
              mappedShip: ship,
            });
          }

          shipsStateRef.current.set(shipId, ship);

          const shipsArray = Array.from(shipsStateRef.current.values());

          const shipsWithCoords = shipsArray.filter(
            (s) => s.lat != null && s.lon != null,
          ) as Ship[];

          setShipData({ ships: shipsWithCoords });

          if (mapRef.current && shipsWithCoords.length > 0) {
            updateShipMarkers(mapRef.current, shipsWithCoords);
          }

          return;
        }
      } catch (err) {
        console.error('Error parsing AIS SSE message:', err);
      }
    };

    es.onerror = (event) => {
      console.error('AIS SSE error event', {
        type: event.type,
        readyState: es.readyState,
      });
      setIsMaritimeLoading(false);
      es.close();
      maritimeEventSourceRef.current = null;
    };

    es.onopen = () => {
      console.log('AIS SSE connection opened');
      setIsMaritimeLoading(false);
    };

    return () => {
      if (maritimeEventSourceRef.current) {
        maritimeEventSourceRef.current.close();
        maritimeEventSourceRef.current = null;
      }
    };
  }, [isShipEnabled]);

  const refreshFlightData = () => {
    fetchFlightData(false);
  };

  const toggleConservationLayer = useCallback(() => {
    setShowConservationLayer(prev => !prev);
  }, []);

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
  }, [showConservationLayer, customGeoJSON]);

  const handleFileUpload = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const geojson = JSON.parse(e.target?.result as string);
        setCustomGeoJSON(geojson);

        if (!mapRef.current) return;
        const map = mapRef.current;

        // Remove existing custom layer if any
        if (map.getLayer('custom-geojson-layer')) {
          map.removeLayer('custom-geojson-layer');
        }
        if (map.getLayer('custom-geojson-points')) {
          map.removeLayer('custom-geojson-points');
        }
        if (map.getSource('custom-geojson')) {
          map.removeSource('custom-geojson');
        }

        // Add new source
        map.addSource('custom-geojson', {
          type: 'geojson',
          data: geojson,
          generateId: true
        });

        // Determine if we have polygons or points
        const hasPolygons = geojson.features?.some((f: any) =>
          f.geometry.type === 'Polygon' || f.geometry.type === 'MultiPolygon'
        );
        const hasPoints = geojson.features?.some((f: any) =>
          f.geometry.type === 'Point' || f.geometry.type === 'MultiPoint'
        );

        // Add polygon layer if we have polygons
        if (hasPolygons) {
          map.addLayer({
            id: 'custom-geojson-layer',
            type: 'fill',
            source: 'custom-geojson',
            filter: ['in', ['geometry-type'], ['literal', ['Polygon', 'MultiPolygon']]],
            layout: {
              visibility: showConservationLayer ? 'visible' : 'none'
            },
            paint: {
              'fill-color': '#FF6B6B',
              'fill-opacity': 0.4,
              'fill-outline-color': '#C92A2A'
            }
          });
        }

        // Add point layer if we have points
        if (hasPoints) {
          map.addLayer({
            id: 'custom-geojson-points',
            type: 'circle',
            source: 'custom-geojson',
            filter: ['in', ['geometry-type'], ['literal', ['Point', 'MultiPoint']]],
            layout: {
              visibility: showConservationLayer ? 'visible' : 'none'
            },
            paint: {
              'circle-radius': 6,
              'circle-color': '#FF6B6B',
              'circle-opacity': 0.8,
              'circle-stroke-width': 2,
              'circle-stroke-color': '#C92A2A'
            }
          });

          // Add hover popup for points
          const popup = new mapboxgl.Popup({
            closeButton: false,
            closeOnClick: false
          });

          map.on('mouseenter', 'custom-geojson-points', (e) => {
            if (e.features && e.features.length > 0) {
              const feature = e.features[0];
              const coordinates = (feature.geometry as any).coordinates.slice();
              const properties = feature.properties || {};

              const html = `
                <div class="bg-white p-2 rounded shadow-md">
                  <div class="text-sm font-medium text-gray-800">${properties.nama_zona || properties.name || 'Point'}</div>
                  ${properties.mmsi ? `<div class="text-xs text-gray-600">MMSI: ${properties.mmsi}</div>` : ''}
                  ${properties.date ? `<div class="text-xs text-gray-600">Date: ${properties.date}</div>` : ''}
                </div>
              `;

              popup.setLngLat(coordinates).setHTML(html).addTo(map);
              map.getCanvas().style.cursor = 'pointer';
            }
          });

          map.on('mouseleave', 'custom-geojson-points', () => {
            popup.remove();
            map.getCanvas().style.cursor = '';
          });
        }

        // Calculate bounding box for all features
        const calculateBBox = (features: any[]) => {
          let minLon = Infinity, minLat = Infinity;
          let maxLon = -Infinity, maxLat = -Infinity;

          features.forEach((feature: any) => {
            const geom = feature.geometry;

            const processCoords = (coords: any) => {
              if (typeof coords[0] === 'number') {
                // Single coordinate pair [lon, lat]
                minLon = Math.min(minLon, coords[0]);
                maxLon = Math.max(maxLon, coords[0]);
                minLat = Math.min(minLat, coords[1]);
                maxLat = Math.max(maxLat, coords[1]);
              } else {
                // Array of coordinates
                coords.forEach(processCoords);
              }
            };

            if (geom && geom.coordinates) {
              processCoords(geom.coordinates);
            }
          });

          return [minLon, minLat, maxLon, maxLat];
        };

        // Extract zones from uploaded GeoJSON
        if (geojson.features) {
          const bbox = calculateBBox(geojson.features);

          // Fit map to uploaded GeoJSON bounds
          if (bbox[0] !== Infinity && bbox[1] !== Infinity) {
            map.fitBounds([
              [bbox[0], bbox[1]],
              [bbox[2], bbox[3]]
            ], {
              padding: 50,
              duration: 1500
            });
          }
        }

                const featureCount = geojson.features?.length || 0;
        const geometryTypes = [...new Set(geojson.features?.map((f: any) => f.geometry.type) || [])].join(', ');

        const bboxForUploaded = geojson.features?.length ? calculateBBox(geojson.features) : null;

        // Add to uploaded files list
        setUploadedFiles(prev => [{
          name: file.name,
          featureCount,
          visible: true,
          bbox: bboxForUploaded
        }, ...prev]);


                setNotifications(prev => [{
          id: Date.now().toString(),
          message: `✅ GeoJSON uploaded: ${file.name} (${featureCount} features: ${geometryTypes})`,
          timestamp: new Date(),
          read: false
        }, ...prev]);


      } catch (error) {
        console.error('Error parsing GeoJSON:', error);
        setNotifications(prev => [{
          id: Date.now().toString(),
          message: `❌ Error parsing GeoJSON file: ${error instanceof Error ? error.message : 'Invalid format'}`,
          timestamp: new Date(),
          read: false
        }, ...prev]);
      }
    };
    reader.readAsText(file);

    // Reset input so same file can be uploaded again
    event.target.value = '';
  }, [showConservationLayer]);

    const flyToZone = useCallback((bbox: [number, number, number, number]) => {
    if (!mapRef.current) return;

    mapRef.current.fitBounds([
      [bbox[0], bbox[1]],
      [bbox[2], bbox[3]]
    ], {
      padding: 50,
      duration: 2000,
      essential: true
    });
  }, []);

  const flyToUploadedFile = useCallback((bbox: [number, number, number, number] | null) => {
    if (!mapRef.current || !bbox) return;
    flyToZone(bbox);
  }, [flyToZone]);

  const handleNotificationClick = useCallback((notification: TerritoryNotification) => {
    setNotifications(prev => prev.map(n => n.id === notification.id ? { ...n, read: true } : n));
    if (notification.lat != null && notification.lon != null && mapRef.current) {
      mapRef.current.flyTo({ center: [notification.lon, notification.lat], zoom: 11, essential: true });
    }
  }, [flyToZone]);

  const spawnMockVesselWarning = useCallback((zoneIndex?: number) => {
    const zone = zones.length > 0
      ? zones[Math.max(0, Math.min(zoneIndex ?? 0, zones.length - 1))]
      : null;

    const mock = zone
      ? {
          shipId: `MOCK-${String(zoneIndex ?? 0).padStart(3, '0')}`,
          shipName: `TEST VESSEL-${String((zoneIndex ?? 0) + 1).padStart(3, '0')}`,
          zoneName: zone.name,
          lat: (zone.bbox[1] + zone.bbox[3]) / 2,
          lon: (zone.bbox[0] + zone.bbox[2]) / 2,
        }
      : {
          shipId: 'MOCK-001',
          shipName: 'TEST VESSEL-001',
          zoneName: 'Zona Konservasi Test',
          lat: -6.332,
          lon: 106.9048,
        };

    const message = `⚠️ Ship ${mock.shipName} detected in ${mock.zoneName}`;
    const notif: TerritoryNotification = {
      id: Date.now().toString(),
      message,
      timestamp: new Date(),
      read: false,
      ...mock,
    };

    setNotifications(prev => [notif, ...prev]);

    if (mapRef.current) {
      const el = document.createElement('div');
      el.className = 'marker-icon';
      el.style.width = '34px';
      el.style.height = '34px';
      el.style.borderRadius = '50%';
      el.style.background = '#ef4444';
      el.style.border = '2px solid white';
      el.style.boxShadow = '0 0 10px rgba(239,68,68,0.8)';

      new mapboxgl.Marker(el)
        .setLngLat([mock.lon, mock.lat])
        .setPopup(new mapboxgl.Popup({ offset: 25 }).setText(mock.shipName))
        .addTo(mapRef.current);
    }
  }, [persistNotification, zones]);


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
      <div className="absolute top-4 right-4 z-20 flex gap-2">
        {/* Notification Button */}
        <div className="relative">
          <button
            onClick={() => {
              setIsNotificationOpen(!isNotificationOpen);
              if (isNotificationOpen) return;

              // Mark all notifications as read when opening
              setNotifications(notifications.map(notif => ({
                ...notif,
                read: true
              })));
            }}
            className="p-2 bg-gray-800 bg-opacity-80 rounded-full text-white hover:bg-gray-700 transition-colors relative"
            title="Notifications"
          >
            <FiBell className="w-5 h-5" />
            {notifications.some(n => !n.read) && (
              <span className="absolute top-0 right-0 w-2 h-2 bg-red-500 rounded-full"></span>
            )}
          </button>

          {isNotificationOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-gray-800 rounded-lg shadow-lg border border-gray-700 overflow-hidden">
              <div className="p-3 border-b border-gray-700 bg-gray-900">
                <h3 className="font-semibold text-white">Notifications</h3>
              </div>
              <div className="max-h-96 overflow-y-auto">
                {notifications.length > 0 ? (
                  notifications.map((notification) => (
                                        <div
                      key={notification.id}
                      onClick={() => handleNotificationClick(notification)}
                      className={`p-3 border-b border-gray-700 hover:bg-gray-700 ${!notification.read ? 'bg-blue-900 bg-opacity-30 cursor-pointer' : ''} ${notification.lat != null && notification.lon != null ? 'cursor-pointer' : ''}`}
                    >
                      <p className="text-sm text-gray-200">{notification.message}</p>
                      <p className="text-xs text-gray-400 mt-1">
                        {new Date(notification.timestamp).toLocaleTimeString()}
                      </p>
                    </div>

                  ))
                ) : (
                  <div className="p-4 text-center text-gray-400 text-sm">
                    No new notifications
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Upload GeoJSON Button */}
        <button
          onClick={() => fileInputRef.current?.click()}
          className="p-2 bg-purple-600 bg-opacity-80 rounded-full text-white hover:bg-purple-700 transition-colors"
          title="Upload GeoJSON for Testing"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
          </svg>
        </button>

        {/* Layer Control Button */}
        <div className="relative">
          <button
            onClick={() => setIsLayerControlOpen(!isLayerControlOpen)}
            className="p-2 bg-gray-800 bg-opacity-80 rounded-full text-white hover:bg-gray-700 transition-colors"
            title="Layer Control"
          >
            <FiLayers className="w-5 h-5" />
          </button>
        </div>

        {/* Toggle Sidebar Button */}
        <button
          onClick={() => setIsDrawerOpen(!isDrawerOpen)}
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
              d={isDrawerOpen ? "M6 18L18 6M6 6l12 12" : "M4 6h16M4 12h16M4 18h16"}
            />
          </svg>
        </button>

                {isLayerControlOpen && (
          <div className="absolute right-0 mt-2 w-80 bg-white rounded-lg shadow-lg p-4">
            <div className="mb-3 space-y-2">
              <select
                value={mockZoneIndex}
                onChange={(e) => setMockZoneIndex(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-gray-900 text-white border border-gray-600 rounded focus:outline-none focus:ring-2 focus:ring-green-500"
              >
                <option value="">Select zone for mock vessel</option>
                {zones.map((zone, index) => (
                  <option key={`${zone.name}-${index}`} value={String(index)}>
                    {index + 1}. {zone.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => spawnMockVesselWarning(mockZoneIndex === '' ? undefined : Number(mockZoneIndex))}
                className="w-full px-3 py-2 bg-red-600 text-white text-sm rounded hover:bg-red-700"
              >
                Spawn Mock Vessel Warning
              </button>
            </div>

            <div className="flex items-center justify-between mb-2">
              <h3 className="font-semibold text-gray-800">Layer Control</h3>
              <button
                onClick={() => setIsLayerControlOpen(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                ×
              </button>
            </div>
            <div className="space-y-3">
              {/* Conservation Layer Toggle */}
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="conservation-layer" className="text-sm font-medium text-gray-700">
                  Zona Inti Konservasi
                </label>
                <div className="relative inline-block w-10 align-middle select-none">
                  <input
                    type="checkbox"
                    id="conservation-layer"
                    checked={showConservationLayer}
                    onChange={toggleConservationLayer}
                    className="toggle-checkbox absolute block w-6 h-6 rounded-full bg-white border-4 appearance-none cursor-pointer"
                  />
                  <label
                    htmlFor="conservation-layer"
                    className={`toggle-label block overflow-hidden h-6 rounded-full cursor-pointer ${showConservationLayer ? 'bg-green-500' : 'bg-gray-300'}`}
                  ></label>
                </div>
              </div>

              {/* Uploaded Files Section */}
              {uploadedFiles.length > 0 && (
                <div className="mt-2 border-t border-gray-200 pt-2">
                  <h4 className="text-sm font-medium text-gray-700 mb-2">Uploaded Files</h4>
                  {uploadedFiles.map((file, index) => (
                    <div key={index} className="flex items-center gap-2 mb-2 p-2 bg-purple-50 rounded">
                      <span className="text-xs font-bold text-purple-600 min-w-[20px]">{index + 1}.</span>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-medium text-gray-800 truncate">{file.name}</div>
                        <div className="text-xs text-gray-500">{file.featureCount} features</div>
                      </div>
                                            <div className="flex items-center gap-3 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => flyToUploadedFile(file.bbox)}
                          disabled={!file.bbox}
                          className={`flex items-center justify-center text-xs text-gray-500 group-hover:text-blue-600 flex-shrink-0 ${file.bbox ? 'cursor-pointer' : 'opacity-40 cursor-not-allowed'}`}
                          title={file.bbox ? 'Fly to uploaded GeoJSON' : 'No bbox available'}
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                        </button>
                        <div className="relative inline-block w-10 align-middle select-none">
                          <input
                            type="checkbox"
                            id={`file-${index}`}
                            checked={file.visible}
                            onChange={() => {
                              setUploadedFiles(prev => prev.map((f, i) =>
                                i === index ? { ...f, visible: !f.visible } : f
                              ));
                              if (mapRef.current) {
                                const map = mapRef.current;
                                const newVisibility = !file.visible ? 'visible' : 'none';
                                if (map.getLayer('custom-geojson-layer')) {
                                  map.setLayoutProperty('custom-geojson-layer', 'visibility', newVisibility);
                                }
                                if (map.getLayer('custom-geojson-points')) {
                                  map.setLayoutProperty('custom-geojson-points', 'visibility', newVisibility);
                                }
                              }
                            }}
                            className="toggle-checkbox absolute block w-6 h-6 rounded-full bg-white border-4 appearance-none cursor-pointer"
                          />
                          <label
                            htmlFor={`file-${index}`}
                            className={`toggle-label block overflow-hidden h-6 rounded-full cursor-pointer ${file.visible ? 'bg-green-500' : 'bg-gray-300'}`}
                          ></label>
                        </div>
                      </div>

                    </div>
                  ))}
                </div>
              )}

              {/* Zone List with Collapsible */}
              {showConservationLayer && zones.length > 0 && (
                <div className="mt-2 border-t border-gray-200 pt-2">
                  <div
                    className="flex items-center justify-between mb-2 cursor-pointer hover:bg-gray-50 p-1 rounded"
                    onClick={() => setIsZoneListCollapsed(!isZoneListCollapsed)}
                  >
                    <h4 className="text-sm font-medium text-gray-700">Daftar Zona Konservasi</h4>
                    <div className="flex items-center gap-2">
                      <span className="text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full">
                        {zones.length} zona
                      </span>
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className={`h-4 w-4 text-gray-600 transition-transform ${isZoneListCollapsed ? '' : 'rotate-180'}`}
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </div>
                  </div>
                  {!isZoneListCollapsed && (
                    <div className="max-h-60 overflow-y-auto pr-2">
                      {zones.map((zone, index) => (
                        <div
                          key={index}
                          className="group flex items-center gap-2 p-2 hover:bg-gray-50 rounded-md transition-colors cursor-pointer"
                          onClick={() => flyToZone(zone.bbox)}
                        >
                          <span className="text-xs font-bold text-blue-600 min-w-[24px] flex-shrink-0">{index + 1}.</span>
                          <span className="text-sm text-gray-700 truncate flex-1">
                            {zone.name}
                          </span>
                          <span className="text-xs text-gray-500 group-hover:text-blue-600 flex-shrink-0">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                            </svg>
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Data Drawer */}
      {
        isDrawerOpen && (
          <div className="absolute top-0 left-0 w-96 h-full bg-gray-900 bg-opacity-95 text-white p-4 overflow-y-auto z-20 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">Territory Data</h2>
              <button
                onClick={() => setIsDrawerOpen(false)}
                className="text-white hover:text-gray-300 text-xl font-bold"
              >
                ×
              </button>
            </div>

            <div className="mb-4 space-y-2">
              {/* Vessel Toggle */}
              <div className="flex items-center justify-between p-3 bg-gray-800 rounded border border-gray-700">
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-full ${isShipEnabled ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-400'}`}>
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                      <path d="M11 17a1 1 0 001.447.894l4-2A1 1 0 0017 15V9.236a1 1 0 00-1.447-.894l-4 2A1 1 0 0011 11.236V17zM4.553 6.106l4 2A1 1 0 0010 7.236V1.236a1 1 0 00-1.447-.894l-4 2A1 1 0 004 3.236V5.211a1 1 0 00.553.895z" />
                      <path d="M2.352 11.403A.75.75 0 013 11.05h13.91a.75.75 0 01.557 1.253L10.61 18.45a2.25 2.25 0 01-3.127.09l-5.13-4.636z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">Vessel Tracking</p>
                    <p className="text-xs text-gray-400">Monitoring Kapal</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsShipEnabled(!isShipEnabled)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${isShipEnabled ? 'bg-blue-600' : 'bg-gray-600'}`}
                >
                  <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${isShipEnabled ? 'translate-x-6' : 'translate-x-1'}`} />
                </button>
              </div>

              {/* Aircraft Toggle */}
              <div className="flex items-center justify-between p-3 bg-gray-800 rounded border border-gray-700">
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-full ${isFlightEnabled ? 'bg-green-600 text-white' : 'bg-gray-700 text-gray-400'}`}>
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                      <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">Aircraft Tracking</p>
                    <p className="text-xs text-gray-400">Monitoring Pesawat</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsFlightEnabled(!isFlightEnabled)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${isFlightEnabled ? 'bg-green-600' : 'bg-gray-600'}`}
                >
                  <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${isFlightEnabled ? 'translate-x-6' : 'translate-x-1'}`} />
                </button>
              </div>
            </div>

            {(isLoading || isMaritimeLoading) && (
              <div className="text-center py-4">
                <div className="inline-block w-6 h-6 border-2 border-green-500 border-t-transparent rounded-full animate-spin mb-2"></div>
                <p>Loading data...</p>
              </div>
            )}

            {error && (
              <div className="bg-red-900 bg-opacity-50 border border-red-500 rounded p-3 mb-4">
                <p className="text-red-200">{error}</p>
              </div>
            )}

            {/* Flights Section */}
            {flightData && flightData.flightsList && flightData.flightsList.length > 0 && (
              <div className="mb-6">
                <h3 className="text-lg font-bold text-green-400 mb-3">
                  ✈️ Flights ({flightData.flightsList.length})
                </h3>
                <input
                  type="text"
                  value={flightSearch}
                  onChange={(e) => setFlightSearch(e.target.value)}
                  placeholder="Search flights (callsign)"
                  className="mb-2 w-full px-2 py-1 rounded bg-gray-800 border border-gray-700 text-xs text-white placeholder-gray-400"
                />
                {flightSearch && (
                  <p className="text-xs text-gray-400 mb-1">
                    Showing results for: <span className="font-mono">{flightSearch}</span>
                  </p>
                )}
                <div className="space-y-3 max-h-64 overflow-y-auto">
                  {flightData.flightsList
                    .filter((flight) => {
                      if (!flightSearch.trim()) return true;
                      const q = flightSearch.toLowerCase();
                      return (flight.callsign || '').toLowerCase().includes(q);
                    })
                    .map((flight) => (
                      <div key={flight.flightid} className="bg-gray-800 rounded p-3 border border-gray-700">
                        <div className="flex justify-between items-start mb-2">
                          <h4 className="font-bold text-green-400 text-sm">
                            {flight.callsign || 'Unknown Flight'}
                          </h4>
                          <span className={`px-2 py-1 rounded text-xs ${flight.status === 'NORMAL' ? 'bg-green-600' : 'bg-red-600'
                            }`}>
                            {flight.status}
                          </span>
                        </div>
                        <div className="text-xs text-gray-300 space-y-1">
                          <p><span className="text-gray-400">Speed:</span> {flight.speed} kts</p>
                          <p><span className="text-gray-400">Altitude:</span> {flight.alt.toLocaleString()} ft</p>
                        </div>
                        <button
                          onClick={() => {
                            if (mapRef.current) {
                              const map = mapRef.current;
                              map.flyTo({
                                center: [flight.lon, flight.lat],
                                zoom: 10,
                                essential: true
                              });

                              const handleMoveEnd = () => {
                                const markerEntry = flightMarkersRef.current.get(flight.flightid);
                                if (markerEntry?.marker) {
                                  markerEntry.marker.togglePopup();
                                }
                                map.off('moveend', handleMoveEnd);
                              };

                              map.on('moveend', handleMoveEnd);
                            }
                          }}
                          className="mt-2 w-full px-2 py-1 bg-blue-600 text-white rounded text-xs hover:bg-blue-700"
                        >
                          View
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* Ships Section */}
            {shipData && shipData.ships && shipData.ships.length > 0 && (
              <div className="mb-6">
                <h3 className="text-lg font-bold text-blue-400 mb-3">
                  🚢 Ships ({shipData.ships.length})
                </h3>
                <input
                  type="text"
                  value={shipSearch}
                  onChange={(e) => setShipSearch(e.target.value)}
                  placeholder="Search ships (name, MMSI, IMO)"
                  className="mb-2 w-full px-2 py-1 rounded bg-gray-800 border border-gray-700 text-xs text-white placeholder-gray-400"
                />
                {shipSearch && (
                  <p className="text-xs text-gray-400 mb-1">
                    Showing results for: <span className="font-mono">{shipSearch}</span>
                  </p>
                )}
                <div className="space-y-3 max-h-64 overflow-y-auto">
                  {shipData.ships
                    .filter((ship) => {
                      if (!shipSearch.trim()) return true;
                      const q = shipSearch.toLowerCase();
                      const name = (ship.name || ship.name_ais || '').toLowerCase();
                      const mmsi = String(ship.mmsi || '').toLowerCase();
                      const imo = String(ship.imo || '').toLowerCase();
                      return (
                        name.includes(q) ||
                        mmsi.includes(q) ||
                        imo.includes(q)
                      );
                    })
                    .map((ship, index) => {
                      const shipId = ship.uuid || ship.mmsi || ship.imo || `ship-${index}`;
                      const shipName = ship.name || ship.name_ais || 'Unknown Ship';
                      return (
                        <div key={shipId} className="bg-gray-800 rounded p-3 border border-gray-700">
                          <h4 className="font-bold text-blue-400 text-sm mb-2">
                            {shipName}
                          </h4>
                          <div className="text-xs text-gray-300 space-y-1">
                            {(ship.type || ship.type_specific || ship.type_code !== undefined) && (
                              <p><span className="text-gray-400">Type:</span> {ship.type_specific || ship.type || ship.type_code}</p>
                            )}
                            {ship.imo && (
                              <p><span className="text-gray-400">IMO:</span> {ship.imo}</p>
                            )}
                            {ship.callsign && (
                              <p><span className="text-gray-400">Callsign:</span> {ship.callsign}</p>
                            )}
                            {ship.destination && (
                              <p><span className="text-gray-400">Destination:</span> {ship.destination}</p>
                            )}
                            {ship.speed !== undefined && (
                              <p><span className="text-gray-400">Speed:</span> {ship.speed} kts</p>
                            )}
                            {ship.course !== undefined && (
                              <p><span className="text-gray-400">Course:</span> {ship.course}°</p>
                            )}
                            {ship.heading !== undefined && (
                              <p><span className="text-gray-400">Heading:</span> {ship.heading}°</p>
                            )}
                          </div>
                          <button
                            onClick={() => {
                              if (mapRef.current && ship.lat !== undefined && ship.lon !== undefined) {
                                const map = mapRef.current;
                                map.flyTo({
                                  center: [ship.lon, ship.lat],
                                  zoom: 10,
                                  essential: true
                                });
                                const markerKey = String(ship.uuid || ship.mmsi || ship.imo || `${ship.lat}-${ship.lon}`);

                                const handleMoveEnd = () => {
                                  const markerEntry = shipMarkersRef.current.get(markerKey as any);
                                  if (markerEntry?.marker) {
                                    markerEntry.marker.togglePopup();
                                  }
                                  map.off('moveend', handleMoveEnd);
                                };

                                map.on('moveend', handleMoveEnd);
                              }
                            }}
                            className="mt-2 w-full px-2 py-1 bg-blue-600 text-white rounded text-xs hover:bg-blue-700"
                          >
                            View
                          </button>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

          </div>
        )
      }
    </div >
  );
};

export default TerritoryMap;
