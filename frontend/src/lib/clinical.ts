export type BadgeTone = 'emerald' | 'amber' | 'orange' | 'rose' | 'sky' | 'slate';

export interface ClinicalCategory {
  label: string;
  tone: BadgeTone;
  description: string;
}

/**
 * American Heart Association (AHA) Blood Pressure Categories
 */
export function classifyBloodPressure(systolic: number, diastolic: number): ClinicalCategory {
  if (systolic > 180 || diastolic > 120) {
    return {
      label: 'Crisis',
      tone: 'rose',
      description: 'Hypertensive crisis (>180 or >120 mmHg) — seek medical attention',
    };
  }
  if (systolic >= 140 || diastolic >= 90) {
    return {
      label: 'High Stage 2',
      tone: 'rose',
      description: 'High Blood Pressure Stage 2 (≥140 or ≥90 mmHg)',
    };
  }
  if (systolic >= 130 || diastolic >= 80) {
    return {
      label: 'High Stage 1',
      tone: 'orange',
      description: 'High Blood Pressure Stage 1 (130–139 or 80–89 mmHg)',
    };
  }
  if (systolic >= 120 && diastolic < 80) {
    return {
      label: 'Elevated',
      tone: 'amber',
      description: 'Elevated Blood Pressure (120–129 and <80 mmHg)',
    };
  }
  return {
    label: 'Normal',
    tone: 'emerald',
    description: 'Normal Blood Pressure (<120 and <80 mmHg)',
  };
}

/**
 * Blood Glucose categorization (mg/dL), taking fasting/before-meal context into account.
 */
export function classifyGlucose(glucoseLevel: number, beforeMeal: boolean): ClinicalCategory {
  if (glucoseLevel < 70) {
    return {
      label: 'Low',
      tone: 'rose',
      description: 'Low blood sugar (<70 mg/dL)',
    };
  }

  if (beforeMeal) {
    if (glucoseLevel < 100) {
      return {
        label: 'Normal',
        tone: 'emerald',
        description: 'Normal fasting / pre-meal glucose (70–99 mg/dL)',
      };
    }
    if (glucoseLevel <= 125) {
      return {
        label: 'Elevated',
        tone: 'amber',
        description: 'Elevated pre-meal glucose (100–125 mg/dL)',
      };
    }
    return {
      label: 'High',
      tone: 'rose',
      description: 'High pre-meal glucose (≥126 mg/dL)',
    };
  }

  if (glucoseLevel < 140) {
    return {
      label: 'Normal',
      tone: 'emerald',
      description: 'Normal post-meal glucose (70–139 mg/dL)',
    };
  }
  if (glucoseLevel < 200) {
    return {
      label: 'Elevated',
      tone: 'amber',
      description: 'Elevated post-meal glucose (140–199 mg/dL)',
    };
  }
  return {
    label: 'High',
    tone: 'rose',
    description: 'High post-meal glucose (≥200 mg/dL)',
  };
}
