import { createElement } from 'react';
import {
  Wallet,
  Calendar,
  Sun,
  Moon,
  Clock,
  Utensils,
  Bus,
  Wrench,
  Home,
} from 'lucide-react';

export const PAYOUT_OPTIONS = [
  { key: 'same_day_upi_cash', defaultLabel: 'Same-Day UPI / Cash', icon: Wallet },
  { key: 'weekly', defaultLabel: 'Weekly Payout', icon: Calendar },
  { key: 'monthly', defaultLabel: 'Monthly Salary', icon: Calendar },
];

export const SHIFT_TIMING_OPTIONS = [
  { key: 'full_day', defaultLabel: 'Full-Day Shift' },
  { key: 'morning', defaultLabel: 'Morning Shift' },
  { key: 'afternoon', defaultLabel: 'Afternoon Shift' },
  { key: 'night', defaultLabel: 'Night Shift' },
  { key: 'flexible', defaultLabel: 'Flexible Hours' },
];

export const PERK_ITEMS = [
  { key: 'meals_provided', defaultLabel: 'Meals Provided', icon: Utensils },
  { key: 'travel_allowance', defaultLabel: 'Travel Allowance', icon: Bus },
  { key: 'tools_provided', defaultLabel: 'Tools Provided', icon: Wrench },
  { key: 'accommodation', defaultLabel: 'Stay / Room', icon: Home },
  { key: 'overtime_pay', defaultLabel: 'Overtime Pay', icon: Clock },
];

export function getShiftTimingIcon(shiftTiming) {
  if (shiftTiming === 'night') return Moon;
  if (shiftTiming === 'afternoon' || shiftTiming === 'flexible') return Clock;
  return Sun; // 'morning' and 'full_day'
}

export function getPerkIcon(perkKey) {
  const found = PERK_ITEMS.find((item) => item.key === perkKey);
  return found ? found.icon : Clock;
}

export function ShiftTimingIcon({ timingKey, className = '' }) {
  return createElement(getShiftTimingIcon(timingKey), { className });
}

export function PerkIcon({ perkKey, className = '' }) {
  return createElement(getPerkIcon(perkKey), { className });
}
