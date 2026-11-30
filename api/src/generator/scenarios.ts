export type Scenario = 'BALANCED' | 'OVERSUBSCRIBED' | 'WEAK_ENGLISH';

export interface ScenarioParams {
  toeicMean: number;
  ieltsMean: number;
  /** Part des universités « très demandées » */
  hotShare: number;
  /** Multiplicateur d'attractivité des universités très demandées */
  hotMultiplier: number;
}

/** Paramètres de chaque scénario de tension */
export const SCENARIOS: Record<Scenario, ScenarioParams> = {
  BALANCED: { toeicMean: 780, ieltsMean: 6.5, hotShare: 0.1, hotMultiplier: 2 },
  OVERSUBSCRIBED: { toeicMean: 780, ieltsMean: 6.5, hotShare: 0.1, hotMultiplier: 10 },
  WEAK_ENGLISH: { toeicMean: 620, ieltsMean: 5.5, hotShare: 0.1, hotMultiplier: 2 },
};
