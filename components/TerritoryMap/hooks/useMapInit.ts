import { useEffect, useState, useRef, MutableRefObject } from 'react';
import mapboxgl from 'mapbox-gl';

interface UseMapInitProps {
  mapContainer: MutableRefObject<HTMLDivElement | null>;
  indonesiaCenter: [number, number];
  showConservationLayer: boolean;
  onZonesLoaded: (zones: Array<{ name: string; bbox: [number, number, number, number] }>) => void;
}

export const useMapInit = ({
  mapContainer,
  indonesiaCenter,
  showConservationLayer,
  onZonesLoaded,
}: UseMapInitProps) => {
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const [isMapLoading, setIsMapLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isInitializing = useRef(false); // Prevent double initialization

  useEffect(() => {
    // Prevent re-initialization
    if (isInitializing.current || mapRef.current) {
      return;
    }

    let isMounted = true;
    isInitializing.current = true;
    
    const fetchTokenAndInitMap = async () => {
      try {
        setIsMapLoading(true);

        const response = await fetch('/api/mapbox-token');
        if (!response.ok) {
          throw new Error('Failed to fetch Mapbox token');
        }
        const { token } = await response.json();
        
        if (!isMounted) return; // Don't proceed if component unmounted
        
        mapboxgl.accessToken = token;

        if (mapContainer.current && !mapRef.current) {
          const map = new mapboxgl.Map({
            container: mapContainer.current,
            style: 'mapbox://styles/mapbox/streets-v12',
            center: indonesiaCenter,
            zoom: 5,
            pitch: 0,
            bearing: 0,
            antialias: true,
          });

          // Set ref immediately to prevent multiple initializations
          mapRef.current = map;

          map.on('load', () => {
            if (!isMounted || !mapRef.current) return; // Don't proceed if unmounted or ref cleared
            
            console.log('Map loaded successfully');

            // Add conservation zone source and layer
            map.addSource('konservasi', {
              type: 'geojson',
              data: '/merged_konservasi.geojson',
              generateId: true,
            });

            // Load and parse the GeoJSON to get zone information
            fetch('/merged_konservasi.geojson')
              .then((response) => response.json())
              .then((data) => {
                if (!isMounted) return; // Don't update state if unmounted
                
                if (data.features) {
                  const zoneList = data.features.map((feature: any) => {
                    const geometry = feature.geometry;
                    const props = feature.properties || {};
                    let coords: any[] = [];

                    if (geometry?.type === 'Polygon') {
                      coords = geometry.coordinates?.[0] || [];
                    } else if (geometry?.type === 'MultiPolygon') {
                      coords = geometry.coordinates?.[0]?.[0] || [];
                    }

                    // Calculate accurate bbox
                    let minX = Infinity,
                      minY = Infinity,
                      maxX = -Infinity,
                      maxY = -Infinity;

                    if (Array.isArray(coords)) {
                      coords.forEach((p: any) => {
                        if (Array.isArray(p) && p.length >= 2) {
                          const x = p[0];
                          const y = p[1];
                          minX = Math.min(minX, x);
                          minY = Math.min(minY, y);
                          maxX = Math.max(maxX, x);
                          maxY = Math.max(maxY, y);
                        }
                      });
                    }

                    return {
                      name: props.nama_zona || 'Unnamed Zone',
                      bbox:
                        minX === Infinity
                          ? ([118, -2, 119, -1] as [number, number, number, number])
                          : ([minX, minY, maxX, maxY] as [number, number, number, number]),
                    };
                  });
                  onZonesLoaded(zoneList.filter((z: any) => z.name !== 'Unnamed Zone'));
                }
              })
              .catch((error) => console.error('Error loading zone data:', error));

            map.addLayer({
              id: 'konservasi-layer',
              type: 'fill',
              source: 'konservasi',
              layout: {},
              paint: {
                'fill-color': '#4CAF50',
                'fill-opacity': 0.3,
                'fill-outline-color': '#2E7D32',
              },
            });

            // Add hover effect
            const popup = new mapboxgl.Popup({
              closeButton: false,
              closeOnClick: false,
              className: 'custom-popup',
            });

            map.on('mousemove', 'konservasi-layer', (e) => {
              if (e.features && e.features.length > 0) {
                const feature = e.features[0];
                const coordinates = e.lngLat;
                const namaZona = feature.properties?.nama_zona || 'Zona Konservasi';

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

            if (isMounted) {
              setIsMapLoading(false);
            }
          });

          map.on('style.load', () => {
            if (!isMounted || !mapRef.current) return; // Don't proceed if unmounted or ref cleared
            
            console.log('Map style loaded');
            map.resize();
          });

          map.on('error', (e) => {
            console.error('Mapbox error details:', {
              error: e.error,
              message: e.error?.message,
              type: e.type,
              sourceId: (e as any).sourceId,
              url: (e as any).url,
            });
            const errorMessage = e.error?.message || 'Unknown map error';
            if (isMounted) {
              setError(`Map error: ${errorMessage}`);
              setIsMapLoading(false);
            }
          });
        }
      } catch (err) {
        console.error('Error initializing map:', err);
        if (isMounted) {
          setError('Failed to initialize map');
          setIsMapLoading(false);
        }
      }
    };

    fetchTokenAndInitMap();

    return () => {
      isMounted = false;
      isInitializing.current = false;
      
      // Delay cleanup to allow Mapbox to finish pending requests
      setTimeout(() => {
        if (mapRef.current) {
          try {
            mapRef.current.remove();
            mapRef.current = null;
          } catch (error) {
            // Silently fail - map might already be cleaning up
            mapRef.current = null;
          }
        }
      }, 100);
    };
  }, []);

  return { mapRef, isMapLoading, error };
};
