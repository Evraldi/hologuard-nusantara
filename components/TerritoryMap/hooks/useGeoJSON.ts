import { useState, useCallback, useRef, MutableRefObject } from 'react';
import mapboxgl from 'mapbox-gl';

interface UseGeoJSONProps {
  mapRef: MutableRefObject<mapboxgl.Map | null>;
  showConservationLayer: boolean;
  onNotification: (notification: {
    id: string;
    message: string;
    timestamp: Date;
    read: boolean;
  }) => void;
}

export const useGeoJSON = ({
  mapRef,
  showConservationLayer,
  onNotification,
}: UseGeoJSONProps) => {
  const [customGeoJSON, setCustomGeoJSON] = useState<any>(null);
  const [uploadedFiles, setUploadedFiles] = useState<
    Array<{ name: string; featureCount: number; visible: boolean }>
  >([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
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
            generateId: true,
          });

          // Determine if we have polygons or points
          const hasPolygons = geojson.features?.some(
            (f: any) =>
              f.geometry.type === 'Polygon' || f.geometry.type === 'MultiPolygon'
          );
          const hasPoints = geojson.features?.some(
            (f: any) =>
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
                visibility: showConservationLayer ? 'visible' : 'none',
              },
              paint: {
                'fill-color': '#FF6B6B',
                'fill-opacity': 0.4,
                'fill-outline-color': '#C92A2A',
              },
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
                visibility: showConservationLayer ? 'visible' : 'none',
              },
              paint: {
                'circle-radius': 6,
                'circle-color': '#FF6B6B',
                'circle-opacity': 0.8,
                'circle-stroke-width': 2,
                'circle-stroke-color': '#C92A2A',
              },
            });

            // Add hover popup for points
            const popup = new mapboxgl.Popup({
              closeButton: false,
              closeOnClick: false,
            });

            map.on('mouseenter', 'custom-geojson-points', (e) => {
              if (e.features && e.features.length > 0) {
                const feature = e.features[0];
                const coordinates = (feature.geometry as any).coordinates.slice();
                const properties = feature.properties || {};

                const html = `
                  <div class="bg-white p-2 rounded shadow-md">
                    <div class="text-sm font-medium text-gray-800">${
                      properties.nama_zona || properties.name || 'Point'
                    }</div>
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
            let minLon = Infinity,
              minLat = Infinity;
            let maxLon = -Infinity,
              maxLat = -Infinity;

            features.forEach((feature: any) => {
              const geom = feature.geometry;

              const processCoords = (coords: any) => {
                if (typeof coords[0] === 'number') {
                  minLon = Math.min(minLon, coords[0]);
                  maxLon = Math.max(maxLon, coords[0]);
                  minLat = Math.min(minLat, coords[1]);
                  maxLat = Math.max(maxLat, coords[1]);
                } else {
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
              map.fitBounds(
                [
                  [bbox[0], bbox[1]],
                  [bbox[2], bbox[3]],
                ],
                {
                  padding: 50,
                  duration: 1500,
                }
              );
            }
          }

          const featureCount = geojson.features?.length || 0;
          const geometryTypes = [
            ...new Set(
              geojson.features?.map((f: any) => f.geometry.type) || []
            ),
          ].join(', ');

          // Add to uploaded files list
          setUploadedFiles((prev) => [
            {
              name: file.name,
              featureCount,
              visible: true,
            },
            ...prev,
          ]);

          onNotification({
            id: Date.now().toString(),
            message: `✅ GeoJSON uploaded: ${file.name} (${featureCount} features: ${geometryTypes})`,
            timestamp: new Date(),
            read: false,
          });
        } catch (error) {
          console.error('Error parsing GeoJSON:', error);
          onNotification({
            id: Date.now().toString(),
            message: `❌ Error parsing GeoJSON file: ${
              error instanceof Error ? error.message : 'Invalid format'
            }`,
            timestamp: new Date(),
            read: false,
          });
        }
      };
      reader.readAsText(file);

      // Reset input so same file can be uploaded again
      event.target.value = '';
    },
    [showConservationLayer, mapRef, onNotification]
  );

  const toggleFileVisibility = useCallback(
    (index: number) => {
      setUploadedFiles((prev) =>
        prev.map((f, i) => (i === index ? { ...f, visible: !f.visible } : f))
      );

      if (mapRef.current) {
        const map = mapRef.current;
        const file = uploadedFiles[index];
        const newVisibility = !file.visible ? 'visible' : 'none';
        if (map.getLayer('custom-geojson-layer')) {
          map.setLayoutProperty('custom-geojson-layer', 'visibility', newVisibility);
        }
        if (map.getLayer('custom-geojson-points')) {
          map.setLayoutProperty('custom-geojson-points', 'visibility', newVisibility);
        }
      }
    },
    [mapRef, uploadedFiles]
  );

  return {
    customGeoJSON,
    uploadedFiles,
    fileInputRef,
    handleFileUpload,
    toggleFileVisibility,
  };
};
