export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const lat = Number(url.searchParams.get('lat') || '30.05');
  const lng = Number(url.searchParams.get('lng') || '51.25');
  const delta = 0.01;
  const polygon = [
    { lat: lat - delta, lng: lng - delta },
    { lat: lat - delta, lng: lng + delta },
    { lat: lat + delta, lng: lng + delta },
    { lat: lat + delta, lng: lng - delta },
  ];
  return runNdvi(context.env, polygon);
}

export async function onRequestPost(context) {
  try {
    const body = await context.request.json();
    const polygon = body.polygon || [];
    if (polygon.length < 3) {
      return json({ error: 'پلیگون معتبر نیست' }, 400);
    }
    return runNdvi(context.env, polygon, body.from, body.to);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'بدنه نامعتبر' }, 400);
  }
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

async function runNdvi(env, polygon, fromInput, toInput) {
  if (!env.COPERNICUS_CLIENT_ID || !env.COPERNICUS_CLIENT_SECRET) {
    return json({ error: 'کلید Copernicus تنظیم نشده' }, 500);
  }

  try {
    const tokenRes = await fetch(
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
    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      return json(
        { error: 'خطا در توکن', details: tokenData.error_description || tokenData.error || tokenData },
        401
      );
    }

    const coords = polygon.map((p) => [p.lng, p.lat]);
    const a = coords[0];
    const b = coords[coords.length - 1];
    if (a[0] !== b[0] || a[1] !== b[1]) coords.push([a[0], a[1]]);

    const to = toInput || new Date().toISOString().slice(0, 10);
    const fromDate = new Date(to + 'T00:00:00Z');
    fromDate.setDate(fromDate.getDate() - 30);
    const from = fromInput || fromDate.toISOString().slice(0, 10);

    const evalscript =
      '//VERSION=3\n' +
      'function setup(){return{input:[{bands:["B04","B08","SCL","dataMask"]}],output:[{id:"ndvi",bands:1,sampleType:"FLOAT32"},{id:"dataMask",bands:1}]}}\n' +
      'function evaluatePixel(s){var ndvi=(s.B08-s.B04)/(s.B08+s.B04);var clear=[4,5,6,7].indexOf(s.SCL)>=0?1:0;return{ndvi:[ndvi],dataMask:[s.dataMask*clear]}}';

    const payload = {
      input: {
        bounds: { geometry: { type: 'Polygon', coordinates: [coords] } },
        data: [
          {
            type: 'sentinel-2-l2a',
            dataFilter: {
              timeRange: { from: from + 'T00:00:00Z', to: to + 'T23:59:59Z' },
              maxCloudCoverage: 80,
            },
          },
        ],
      },
      aggregation: {
        timeRange: { from: from + 'T00:00:00Z', to: to + 'T23:59:59Z' },
        aggregationInterval: { of: 'P5D' },
        evalscript: evalscript,
      },
    };

    const statRes = await fetch('https://sh.dataspace.copernicus.eu/api/v1/statistics', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + tokenData.access_token,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const text = await statRes.text();
    let data = null;
    try {
      data = JSON.parse(text);
    } catch {
      return json({ error: 'پاسخ NDVI JSON نبود', raw: text.slice(0, 250) }, 502);
    }
    if (!statRes.ok) {
      return json({ error: 'خطا از Sentinel', details: data }, statRes.status);
    }

    const timeline = (data.data || [])
      .map(function (item) {
        const s = item && item.outputs && item.outputs.ndvi && item.outputs.ndvi.bands && item.outputs.ndvi.bands.B0 && item.outputs.ndvi.bands.B0.stats;
        if (!s || !s.sampleCount) return null;
        return {
          date: String(item.interval && item.interval.from ? item.interval.from : '').slice(0, 10),
          meanNdvi: Number(s.mean || 0),
          minNdvi: Number(s.min || 0),
          maxNdvi: Number(s.max || 0),
        };
      })
      .filter(Boolean);

    const latestPoint = timeline.length ? timeline[timeline.length - 1] : null;

    return json({
      source: 'sentinel-2-l2a',
      from: from,
      to: to,
      currentMeanNdvi: latestPoint ? latestPoint.meanNdvi : null,
      timeline: timeline,
    });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'خطای NDVI' }, 500);
  }
    }
