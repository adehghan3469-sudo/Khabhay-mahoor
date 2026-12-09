import type { AgroWeatherData, DailyAgroForecast, HourlySprayingSlot } from '../types';

function sprayStatus(temp: number, humidity: number, wind: number, precipProb: number): 'optimal' | 'caution' | 'unsafe' {
  if (precipProb >= 60 || wind >= 25 || temp >= 35 || temp <= 5) return 'unsafe';
  if (precipProb >= 30 || wind >= 18 || humidity < 25 || temp >= 32) return 'caution';
  return 'optimal';
}

export async function fetchAgroWeather(lat: number, lng: number, plantingDate?: string): Promise<AgroWeatherData> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
    `&current=temperature_2m,relative_humidity_2m,dew_point_2m,precipitation,wind_speed_10m,wind_gusts_10m,wind_direction_10m,weather_code,shortwave_radiation,soil_temperature_0cm,soil_temperature_6cm,soil_temperature_18cm,soil_moisture_0_to_1cm,soil_moisture_1_to_3cm,soil_moisture_3_to_9cm` +
    `&hourly=temperature_2m,relative_humidity_2m,precipitation_probability,wind_speed_10m` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,et0_fao_evapotranspiration,weather_code,shortwave_radiation_sum` +
    `&timezone=auto&forecast_days=7`;

  const res = await fetch(url);
  if (!res.ok) throw new Error('خطا در دریافت داده از سرویس هواشناسی');
  const data = await res.json();

  const cur = data.current;
  const daily = data.daily;
  const hourly = data.hourly;

  const hourlySpraying: HourlySprayingSlot[] = [];
  if (hourly?.time) {
    for (let i = 0; i < Math.min(24, hourly.time.length); i++) {
      const temp = hourly.temperature_2m[i];
      const humidity = hourly.relative_humidity_2m[i];
      const wind = hourly.wind_speed_10m[i];
      const precipProb = hourly.precipitation_probability[i];
      const t = hourly.time[i];
      hourlySpraying.push({
        time: t,
        hourLabel: t.slice(11, 16),
        temp,
        humidity,
        windSpeed: wind,
        precipProb,
        status: sprayStatus(temp, humidity, wind, precipProb),
      });
    }
  }

  const dailyForecast: DailyAgroForecast[] = [];
  let cumulativeGdd = 0;
  const baseTemp = 5;
  if (daily?.time) {
    for (let i = 0; i < daily.time.length; i++) {
      const tmax = daily.temperature_2m_max[i];
      const tmin = daily.temperature_2m_min[i];
      const gdd = Math.max(0, (tmax + tmin) / 2 - baseTemp);
      cumulativeGdd += gdd;
      const wind = daily.wind_speed_10m_max[i];
      const precipProb = daily.precipitation_probability_max[i];
      dailyForecast.push({
        date: daily.time[i],
        tempMax: tmax,
        tempMin: tmin,
        precipSum: daily.precipitation_sum[i],
        precipProbMax: precipProb,
        windSpeedMax: wind,
        et0: daily.et0_fao_evapotranspiration[i] ?? 0,
        gdd,
        soilTemp6cm: cur.soil_temperature_6cm ?? 0,
        soilMoistureTop: (cur.soil_moisture_0_to_1cm ?? 0) * 100,
        solarRadiation: daily.shortwave_radiation_sum?.[i] ?? 0,
        weatherCode: daily.weather_code[i],
        sprayStatus: sprayStatus((tmax + tmin) / 2, 50, wind, precipProb),
      });
    }
  }

  const sprayNow = sprayStatus(cur.temperature_2m, cur.relative_humidity_2m, cur.wind_speed_10m, 0);

  return {
    location: { lat, lng, elevation: data.elevation },
    fetchedAt: new Date().toISOString(),
    current: {
      temperature: cur.temperature_2m,
      humidity: cur.relative_humidity_2m,
      dewPoint: cur.dew_point_2m,
      windSpeed: cur.wind_speed_10m,
      windGusts: cur.wind_gusts_10m ?? 0,
      windDirection: cur.wind_direction_10m ?? 0,
      precipitation: cur.precipitation ?? 0,
      solarRadiation: cur.shortwave_radiation ?? 0,
      soilTemp0cm: cur.soil_temperature_0cm ?? 0,
      soilTemp6cm: cur.soil_temperature_6cm ?? 0,
      soilTemp18cm: cur.soil_temperature_18cm ?? 0,
      soilMoisture0_1: (cur.soil_moisture_0_to_1cm ?? 0) * 100,
      soilMoisture1_3: (cur.soil_moisture_1_to_3cm ?? 0) * 100,
      soilMoisture3_9: (cur.soil_moisture_3_to_9cm ?? 0) * 100,
      weatherCode: cur.weather_code,
      et0Today: dailyForecast[0]?.et0 ?? 0,
    },
    advisories: {
      sprayingStatus: sprayNow,
      sprayingReason:
        sprayNow === 'optimal'
          ? 'شرایط فعلی برای سمپاشی مناسب است.'
          : sprayNow === 'caution'
            ? 'باد یا دما در محدوده احتیاط است.'
            : 'به‌خاطر باد، دما یا احتمال بارش سمپاشی توصیه نمی‌شود.',
      frostRisk: cur.temperature_2m <= 2,
      heatStressRisk: cur.temperature_2m >= 35,
      irrigationNeedMm: Math.max(0, (dailyForecast[0]?.et0 ?? 0) - (dailyForecast[0]?.precipSum ?? 0)),
      cumulativeGdd,
      baseTempC: baseTemp,
    },
    hourlySpraying,
    daily: dailyForecast,
  };
} 
