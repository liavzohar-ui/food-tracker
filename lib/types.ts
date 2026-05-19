export type Goals = {
  calorie_goal: number;
  protein_goal: number;
};

export type Meal = {
  id: number;
  eaten_on: string;
  raw_text: string;
  description: string | null;
  calories: number;
  protein: number;
  created_at: string;
};

export type Totals = {
  calories: number;
  protein: number;
};

export type Weight = {
  id: number;
  measured_on: string;
  weight_kg: number;
};

export type Measurement = {
  id: number;
  measured_on: string;
  arms_cm: number | null;
  chest_cm: number | null;
  hips_cm: number | null;
  belly_cm: number | null;
};
