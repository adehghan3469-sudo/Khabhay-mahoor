type Env = {
  COPERNICUS_CLIENT_ID: string;
  COPERNICUS_CLIENT_SECRET: string;
};

type Ctx = {
  request: Request;
  env: Env;
};

function json(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}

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

  const data = (await res.json()) as {
    access_token?: string;
    error?: string;
    error_description?: string;
  };

  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || 'خطا در دریافت توکن Copernicus');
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

async function handleNdvi(context: Ctx) {
  const env = context.env;

  if (!env.COPERNICUS_CLIENT_ID || !env.COPERNICUS_CLIENT_SECRET) {
    return json({ error: 'کلید Copernicus روی سرور تنظیم نشده' }, 500);
  }

  let polygon: { lat: number; lng: number }[] = [];
  let from: string | undefined;
  let to: string | undefined;

  if (context.request.method === 'POST') {
    const body = (await context.request.json()) as {
      polygon?: { lat: number; lng: number }[];
      from?: string;
      to?: string;
    };
    polygon = body.polygon || [];
    from = body.from;
    to = body.to;
  } else {
    const url = new URL(context.request.url);
    const raw = url.searchParams.get('polygon');
    if (raw) {
      try {
        polygon = JSON.parse(raw);
      } catch {
        return json({ error: 'فرمت polygon در query درست نیست' }, 400);
      }
    }
    from = url.searchParams.get('from') || undefined;
    to = url.searchParams.get('to') || undefined;
  }

  if (!polygon || polygon.length < 3) {
    return json({ error: 'پلیگون معتبر نیست (حداقل ۳ نقطه)' }, 400);
  }

  const coords = polygon.map((p) => [p.lng, p.lat]);
  const first = coords[0];
  const last = coords[coords.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) {
    coords.push([first[0], first[1]]);
  }

  const toDate = to || new Date().toISOString().slice(0, 10);
  const fromDateObj = new Date(toDate + 'T00:00:00Z');
  fromDateObj.setDate(fromDateObj.getDate() - 30);
  const fromDate = from || fromDateObj.toISOString().slice(0, 10);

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
              from: `${fromDate}T00:00:00Z`,
              to: `${toDate}T23:59:59Z`,
            },
            maxCloudCoverage: 80,
          },
        },
      ],
    },
    aggregation: {
      timeRange: {
        from: `${fromDate}T00:00:00Z`,
        to: `${toDate}T23:59:59Z`,
      },
      aggregationInterval: { of: 'P5D' },
      evalscript: evalscriptNdvi(),
    },
  };

  const statRes = await fetch('https://sh.dataspace.copernicus.eu/api/v1/statistics', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const text = await statRes.text();
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    return json({ error: 'پاسخ آمار NDVI معتبر نبود', raw: text.slice(0, 300) }, 502);
  }

  if (!statRes.ok) {
    return json(
      {
        error: data?.error?.message || data?.message || 'خطا در دریافت NDVI',
        details: data,
      },
      statRes.status
    );
  }

  const timeline = (data?.data || [])
    .map((item: any) => {
      const stats = item?.outputs?.ndvi?.bands?.B0?.stats;
      if (!stats || !stats.sampleCount) return null;
      return {
        date: String(item.interval?.from || '').slice(0, 10),
        meanNdvi: Number(stats.mean ?? 0),
        minNdvi: Number(stats.min ?? 0),
        maxNdvi: Number(stats.max ?? 0),
        sampleCount: Number(stats.sampleCount ?? 0),
      };
    })
    .filter(Boolean);

  const last = timeline.length ? timeline[timeline.length - 1] : null;

  return json({
    source: 'sentinel-2-l2a',
    from: fromDate,
    to: toDate,
    currentMeanNdvi: last?.meanNdvi ?? null,
    timeline,
    rawIntervals: data?.data?.length ?? 0,
  });
}

export async function onRequest(context: Ctx) {
  try {
    if (context.request.method === 'OPTIONS') {
      return json({ ok: true });
    }
    if (context.request.method === 'GET' || context.request.method === 'POST') {
      return await handleNdvi(context);
    }
    return json({ error: 'متد مجاز نیست' }, 405);
  } catch (err) {
    return json(
      { error: err instanceof Error ? err.message : 'خطای ناشناخته NDVI' },
      500
    );
  }
    }
