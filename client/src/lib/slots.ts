import { Moon, Sun, Sunrise, Sunset, type LucideIcon } from 'lucide-react';
import type { TimeSlot } from '@/types';

export interface SlotMeta {
  value: TimeSlot;
  label: string;
  shortLabel: string;
  hint: string;
  icon: LucideIcon;
}

export const SLOT_META: Record<TimeSlot, SlotMeta> = {
  FASTING: {
    value: 'FASTING',
    label: 'Fasting',
    shortLabel: 'Fasting',
    hint: 'Morning before breakfast',
    icon: Sunrise,
  },
  BEFORE_LUNCH: {
    value: 'BEFORE_LUNCH',
    label: 'Before Lunch',
    shortLabel: 'Lunch',
    hint: 'Midday pre-meal check',
    icon: Sun,
  },
  BEFORE_DINNER: {
    value: 'BEFORE_DINNER',
    label: 'Before Dinner',
    shortLabel: 'Dinner',
    hint: 'Evening pre-meal check',
    icon: Sunset,
  },
  BEDTIME: {
    value: 'BEDTIME',
    label: 'Bedtime',
    shortLabel: 'Bedtime',
    hint: 'End-of-day reading',
    icon: Moon,
  },
};

export const ORDERED_SLOTS: SlotMeta[] = [
  SLOT_META.FASTING,
  SLOT_META.BEFORE_LUNCH,
  SLOT_META.BEFORE_DINNER,
  SLOT_META.BEDTIME,
];
