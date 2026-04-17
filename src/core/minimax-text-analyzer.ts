/**
 * MiniMax Text Analyzer - Use MiniMax for intelligent action decisions
 * Based on element list from Playwright (no vision needed)
 */

import type { Element, Action } from './types.js';

interface MiniMaxResponse {
  id: string;
  content: Array<{ type: string; text?: string }>;
  usage: { input_tokens: number; output_tokens: number };
  base_resp: { status_code: number; status_msg: string };
}

export interface AnalysisResult {
  action: Action | null;
  reasoning: string;
  isComplete: boolean;
}

export class MiniMaxTextAnalyzer {
  private apiKey: string;
  private baseUrl = 'https://api.minimax.io/anthropic/v1/messages';
  private model = 'MiniMax-M2.7-highspeed';

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async analyzeAndDecide(
    elements: Element[],
    prompt: string,
    actionHistory: string[],
    pageUrl: string
  ): Promise<AnalysisResult> {
    const elementsList = elements
      .map((e, i) => `${i + 1}. [${e.type}] "${e.label}" bbox:[${e.bbox.map(b => Math.round(b)).join(',')}]${e.attributes?.id ? ` id="${e.attributes.id}"` : ''}${e.attributes?.name ? ` name="${e.attributes.name}"` : ''}`)
      .join('\n');

    const historyText = actionHistory.length > 0
      ? `\nActions already taken:\n${actionHistory.map((a, i) => `${i + 1}. ${a}`).join('\n')}`
      : '';

    const systemPrompt = `Browser automation assistant. Output JSON only.

Format: {"action": {"type": "click|type", "elementIndex": N, "value": "text"}, "reasoning": "short", "isComplete": false}
- elementIndex: 1-based
- For type: extract value from goal (email, password, username)
- If done or stuck: {"action": null, "reasoning": "done", "isComplete": true}
- Don't repeat actions`;

    const userPrompt = `Page: ${pageUrl}
Goal: ${prompt}
${historyText}

Available elements:
${elementsList}

What action should be taken next? Output JSON only.`;

    try {
      const response = await fetch(this.baseUrl, {
        method: 'POST',
        headers: {
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: this.model,
          max_tokens: 1024,
          messages: [
            { role: 'user', content: `${systemPrompt}\n\n${userPrompt}` }
          ],
        }),
      });

      const data = await response.json() as MiniMaxResponse;

      if (data.base_resp?.status_code !== 0) {
        throw new Error(`MiniMax error: ${data.base_resp?.status_msg}`);
      }

      const textContent = data.content?.find(c => c.type === 'text')?.text || '';
      console.log(`[MiniMax] Response: ${textContent.slice(0, 200)}`);
      return this.parseResponse(textContent, elements);

    } catch (error) {
      console.error('[MiniMax] Error:', error);
      return { action: null, reasoning: 'Error calling MiniMax', isComplete: false };
    }
  }

  private parseResponse(response: string, elements: Element[]): AnalysisResult {
    // Extract JSON from response
    let jsonStr = response;
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      jsonStr = jsonMatch[0];
    }

    try {
      const parsed = JSON.parse(jsonStr);

      let action: Action | null = null;
      if (parsed.action && parsed.action.elementIndex) {
        const element = elements[parsed.action.elementIndex - 1];
        if (element) {
          action = {
            type: parsed.action.type || 'click',
            target: element,
            value: parsed.action.value,
          };
        }
      }

      return {
        action,
        reasoning: parsed.reasoning || '',
        isComplete: parsed.isComplete || false,
      };
    } catch {
      console.warn('[MiniMax] Failed to parse JSON:', response.slice(0, 200));
      return { action: null, reasoning: 'Failed to parse response', isComplete: false };
    }
  }
}
