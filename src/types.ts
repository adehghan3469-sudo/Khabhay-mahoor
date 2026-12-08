export type OperationCategory =
  | 'planting'
  | 'spraying'
  | 'fertilizing'
  | 'biostimulant'
  | 'irrigation'
  | 'other';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface UserProfile {
  id: string;
  name: string;
  identifier: string; // phone or email
  officeRole?: string;
  createdAt: string;
}

export interface Farm {
  id: string;
  ownerId: string;
  name: string;
  region: string;
  cropType: string;
  cultivar: string;
  irrigationType: string;
  plantingDate: string; // YYYY-MM-DD (Gregorian ISO)
  polygon: LatLngPoint[];
  centroid: LatLngPoint;
  areaHectares: number;
  perimeterMeters: number;
  createdAt: string;
  updatedAt: string;
}

export interface FarmOperation {
  id: string;
  farmId: string;
  ownerId: string;
  type: OperationCategory;
  title: string;
  materialName: string;
  dosage: string;
  performedAt: string; // YYYY-MM-DD (Gregorian ISO)
  notes: string;
  createdAt: string;
}

export interface HourlySprayingSlot {
  time: string;
  hourLabel: string;
  temp: number;
  humidity: number;
  windSpeed: number;
  precipProb: number;
  status: 'optimal' | 'caution' | 'unsafe';
}

export interface DailyAgroForecast {
  date: string; // YYYY-MM-DD
  tempMax: number;
  tempMin: number;
  precipSum: number;
  precipProbMax: number;
  windSpeedMax: number;
  et0: number;
  gdd: number;
  soilTemp6cm: number;
  soilMoistureTop: number;
  solarRadiation: number;
  weatherCode: number;
  sprayStatus: 'optimal' | 'caution' | 'unsafe';
}

export interface AgroWeatherData {
  location: {
    lat: number;
    lng: number;
    elevation?: number;
  };
  fetchedAt: string;
  current: {
    temperature: number;
    humidity: number;
    dewPoint: number;
    windSpeed: number;
    windGusts: number;
    windDirection: number;
    precipitation: number;
    solarRadiation: number;
    soilTemp0cm: number;
    soilTemp6cm: number;
    soilTemp18cm: number;
    soilMoisture0_1: number;
    soilMoisture1_3: number;
    soilMoisture3_9: number;
    weatherCode: number;
    et0Today: number;
  };
  advisories: {
    sprayingStatus: 'optimal' | 'caution' | 'unsafe';
    sprayingReason: string;
    frostRisk: boolean;
    heatStressRisk: boolean;
    irrigationNeedMm: number;
    cumulativeGdd: number;
    baseTempC: number;
  };
  hourlySpraying: HourlySprayingSlot[];
  daily: DailyAgroForecast[];
}

export interface NdviTimelinePoint {
  date: string; // YYYY-MM-DD
  meanNdvi: number;
  minNdvi: number;
  maxNdvi: number;
  cloudCover: number;
  soilMoistureIndex: number;
  operationIds: string[];
}

export interface NdviGridCell {
  lat: number;
  lng: number;
  latStep: number;
  lngStep: number;
  ndvi: number;
}

export interface OperationImpactSummary {
  operationId: string;
  title: string;
  type: OperationCategory;
  performedAt: string;
  materialName: string;
  ndviBefore: number;
  ndviAfter: number;
  delta: number;
  percentChange: number;
  verdict: 'positive' | 'neutral' | 'declining';
  summaryText: string;
}

export interface NdviAnalysisResult {
  farmId: string;
  satelliteSource: string;
  resolutionMeters: number;
  timeline: NdviTimelinePoint[];
  selectedDate: string;
  gridCells: NdviGridCell[];
  operationImpacts: OperationImpactSummary[];
  currentMeanNdvi: number;
  uniformityScore: number;
}

export type AdCategory =
  | 'seeds'
  | 'fertilizer'
  | 'machinery'
  | 'land'
  | 'livestock'
  | 'eggs'
  | 'dairy'
  | 'clothing'
  | 'home_appliances'
  | 'digital'
  | 'farm_tools'
  | 'labor'
  | 'other';

export interface ClassifiedAd {
  id: string;
  ownerId: string;
  ownerName: string;
  shortCode: string;
  title: string;
  category: AdCategory;
  description: string;
  priceText: string;
  region: string;
  contactInfo: string;
  imageUrl: string;
  status: 'active' | 'sold';
  createdAt: string;
  updatedAt: string;
}

export interface CommunityPost {
  id: string;
  authorId: string;
  authorName: string;
  caption: string;
  region: string;
  imageUrl: string;
  likeIds: string[];
  createdAt: string;
}

export interface PostComment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: string;
}

export interface FieldStory {
  id: string;
  authorId: string;
  authorName: string;
  caption: string;
  imageUrl: string;
  createdAt: string;
  expiresAt: string;
}

export type NewsCategory =
  | 'agriculture'
  | 'ministry_jihad'
  | 'politics'
  | 'economy'
  | 'culture'
  | 'social'
  | 'art';

export interface NewsArticle {
  id: string;
  authorId: string;
  authorName: string;
  title: string;
  summary: string;
  content: string;
  category: NewsCategory;
  sourceName: string;
  isMinistrySpecial: boolean;
  imageUrl: string;
  publishedAt: string;
  createdAt: string;
  isBuiltin?: boolean;
}

export type VideoPlatform = 'aparat' | 'namasha' | 'rubika' | 'faradars' | 'youtube' | 'other';
export type VideoTopic =
  | 'agronomy'
  | 'horticulture'
  | 'irrigation'
  | 'pests'
  | 'nutrition'
  | 'machinery';

export interface VideoItem {
  id: string;
  authorId: string;
  authorName: string;
  title: string;
  platform: VideoPlatform;
  topic: VideoTopic;
  videoUrl: string;
  description: string;
  durationText: string;
  createdAt: string;
  isBuiltin?: boolean;
}

export type TicketCategory =
  | 'pest'
  | 'weed'
  | 'disease'
  | 'soil_nutrition'
  | 'irrigation'
  | 'machinery'
  | 'other';

export interface SupportTicket {
  id: string;
  authorId: string;
  authorName: string;
  subject: string;
  category: TicketCategory;
  description: string;
  imageUrl: string;
  visibility: 'private' | 'public';
  farmName: string;
  status: 'open' | 'answered';
  adminReply: string;
  createdAt: string;
  updatedAt: string;
}

export interface TicketReply {
  id: string;
  ticketId: string;
  authorId: string;
  authorName: string;
  text: string;
  isExpert: boolean;
  createdAt: string;
}

export interface AiAdvisoryItem {
  title: string;
  priority: 'high' | 'medium' | 'info';
  category: string;
  actionText: string;
}

export interface AiAdvisoryResponse {
  mode: 'gemini' | 'rule_engine';
  needsApiKey: boolean;
  generatedAt: string;
  summary: string;
  advisories: AiAdvisoryItem[];
  newsConnection: string;
}


