import { z } from 'zod';

// Element detected by MiniMax Vision
export const ElementSchema = z.object({
  type: z.enum(['button', 'input', 'link', 'select', 'checkbox', 'radio', 'textarea', 'image', 'text', 'unknown']),
  label: z.string(),
  bbox: z.tuple([z.number(), z.number(), z.number(), z.number()]), // [x1, y1, x2, y2]
  confidence: z.number().min(0).max(1).optional(),
  attributes: z.record(z.string()).optional(),
});

export type Element = z.infer<typeof ElementSchema>;

// Action to perform
export const ActionSchema = z.object({
  type: z.enum(['click', 'type', 'scroll', 'hover', 'wait', 'screenshot', 'navigate']),
  target: ElementSchema.optional(),
  value: z.string().optional(),
  coordinates: z.tuple([z.number(), z.number()]).optional(),
});

export type Action = z.infer<typeof ActionSchema>;

// Vision analysis result from MiniMax
export const VisionResultSchema = z.object({
  elements: z.array(ElementSchema),
  pageDescription: z.string(),
  suggestedAction: z.string().optional(),
  errors: z.array(z.string()).optional(),
  isComplete: z.boolean().optional(),
});

export type VisionResult = z.infer<typeof VisionResultSchema>;

// Automation task
export interface AutomationTask {
  id: string;
  prompt: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  steps: AutomationStep[];
  startedAt?: Date;
  completedAt?: Date;
  error?: string;
}

export interface AutomationStep {
  id: number;
  action: Action;
  screenshot?: string;
  visionResult?: VisionResult;
  success: boolean;
  timestamp: Date;
}

// Config
export interface BrowserConfig {
  headless: boolean;
  viewport: { width: number; height: number };
  screenshotDir: string;
  timeout: number;
}

export interface MiniMaxConfig {
  apiKey: string;
  apiHost: string;
}

export interface Config {
  browser: BrowserConfig;
  minimax: MiniMaxConfig;
  debug: boolean;
}
