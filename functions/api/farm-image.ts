type Env = {
  COPERNICUS_CLIENT_ID: string;
  COPERNICUS_CLIENT_SECRET: string;
};

type Point = { lat: number; lng: number };

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

async function getToken(env: Env): Promise<string> {
  const res = await fetch(
    'https://identity.dataspace.copernicus.eu/auth/realms/CDSE/protocol/openid-connect/token',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: env.COPERNICUS_CLIENT_ID,
        client_secret: env.COPERNICUS_CLIENT_SECRET,
      }),
    }
  );
  const data = (await res.json()) as { access_token?: string; error?: string; error_description?: string };
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || 'خطا در توکن Copernicus');
  }
  return data.access_token;
}

function closeRing(polygon: Point[]): number[][] {
  const coords = polygon.map((p) => [p.lng, p.lat]);
  const a = coords[0];
  const b = coords[coords.length - 1];
  if (a[0] !== b[0] || a[1] !== b[1]) coords.push([a[0], a[1]]);
  return coords;
}

function bboxOf(coords: number[][]) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of coords) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  // کمی حاشیه تا لبه مزرعه بریده نشود
  const padX = Math.max(0.0008, (maxX - minX) * 0.08);
  const padY = Math.max(0.0008, (maxY - minY) * 0.08);
  return [minX - padX, minY - padY, maxX + padX, maxY + padY];
}

function evalscript(kind: 'rgb' | 'ndvi'): string {
  if (kind === 'rgb') {
    return `//VERSION=3
function setup(){return{input:["B04","B03","B02","dataMask"],output:{bands:4}}}
function evaluatePixel(s){
  return [s.B04*2.5,s.B03*2.5,s.B02*2.5,s.dataMask];
}`;
  }
  return `//VERSION=3
function setup(){return{input:["B04","B08","SCL","dataMask"],output:{bands:4}}}
function evaluatePixel(s){
  const ndvi=(s.B08-s.B04)/(s.B08+s.B04+1e-6);
  const clear=[4,5,6,7].includes(s.SCL)?1:0;
  let r=0,g=0,b=0;
  if(ndvi<0.1){r=0.6;g=0.3;b=0.1;}
  else if(ndvi<0.25){r=0.85;g=0.55;b=0.15;}
  else if(ndvi<0.4){r=0.95;g=0.85;b=0.2;}
  else if(ndvi<0.55){r=0.55;g=0.8;b=0.25;}
  else if(ndvi<0.7){r=0.2;g=0.7;b=0.25;}
  else {r=0.05;g=0.45;b=0.15;}
  return [r,g,b,s.dataMask*clear];
}`;
}

async function renderImage(
  env: Env,
  polygon: Point[],
  kind: 'rgb' | 'ndvi',
  from: string,
  to: string
) {
  const token = await getToken(env);
  const coords = closeRing(polygon);
  const bbox = bboxOf(coords);

  // اندازه تصویر متناسب با قطعه، حداکثر حدود 768
  const width = 768;
  const height = 768;

  const body = {
    input: {
      bounds: {
        bbox,
        properties: { crs: 'http://www.opengis.net/def/crs/EPSG/0/4326' },
        geometry: { type: 'Polygon', coordinates: [coords] },
      },
      data: [
        {
          type: 'sentinel-2-l2a',
          dataFilter: {
            timeRange: { from: `${from}T00:00:00Z`, to: `${to}T23:59:59Z` },
            maxCloudCoverage: 80,
            mosaickingOrder: 'leastCC',
          },
        },
      ],
    },
    output: {
      width,
      height,
      responses: [{ identifier: 'default', format: { type: 'image/png' } }],
    },
    evalscript: evalscript(kind),
  };

  const res = await fetch('https://sh.dataspace.copernicus.eu/api/v1/process', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'image/png',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`خطای تصویر ماهواره: ${res.status} ${errText.slice(0, 240)}`);
  }

  const bytes = await res.arrayBuffer();
  return new Response(bytes, {
    status: 200,
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=3600',
      'Access-Control-Allow-Origin': '*',
    },
  });
}

function parsePolygon(raw: string | null): Point[] | null {
  if (!raw) return null;
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr) || arr.length < 3) return null;
    return arr.map((p: any) => ({ lat: Number(p.lat), lng: Number(p.lng) }));
  } catch {
    return null;
  }
}

export async function onRequestGet(context: { request: Request; env: Env }) {
  try {
    if (!context.env.COPERNICUS_CLIENT_ID || !context.env.COPERNICUS_CLIENT_SECRET) {
      return json({ error: 'کلید Copernicus تنظیم نشده' }, 500);
    }

    const url = new URL(context.request.url);
    const kind = (url.searchParams.get('type') || 'rgb') as 'rgb' | 'ndvi';
    if (kind !== 'rgb' && kind !== 'ndvi') {
      return json({ error: 'type باید rgb یا ndvi باشد' }, 400);
    }

    let polygon = parsePolygon(url.searchParams.get('polygon'));
    if (!polygon) {
      const lat = Number(url.searchParams.get('lat') || '30.05');
      const lng = Number(url.searchParams.get('lng') || '51.25');
      const d = 0.01;
      polygon = [
        { lat: lat - d, lng: lng - d },
        { lat: lat - d, lng: lng + d },
        { lat: lat + d, lng: lng + d },
        { lat: lat + d, lng: lng - d },
      ];
    }

    const to = url.searchParams.get('to') || new Date().toISOString().slice(0, 10);
    const fromDate = new Date(to + 'T00:00:00Z');
    fromDate.setDate(fromDate.getDate() - 45);
    const from = url.searchParams.get('from') || fromDate.toISOString().slice(0, 10);

    return await renderImage(context.env, polygon, kind, from, to);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'خطای تصویر' }, 500);
  }
}

export async function onRequestPost(context: { request: Request; env: Env }) {
  try {
    if (!context.env.COPERNICUS_CLIENT_ID || !context.env.COPERNICUS_CLIENT_SECRET) {
      return json({ error: 'کلید Copernicus تنظیم نشده' }, 500);
    }
    const body = (await context.request.json()) as {
      polygon?: Point[];
      type?: 'rgb' | 'ndvi';
      from?: string;
      to?: string;
    };
    const polygon = body.polygon || [];
    if (polygon.length < 3) return json({ error: 'پلیگون معتبر نیست' }, 400);

    const kind = body.type === 'ndvi' ? 'ndvi' : 'rgb';
    const to = body.to || new Date().toISOString().slice(0, 10);
    const fromDate = new Date(to + 'T00:00:00Z');
    fromDate.setDate(fromDate.getDate() - 45);
    const from = body.from || fromDate.toISOString().slice(0, 10);

    return await renderImage(context.env, polygon, kind, from, to);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'خطای تصویر' }, 500);
  }
      }
