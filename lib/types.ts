export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack' | null;

export type Goals = {
  calorie_goal: number;
  protein_goal: number;
  carbs_goal: number;
  fat_goal: number;
};

export type Meal = {
  id: number;
  eaten_on: string;
  eaten_at: string | null;
  meal_type: MealType;
  raw_text: string;
  description: string | null;
  calories: number;
  protein: number;
  carbs: number | null;
  fat: number | null;
  created_at: string;
};

export type Totals = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

export type Weight = {
  id: number;
  measured_on: string;
  weight_kg: number;
};

export type Measurement = {
  id: number;
  measured_on: string;
  chest_cm: number | null;
  belly_cm: number | null;
  right_arm_cm: number | null;
  left_arm_cm: number | null;
  right_leg_cm: number | null;
  left_leg_cm: number | null;
};

export type FoodLibraryEntry = {
  description: string;
  calories: number;
  protein: number;
  carbs: number | null;
  fat: number | null;
};

export type EstimateResult = {
  description: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  reasoning: string;
};
