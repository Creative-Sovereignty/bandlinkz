import type { PlanTier } from '../types';

export type AiUsageBucket = 'textCalls' | 'themeRedesigns' | 'hdVoiceCalls' | 'transcribeCalls';

export interface AiMonthlyLimits {
  textCalls: number;
  themeRedesigns: number;
  hdVoiceCalls: number;
  transcribeCalls: number;
}

export interface AiMonthlyUsage {
  monthKey: string;
  textCalls: number;
  themeRedesigns: number;
  hdVoiceCalls: number;
  transcribeCalls: number;
}

export const AI_MONTHLY_LIMITS: Record<PlanTier, AiMonthlyLimits> = {
  free: {
    textCalls: 2,
    themeRedesigns: 3,
    hdVoiceCalls: 0,
    transcribeCalls: 0,
  },
  pro: {
    textCalls: 250,
    themeRedesigns: 30,
    hdVoiceCalls: 60,
    transcribeCalls: 60,
  },
};

export function getCurrentMonthKey(date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function createEmptyMonthlyUsage(monthKey = getCurrentMonthKey()): AiMonthlyUsage {
  return {
    monthKey,
    textCalls: 0,
    themeRedesigns: 0,
    hdVoiceCalls: 0,
    transcribeCalls: 0,
  };
}

export function getRemainingForBucket(
  usage: AiMonthlyUsage,
  planTier: PlanTier,
  bucket: AiUsageBucket,
): number {
  const limit = AI_MONTHLY_LIMITS[planTier][bucket];
  return Math.max(0, limit - (usage[bucket] ?? 0));
}

export function getBucketLimitLabel(bucket: AiUsageBucket): string {
  switch (bucket) {
    case 'textCalls':
      return 'Sharron chats & briefings';
    case 'themeRedesigns':
      return 'Sharron theme redesigns';
    case 'hdVoiceCalls':
      return 'Sharron HD voice replies';
    case 'transcribeCalls':
      return 'Sharron voice mic inputs';
  }
}
