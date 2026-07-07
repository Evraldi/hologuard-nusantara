import { MutableRefObject } from 'react';
import mapboxgl from 'mapbox-gl';
import { FiBell } from 'react-icons/fi';
import type { FlightData, ShipData, FlightMarker, ShipMarker } from '../types';

interface DataDrawerProps {
  isOpen: boolean;
  isLoading: boolean;
  isMaritimeLoading: boolean;
  error: string | null;
  isFlightEnabled: boolean;
  isShipEnabled: boolean;
  flightData: FlightData | null;
  shipData: ShipData | null;
  flightSearch: string;
  shipSearch: string;
  mapRef: MutableRefObject<mapboxgl.Map | null>;
  flightMarkersRef: MutableRefObject<globalThis.Map<number, FlightMarker>>;
  shipMarkersRef: MutableRefObject<globalThis.Map<number | string, ShipMarker>>;
  onClose: () => void;
  onToggleFlight: () => void;
  onToggleShip: () => void;
  onFlightSearchChange: (value: string) => void;
  onShipSearchChange: (value: string) => void;
  onSimulateWarning: () => void;
}

export const DataDrawer = ({
  isOpen,
  isLoading,
  isMaritimeLoading,
  error,
  isFlightEnabled,
  isShipEnabled,
  flightData,
  shipData,
  flightSearch,
  shipSearch,
  mapRef,
  flightMarkersRef,
  shipMarkersRef,
  onClose,
  onToggleFlight,
  onToggleShip,
  onFlightSearchChange,
  onShipSearchChange,
  onSimulateWarning,
}: DataDrawerProps) => {
  if (!isOpen) return null;

  return (
    <div className="absolute top-0 left-0 w-96 h-full bg-gray-900 bg-opacity-95 text-white p-4 overflow-y-auto z-20 shadow-2xl">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-bold">Territory Data</h2>
        <button
          onClick={onClose}
          className="text-white hover:text-gray-300 text-xl font-bold"
        >
          ×
        </button>
      </div>

      <div className="mb-4 space-y-2">
        {/* Vessel Toggle */}
        <div className="flex items-center justify-between p-3 bg-gray-800 rounded border border-gray-700">
          <div className="flex items-center gap-3">
            <div
              className={`p-2 rounded-full ${
                isShipEnabled
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-700 text-gray-400'
              }`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-5 w-5"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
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
            onClick={onToggleShip}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${
              isShipEnabled ? 'bg-blue-600' : 'bg-gray-600'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                isShipEnabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* Aircraft Toggle */}
        <div className="flex items-center justify-between p-3 bg-gray-800 rounded border border-gray-700">
          <div className="flex items-center gap-3">
            <div
              className={`p-2 rounded-full ${
                isFlightEnabled
                  ? 'bg-green-600 text-white'
                  : 'bg-gray-700 text-gray-400'
              }`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-5 w-5"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Aircraft Tracking</p>
              <p className="text-xs text-gray-400">Monitoring Pesawat</p>
            </div>
          </div>
          <button
            onClick={onToggleFlight}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${
              isFlightEnabled ? 'bg-green-600' : 'bg-gray-600'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                isFlightEnabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* Simulation Testing Section */}
        <div className="mt-6 p-4 bg-gray-800 bg-opacity-40 rounded-lg border border-dashed border-gray-600">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-2 h-2 bg-amber-500 rounded-full animate-pulse"></div>
            <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">
              Developer Tools
            </p>
          </div>
          <button
            onClick={onSimulateWarning}
            className="w-full py-2.5 bg-gradient-to-r from-amber-600 to-orange-700 hover:from-amber-500 hover:to-orange-600 text-white rounded-md text-sm font-semibold shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2"
          >
            <FiBell className="w-4 h-4" />
            Simulate Warning
          </button>
          <p className="text-[10px] text-gray-500 mt-2 text-center italic">
            Triggers a mock vessel conservation zone violation
          </p>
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
            onChange={(e) => onFlightSearchChange(e.target.value)}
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
                <div
                  key={flight.flightid}
                  className="bg-gray-800 rounded p-3 border border-gray-700"
                >
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-bold text-green-400 text-sm">
                      {flight.callsign || 'Unknown Flight'}
                    </h4>
                    <span
                      className={`px-2 py-1 rounded text-xs ${
                        flight.status === 'NORMAL' ? 'bg-green-600' : 'bg-red-600'
                      }`}
                    >
                      {flight.status}
                    </span>
                  </div>
                  <div className="text-xs text-gray-300 space-y-1">
                    <p>
                      <span className="text-gray-400">Speed:</span> {flight.speed} kts
                    </p>
                    <p>
                      <span className="text-gray-400">Altitude:</span>{' '}
                      {flight.alt.toLocaleString()} ft
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      if (mapRef.current) {
                        const map = mapRef.current;
                        map.flyTo({
                          center: [flight.lon, flight.lat],
                          zoom: 10,
                          essential: true,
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
            onChange={(e) => onShipSearchChange(e.target.value)}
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
                return name.includes(q) || mmsi.includes(q) || imo.includes(q);
              })
              .map((ship, index) => {
                const shipId = ship.uuid || ship.mmsi || ship.imo || `ship-${index}`;
                const shipName = ship.name || ship.name_ais || 'Unknown Ship';
                return (
                  <div
                    key={shipId}
                    className="bg-gray-800 rounded p-3 border border-gray-700"
                  >
                    <h4 className="font-bold text-blue-400 text-sm mb-2">{shipName}</h4>
                    <div className="text-xs text-gray-300 space-y-1">
                      {(ship.type ||
                        ship.type_specific ||
                        ship.type_code !== undefined) && (
                        <p>
                          <span className="text-gray-400">Type:</span>{' '}
                          {ship.type_specific || ship.type || ship.type_code}
                        </p>
                      )}
                      {ship.imo && (
                        <p>
                          <span className="text-gray-400">IMO:</span> {ship.imo}
                        </p>
                      )}
                      {ship.callsign && (
                        <p>
                          <span className="text-gray-400">Callsign:</span> {ship.callsign}
                        </p>
                      )}
                      {ship.destination && (
                        <p>
                          <span className="text-gray-400">Destination:</span>{' '}
                          {ship.destination}
                        </p>
                      )}
                      {ship.speed !== undefined && (
                        <p>
                          <span className="text-gray-400">Speed:</span> {ship.speed} kts
                        </p>
                      )}
                      {ship.course !== undefined && (
                        <p>
                          <span className="text-gray-400">Course:</span> {ship.course}°
                        </p>
                      )}
                      {ship.heading !== undefined && (
                        <p>
                          <span className="text-gray-400">Heading:</span> {ship.heading}°
                        </p>
                      )}
                    </div>
                    <button
                      onClick={() => {
                        if (
                          mapRef.current &&
                          ship.lat !== undefined &&
                          ship.lon !== undefined
                        ) {
                          const map = mapRef.current;
                          map.flyTo({
                            center: [ship.lon, ship.lat],
                            zoom: 10,
                            essential: true,
                          });
                          const markerKey = String(
                            ship.uuid || ship.mmsi || ship.imo || `${ship.lat}-${ship.lon}`
                          );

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
  );
};
