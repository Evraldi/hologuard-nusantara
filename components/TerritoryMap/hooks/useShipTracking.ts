import { useState, useEffect, useRef, useCallback, MutableRefObject } from 'react';
import mapboxgl from 'mapbox-gl';
import { toast } from 'sonner';
import type { Ship, ShipData, ShipMarker } from '../types';
import { getShipTypeInfo } from '../../../utils/shipTypes';
import {
  createShipIcon,
  updateShipIcon,
  createShipPopupHTML,
} from '../markerUtils';

interface UseShipTrackingProps {
  mapRef: MutableRefObject<mapboxgl.Map | null>;
  isShipEnabled: boolean;
  onWarning: (warning: {
    id: string;
    message: string;
    timestamp: Date;
    read: boolean;
    lat?: number;
    lon?: number;
  }) => void;
}

export const useShipTracking = ({
  mapRef,
  isShipEnabled,
  onWarning,
}: UseShipTrackingProps) => {
  const shipMarkersRef = useRef<globalThis.Map<number | string, ShipMarker>>(
    new globalThis.Map<number | string, ShipMarker>()
  );
  const shipsStateRef = useRef<globalThis.Map<string, Ship>>(
    new globalThis.Map<string, Ship>()
  );
  const maritimeEventSourceRef = useRef<EventSource | null>(null);
  const [shipData, setShipData] = useState<ShipData | null>(null);
  const [isMaritimeLoading, setIsMaritimeLoading] = useState(false);

  const updateShipMarkers = useCallback(
    (map: mapboxgl.Map, ships: Ship[], removeMissing: boolean = false) => {
      try {
        const existingShipIds = new Set(shipMarkersRef.current.keys());
        const currentShipIds = new Set(
          ships.map((s) =>
            String(s.mmsi || s.imo || s.uuid || `${s.lat}-${s.lon}`)
          )
        );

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
            if (
              ship.lat === undefined ||
              ship.lat === null ||
              ship.lon === undefined ||
              ship.lon === null
            ) {
              console.warn('Ship missing coordinates:', ship);
              return;
            }

            const shipId = String(
              ship.uuid || ship.mmsi || ship.imo || `${ship.lat}-${ship.lon}`
            );
            const shipName = ship.name || ship.name_ais || 'Ship';
            const existingMarker = shipMarkersRef.current.get(shipId);

            if (existingMarker) {
              const newPosition: [number, number] = [ship.lon, ship.lat];
              existingMarker.marker.setLngLat(newPosition);
              if (ship.heading !== undefined) {
                updateShipIcon(existingMarker.element, ship.heading || 0);
              }
              const popup = new mapboxgl.Popup({ offset: 25 }).setHTML(
                createShipPopupHTML(ship)
              );
              existingMarker.marker.setPopup(popup);
              if (existingMarker.labelMarker) {
                existingMarker.labelMarker.setLngLat(newPosition);
              }
            } else {
              const el = createShipIcon(shipName, ship.heading || 0);
              const popup = new mapboxgl.Popup({ offset: 25 }).setHTML(
                createShipPopupHTML(ship)
              );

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
                labelElement,
              });
            }
          } catch (error) {
            console.error(`Error updating ship marker:`, error);
          }
        });

        console.log(
          `Updated ${ships.length} ship markers (${shipMarkersRef.current.size} total)`
        );
      } catch (error) {
        console.error('Error updating ship markers:', error);
      }
    },
    []
  );

  useEffect(() => {
    if (!isShipEnabled || !mapRef.current) {
      if (maritimeEventSourceRef.current) {
        maritimeEventSourceRef.current.close();
        maritimeEventSourceRef.current = null;
      }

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
          const message = data.message;
          onWarning({
            id: Date.now().toString(),
            message: message,
            timestamp: new Date(data.data?.timestamp || Date.now()),
            read: false,
            lat: data.data?.lat,
            lon: data.data?.lon,
          });

          toast.warning(message, {
            description: `Zone: ${data.data?.zoneName || 'Conservation Zone'}`,
            duration: 8000,
          });
          return;
        }

        if (!data || data.type === 'info' || data.type === 'error') {
          return;
        }

        const messageType = data.MessageType || data.messageType;
        const meta = data.MetaData || data.Metadata || {};

        if (messageType === 'PositionReport') {
          const position =
            data.Message?.PositionReport || data.Message?.positionReport;
          if (!position) {
            return;
          }

          const latitude =
            meta.latitude ?? meta.Latitude ?? position.Latitude;
          const longitude =
            meta.longitude ?? meta.Longitude ?? position.Longitude;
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
            (s) => s.lat != null && s.lon != null
          ) as Ship[];

          setShipData({ ships: shipsWithCoords });

          if (mapRef.current && shipsWithCoords.length > 0) {
            updateShipMarkers(mapRef.current, shipsWithCoords);
          }

          return;
        }

        if (messageType === 'ShipStaticData') {
          const staticMsg =
            data.Message?.ShipStaticData || data.Message?.shipStaticData;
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
            type_specific: staticMsg.Type
              ? getShipTypeInfo(staticMsg.Type).description
              : existing.type_specific,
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
            (s) => s.lat != null && s.lon != null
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
  }, [isShipEnabled, mapRef, onWarning, updateShipMarkers]);

  useEffect(() => {
    return () => {
      shipMarkersRef.current.forEach((shipMarker) => {
        shipMarker.marker.remove();
        if (shipMarker.labelMarker) {
          shipMarker.labelMarker.remove();
        }
      });
      shipMarkersRef.current.clear();
    };
  }, []);

  return {
    shipData,
    isMaritimeLoading,
    shipMarkersRef,
  };
};
