import WebSocket, { type RawData } from 'ws';
import { prisma } from '@/lib/db';
import fs from 'fs';
import path from 'path';
import { point } from '@turf/helpers';
import booleanPointInPolygon from '@turf/boolean-point-in-polygon';

// Load GeoJSON at module level (or inside handler if worried about cold starts, but module level is cached in lambda usually)
const geojsonPath = path.join(process.cwd(), 'public', 'merged_konservasi.geojson');
let conservationZones: any = null;

try {
  const fileContent = fs.readFileSync(geojsonPath, 'utf-8');
  conservationZones = JSON.parse(fileContent);
  console.log('Loaded conservation zones:', conservationZones.features?.length);
} catch (error) {
  console.error('Error loading conservation zones:', error);
}

// Simple in-memory cache to throttle DB writes: Map<shipId_zoneId, timestamp>
const recentLogs = new Map<string, number>();
const LOG_COOLDOWN = 5 * 60 * 1000; // 5 minutes

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  const south = parseFloat(searchParams.get('south') || '-11');
  const west = parseFloat(searchParams.get('west') || '95');
  const north = parseFloat(searchParams.get('north') || '6');
  const east = parseFloat(searchParams.get('east') || '141');

  const apiKey = process.env.AISSTREAM_API_KEY;

  if (!apiKey) {
    return new Response(JSON.stringify({
      error: 'AISSTREAM_API_KEY is not configured on the server.'
    }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    });
  }

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const ws = new WebSocket('wss://stream.aisstream.io/v0/stream');

      const abort = () => {
        try {
          ws.close();
        } catch (e) {
          console.error('Error closing AIS WebSocket:', e);
        }
        controller.close();
      };

      ws.on('open', () => {
        const payload: any = {
          APIKey: apiKey,
          BoundingBoxes: [
            [
              [north, west],
              [south, east],
            ],
          ],
          FilterMessageTypes: ['PositionReport', 'ShipStaticData'],
        };

        const mmsiParams = searchParams.getAll('mmsi');
        if (mmsiParams.length > 0) {
          payload.FiltersShipMMSI = mmsiParams;
        }

        ws.send(JSON.stringify(payload));

        const hello = `data: ${JSON.stringify({ type: 'info', message: 'Connected to AISStream', payload })}\n\n`;
        controller.enqueue(new TextEncoder().encode(hello));
      });

      ws.on('message', async (data: RawData) => {
        try {
          const text = typeof data === 'string' ? data : data.toString();
          const parsed = JSON.parse(text);

          // Check for conservation zone violations
          if (conservationZones && parsed.MessageType === 'PositionReport') {
            const position = parsed.Message.PositionReport;
            const meta = parsed.MetaData;
            if (position && meta) {
              const lat = position.Latitude;
              const lon = position.Longitude;
              const shipPoint = point([lon, lat]);

              for (const feature of conservationZones.features) {
                if (feature.geometry && booleanPointInPolygon(shipPoint, feature as any)) {
                  const shipId = String(meta.MMSI);
                  const zoneName = feature.properties?.nama_zona || 'Unknown Zone';
                  const cacheKey = `${shipId}_${zoneName}`;
                  const now = Date.now();

                  if (!recentLogs.has(cacheKey) || (now - (recentLogs.get(cacheKey) || 0) > LOG_COOLDOWN)) {
                    // Log to DB
                    const shipName = meta.ShipName || 'Unknown Ship';
                    console.log(`Ship ${shipName} (${shipId}) inside zone ${zoneName}`);

                    // We fire and forget the DB write to not block the stream too much, 
                    // or await it if we want to ensure reliability. 
                    // Since this is a high throughput stream, we might want to be careful.
                    // For now, fire and catch error.
                    prisma.conservationLog.create({
                      data: {
                        shipId,
                        shipName,
                        zoneName,
                        lat,
                        lon,
                        event: 'ENTERED'
                      }
                    }).catch((e: unknown) => console.error('Error logging to DB:', e));

                    recentLogs.set(cacheKey, now);

                    // Send warning event to client
                    const warningMsg = `data: ${JSON.stringify({
                      type: 'warning',
                      message: `Ship ${shipName} detected in ${zoneName}`,
                      data: {
                        shipId,
                        shipName,
                        zoneName,
                        lat,
                        lon,
                        timestamp: new Date().toISOString()
                      }
                    })}\n\n`;
                    controller.enqueue(new TextEncoder().encode(warningMsg));
                  }
                }
              }
            }
          }

          const msg = `data: ${text}\n\n`;
          controller.enqueue(new TextEncoder().encode(msg));
        } catch (e) {
          console.error('Error processing AIS message:', e);
        }
      });

      ws.on('error', (err: Error) => {
        console.error('AIS WebSocket error:', err);
        const errorEvent = `data: ${JSON.stringify({ type: 'error', message: 'AIS WebSocket error' })}\n\n`;
        // Check if controller is still open before enqueuing
        try { controller.enqueue(new TextEncoder().encode(errorEvent)); } catch (e) { }
        abort();
      });

      ws.on('close', () => {
        const closeEvent = `data: ${JSON.stringify({ type: 'info', message: 'AIS WebSocket closed' })}\n\n`;
        try { controller.enqueue(new TextEncoder().encode(closeEvent)); } catch (e) { }
        try { controller.close(); } catch (e) { }
      });

      (request as any).signal?.addEventListener('abort', () => {
        abort();
      });
    },
    cancel() {
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*',
    },
  });
}