import { useState, useEffect, useRef, useCallback, MutableRefObject } from 'react';
import mapboxgl from 'mapbox-gl';
import type { Flight, FlightData, FlightMarker } from '../types';
import {
  createAirplaneIcon,
  updateAirplaneIcon,
  createPopupHTML,
} from '../markerUtils';

interface UseFlightTrackingProps {
  mapRef: MutableRefObject<mapboxgl.Map | null>;
  isFlightEnabled: boolean;
}

export const useFlightTracking = ({ mapRef, isFlightEnabled }: UseFlightTrackingProps) => {
  const flightMarkersRef = useRef<globalThis.Map<number, FlightMarker>>(
    new globalThis.Map<number, FlightMarker>()
  );
  const [flightData, setFlightData] = useState<FlightData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateFlightMarkers = useCallback(
    (map: mapboxgl.Map, flights: Flight[], removeMissing: boolean = true) => {
      try {
        const existingFlightIds = new Set(flightMarkersRef.current.keys());
        const currentFlightIds = new Set(flights.map((f) => f.flightid));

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
            if (
              flight.lat === null ||
              flight.lat === undefined ||
              flight.lon === null ||
              flight.lon === undefined
            ) {
              console.warn('Skipping flight with invalid coordinates:', flight);
              return;
            }

            const existingMarker = flightMarkersRef.current.get(flight.flightid);

            if (existingMarker) {
              const newPosition: [number, number] = [flight.lon, flight.lat];
              existingMarker.marker.setLngLat(newPosition);
              updateAirplaneIcon(existingMarker.element, flight.status, flight.track);

              const popup = new mapboxgl.Popup({ offset: 25 }).setHTML(
                createPopupHTML(flight)
              );
              existingMarker.marker.setPopup(popup);

              if (existingMarker.labelMarker) {
                existingMarker.labelMarker.setLngLat(newPosition);
              }
            } else {
              const el = createAirplaneIcon(flight.callsign, flight.status, flight.track);
              const popup = new mapboxgl.Popup({ offset: 25 }).setHTML(
                createPopupHTML(flight)
              );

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
                labelElement,
              });
            }
          } catch (error) {
            console.error(`Error updating flight marker for ${flight.callsign}:`, error);
          }
        });

        console.log(
          `Updated ${flights.length} flight markers (${flightMarkersRef.current.size} total)`
        );
      } catch (error) {
        console.error('Error updating flight markers:', error);
      }
    },
    []
  );

  const fetchFlightData = useCallback(
    async (silent: boolean = false) => {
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

        const flights =
          data.flightsList ||
          data.flights ||
          data.data?.flightsList ||
          data.data?.flights ||
          [];

        if (flights.length === 0) {
          console.warn('No flights found in response:', data);
        }

        setFlightData({ flightsList: flights });

        if (mapRef.current && flights.length > 0) {
          console.log(`Updating ${flights.length} flights on map`);
          updateFlightMarkers(mapRef.current, flights);
        } else if (mapRef.current) {
          console.warn('Map is ready but no flights to display');
        }
      } catch (error) {
        console.error('Error fetching flight data:', error);
        setError(error instanceof Error ? error.message : 'Failed to fetch flight data');
      } finally {
        if (!silent) {
          setIsLoading(false);
        }
      }
    },
    [mapRef, updateFlightMarkers]
  );

  useEffect(() => {
    if (isFlightEnabled) {
      fetchFlightData();
    } else {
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

  useEffect(() => {
    return () => {
      flightMarkersRef.current.forEach((flightMarker) => {
        flightMarker.marker.remove();
        if (flightMarker.labelMarker) {
          flightMarker.labelMarker.remove();
        }
      });
      flightMarkersRef.current.clear();
    };
  }, []);

  return {
    flightData,
    isLoading,
    error,
    fetchFlightData,
    flightMarkersRef,
  };
};
