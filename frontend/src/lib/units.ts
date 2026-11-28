// Weight and height are stored in kg and cm. These helpers convert for display in the user's units.
import { formatKg } from '../data';

export type WeightUnit = 'kg' | 'lb';
export type HeightUnit = 'cm' | 'ft';

const LB_PER_KG = 2.2046226218;

export const kgToLb = (kg: number) => kg * LB_PER_KG;
export const lbToKg = (lb: number) => lb / LB_PER_KG;

export const cmToFtIn = (cm: number) => {
  const totalIn = Math.round(cm / 2.54);
  return { ft: Math.floor(totalIn / 12), inch: totalIn % 12 };
};
export const ftInToCm = (ft: number, inch: number) => Math.round((ft * 12 + inch) * 2.54);

export const formatWeight = (kg: number, unit: WeightUnit = 'kg') =>
  unit === 'lb' ? `${Math.round(kgToLb(kg))} lb` : `${formatKg(Math.round(kg * 10) / 10)} kg`;

export const formatHeight = (cm: number, unit: HeightUnit = 'cm') => {
  if (unit === 'cm') return `${Math.round(cm)} cm`;
  const { ft, inch } = cmToFtIn(cm);
  return `${ft}′ ${inch}″`;
};

// Whole years between a YYYY-MM-DD birth date and today.
export const ageFromDob = (dob: string, today = new Date()) => {
  const [y, m, d] = dob.split('-').map(Number);
  let age = today.getFullYear() - y;
  if (today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d)) age -= 1;
  return age;
};

// Returns YYYY-MM-DD if the day / month / year make a real date, otherwise null.
export const toIsoDate = (day: string, month: string, year: string) => {
  const d = parseInt(day, 10);
  const m = parseInt(month, 10);
  const y = parseInt(year, 10);
  if (!d || !m || !y || year.length !== 4) return null;
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
};
