export async function GET() {
  const token = process.env.GFW_API_TOKEN;

  if (!token) {
    return new Response(
      JSON.stringify({ error: 'GFW_API_TOKEN is not configured on the server.' }),
      { 
        status: 500,
        headers: {
          'Content-Type': 'application/json'
        }
      }
    );
  }

  try {
    // Try the GFW v4 API with a different endpoint structure
    const response = await fetch('https://gateway.api.globalfishingwatch.org/v4/mpa/list', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({
        query: {
          region: {
            type: 'eez',
            id: 8492  // Indonesia EEZ ID
          },
          datasets: ['mpa'],
          limit: 100,
          offset: 0
        }
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`GFW API responded with status: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    
    return new Response(JSON.stringify(data), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 's-maxage=3600, stale-while-revalidate',
        'Access-Control-Allow-Origin': '*',
      },
    });
    
  } catch (error) {
    console.error('Error fetching MPA data:', error);
    return new Response(
      JSON.stringify({ 
        error: 'Failed to fetch MPA data from GFW API',
        details: error instanceof Error ? error.message : 'Unknown error'
      }),
      { 
        status: 500,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
        }
      }
    );
  }
}
