import { Coffee, Moon, Sun, Sunrise, type LucideIcon } from 'lucide-react';
import type { TimeSlot } from '@/types';

export interface SlotMeta {
  value: TimeSlot;
  label: string;
  shortLabel: string;
  hint: string;
  icon: LucideIcon;
}

export const SLOT_META: Record<TimeSlot, SlotMeta> = {
  MORNING_FASTING: {
    value: 'MORNING_FASTING',
    label: 'Morning (fasting)',
    shortLabel: 'Morning',
    hint: 'Before breakfast check',
    icon: Sunrise,
  },
  AFTER_BREAKFAST: {
    value: 'AFTER_BREAKFAST',
    label: 'After breakfast',
    shortLabel: 'Breakfast',
    hint: 'Post-breakfast reading',
    icon: Coffee,
  },
  AFTER_LUNCH: {
    value: 'AFTER_LUNCH',
    label: 'After lunch',
    shortLabel: 'Lunch',
    hint: 'Post-lunch reading',
    icon: Sun,
  },
  AFTER_DINNER: {
    value: 'AFTER_DINNER',
    label: 'After dinner',
    shortLabel: 'Dinner',
    hint: 'Post-dinner reading',
    icon: Moon,
  },
};

export const ORDERED_SLOTS: SlotMeta[] = [
  SLOT_META.MORNING_FASTING,
  SLOT_META.AFTER_BREAKFAST,
  SLOT_META.AFTER_LUNCH,
  SLOT_META.AFTER_DINNER,
];
