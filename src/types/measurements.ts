import type { PageOptions } from './api.js';

/** Body composition of one weigh-in. Keys ending in `Mass` are kilograms; the rest of the ratios are percentages. */
export interface BodyComposition {
  bmi: number;
  bmr: number;
  bodyFat: number;
  bodyScore: number;
  bodyType: number;
  boneMass: number;
  fatMass: number;
  lbm: number;
  muscle: number;
  muscleMass: number;
  obesityDegree: number;
  physicalAge: number;
  protein: number;
  proteinMass: number;
  skeletalMuscle: number;
  skeletalMuscleMass: number;
  smi: number;
  subcutaneousFat: number;
  subcutaneousFatMass: number;
  visceralFat: number;
  water: number;
  waterMass: number;
  whr: number;
}
export type HeightRecord = MeasureRecord & {
  /** Unix seconds; the server sends it as a string on height records. */
  createdAt: number | string;
  /** Unix seconds of the measurement. */
  dataAt: number;
  height: number;
  heightInch: number;
};
export type WeightListOptions = PageOptions & {
  /** Also return `bodyCompositionInfo` and `hrInfo` on every record. */
  includeBodyComposition?: boolean;
};
export type WeightRecord = MeasureRecord & {
  /** Present (possibly `null`) only when requested with `includeBodyComposition`. */
  bodyCompositionInfo?: BodyComposition | null;
  /** Unix seconds. */
  createdAt: number;
  /** Unix seconds of the weigh-in. */
  dataAt: number;
  hrInfo?: null | Record<string, unknown>;
  weight: number;
  weightLb: number;
};
interface MeasureRecord {
  accountId: string;
  accountUserId: string;
  appDataId: string;
  claimType: number;
  dataSourceType: number;
  displayUnit: number;
  iotDeviceId: string;
  recordId: string;
}
