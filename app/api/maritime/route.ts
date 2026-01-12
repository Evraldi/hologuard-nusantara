export async function GET(request: Request) {
  const token = process.env.GFW_API_TOKEN;

  if (!token) {
    return new Response(JSON.stringify({ 
      error: 'GFW_API_TOKEN is not configured on the server.' 
    }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    });
  }

  try {
  const response = await fetch('https://gateway.api.globalfishingwatch.org/v3/events', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      dataset: 'public-global-fishing-events:latest',
      startDate: '2025-01-01',
      endDate: '2026-01-08',
      region: {
        dataset: 'public-eez-areas',
        id: 8492
      },
      limit: 100,
      offset: 0
      // Optional tambah: types: ['FISHING'], confidences: [3,4] kalau port visits
    })
  });

  if (!response.ok) {
    const errorText = await response.text();  // Tambah ini buat debug detail error
    throw new Error(`GFW API responded with status: ${response.status} - ${errorText}`);
  }

    const data = await response.json();
    
    return new Response(JSON.stringify(data), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
        'Access-Control-Allow-Origin': '*',
      },
    });
    
  } catch (error) {
    console.error('Error fetching GFW data:', error);
    return new Response(JSON.stringify({ 
      error: 'Failed to fetch data from GFW API',
      details: error instanceof Error ? error.message : 'Unknown error'
    }), {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }
}