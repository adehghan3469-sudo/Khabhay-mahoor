type Env = {
  COPERNICUS_CLIENT_ID: string;
  COPERNICUS_CLIENT_SECRET: string;
};

async function getAccessToken(env: Env): Promise<string> {
  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: env.COPERNICUS_CLIENT_ID,
    client_secret: env.COPERNICUS_CLIENT_SECRET,
  });

  const res = await fetch(
    'https://identity.dataspace.copernicus.eu/auth/realms/CDSE/protocol/openid-connect/token',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    }
  );

  const data = (await res.json()) as { access_token?: string; error?: string };
  if (!res.ok || !data.access_token) {
    throw new Error(data.error || 'خطا در دریافت توکن Copernicus');
  }
  return data.access_token;
}

function evalscriptNdvi(): string {
  return `//VERSION=3
function setup() {
  return {
    input: [{ bands: ["B04", "B08", "SCL", "dataMask"] }],
    output: [
      { id: "ndvi", bands: 1, sampleType: "FLOAT32" },
      { id: "dataMask", bands: 1 }
    ]
  };
}
function evaluatePixel(s) {
  const ndvi = (s.B08 - s.B04) / (s.B08 + s.B04);
  const clear = [4, 5, 6, 7].includes(s.SCL) ? 1 : 0;
  return {
    ndvi: [ndvi],
    dataMask: [s.dataMask * clear]
  };
}`;
}

export async function onRequestPost(context: { request: Request; env: Env }) {
  try {
    const env = context.env;
    if (!env.COPERNICUS_CLIENT_ID || !env.COPERNICUS_CLIENT_SECRET) {
      return json({ error: 'کلید Copernicus روی سرور تنظیم نشده' }, 500);
    }

    const body = (await context.request.json()) as {
      polygon?: { lat: number; lng: number }[];
      from?: string;
      to?: string;
    };

    const polygon = body.polygon || [];
    if (polygon.length < 3) {
      return json({ error: 'پلیگون معتبر نیست' }, 400);
    }

    const coords = polygon.map((p) => [p.lng, p.lat]);
    // بستن حلقه پلیگون
    const first = coords[0];
    const last = coords[coords.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) {
      coords.push([first[0], first[1]]);
    }

    const to = body.to || new Date().toISOString().slice(0, 10);
    const fromDate = new Date(to + 'T00:00:00Z');
    fromDate.setDate(fromDate.getDate() - 30);
    const from = body.from || fromDate.toISOString().slice(0, 10);

    const token = await getAccessToken(env);

    const payload = {
      input: {
        bounds: {
          geometry: {
            type: 'Polygon',
            coordinates: [coords],
          },
        },
        data: [
          {
            type: 'sentinel-2-l2a',
            dataFilter: {
              timeRange: {
                from: `${from}T00:00:00Z`,
                to: `${to}T23:59:59Z`,
              },
              maxCloudCoverage: 60,
            },
          },
        ],
      },
      aggregation: {
        timeRange: {
          from: `${from}T00:00:00Z`,
          to: `${to}T23:59:59Z`,
        },
        aggregationInterval: { of: 'P5D' },
        evalscript: evalscriptNdvi(),
      },
    };

    const statRes = await fetch(
      'https://sh.dataspace.copernicus.eu/api/v1/statistics',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      }
    );

    const text = await statRes.text();
    let data: any;
    try {
      data = JSON.parse(text);
    } catch {
      return json({ error: 'پاسخ آمار NDVI معتبر نبود', raw: text.slice(0, 200) }, 502);
    }

    if (!statRes.ok) {
      return json({ error: data?.error?.message || data?.message || 'خطا در دریافت NDVI', details: data }, statRes.status);
    }

    const timeline = (data?.data || [])
      .map((item: any) => {
        const stats = item?.outputs?.ndvi?.bands?.B0?.stats;
        if (!stats || stats.sampleCount === 0) return null;
        return {
          date: String(item.interval?.from || '').slice(0, 10),
          meanNdvi: Number(stats.mean ?? 0),
          minNdvi: Number(stats.min ?? 0),
          maxNdvi: Number(stats.max ?? 0),
          sampleCount: Number(stats.sampleCount ?? 0),
          noDataCount: Number(stats.noDataCount ?? 0),
        };
      })
      .filter(Boolean);

    const last = timeline[timeline.length - 1] || null;

    return json({
      source: 'sentinel-2-l2a',
      from,
      to,
      currentMeanNdvi: last?.meanNdvi ?? null,
      timeline,
      rawIntervals: data?.data?.length ?? 0,
    });
  } catch (err) {
    return json(
      { error: err instanceof Error ? err.message : 'خطای ناشناخته NDVI' },
      500
    );
  }
}

function json(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
      }
