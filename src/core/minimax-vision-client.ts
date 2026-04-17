import { readFile } from 'fs/promises';
import type { MiniMaxConfig, VisionResult, Element } from './types.js';

interface MiniMaxVisionResponse {
  base_resp?: { status_code: number; status_msg: string };
  reply?: string;
  choices?: Array<{ message: { content: string } }>;
}

export class MiniMaxVisionClient {
  private config: MiniMaxConfig;

  constructor(config: MiniMaxConfig) {
    this.config = config;
  }

  async analyzeScreenshot(
    imagePath: string,
    prompt: string,
    context?: string
  ): Promise<VisionResult> {
    const imageData = await readFile(imagePath);
    const base64Image = imageData.toString('base64');
    const mimeType = 'image/png';

    const systemPrompt = `You are a UI analysis expert. Analyze screenshots and identify interactive elements.

Output MUST be valid JSON with this structure:
{
  "elements": [
    {
      "type": "button|input|link|select|checkbox|radio|textarea|image|text|unknown",
      "label": "element label or text",
      "bbox": [x1, y1, x2, y2],
      "confidence": 0.0-1.0
    }
  ],
  "pageDescription": "brief description of the page",
  "suggestedAction": "what action to take next based on the goal",
  "errors": ["any error messages visible on page"],
  "isComplete": false
}

bbox coordinates are pixel positions: [left, top, right, bottom].
Focus on elements relevant to the user's goal.`;

    const userPrompt = context
      ? `Goal: ${prompt}\n\nCurrent context: ${context}\n\nAnalyze this screenshot and identify relevant UI elements.`
      : `Goal: ${prompt}\n\nAnalyze this screenshot and identify relevant UI elements.`;

    const response = await this.callVisionAPI(base64Image, mimeType, systemPrompt, userPrompt);
    return this.parseVisionResponse(response);
  }

  private async callVisionAPI(
    base64Image: string,
    mimeType: string,
    systemPrompt: string,
    userPrompt: string
  ): Promise<string> {
    const url = `${this.config.apiHost}/v1/text/chatcompletion_v2`;

    const body = {
      model: 'MiniMax-VL-01',
      messages: [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: [
            { type: 'text', text: userPrompt },
            {
              type: 'image_url',
              image_url: { url: `data:${mimeType};base64,${base64Image}` },
            },
          ],
        },
      ],
      max_tokens: 4096,
      temperature: 0.1,
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.config.apiKey}`,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`MiniMax API error: ${response.status} - ${error}`);
    }

    const data = (await response.json()) as MiniMaxVisionResponse;

    if (data.base_resp?.status_code !== 0 && data.base_resp?.status_code !== undefined) {
      throw new Error(`MiniMax API error: ${data.base_resp.status_msg}`);
    }

    return data.choices?.[0]?.message?.content || data.reply || '';
  }

  private parseVisionResponse(response: string): VisionResult {
    // Extract JSON from response (may be wrapped in markdown code blocks)
    let jsonStr = response;

    const jsonMatch = response.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) {
      jsonStr = jsonMatch[1].trim();
    }

    try {
      const parsed = JSON.parse(jsonStr);
      return {
        elements: (parsed.elements || []).map(this.normalizeElement),
        pageDescription: parsed.pageDescription || '',
        suggestedAction: parsed.suggestedAction,
        errors: parsed.errors,
        isComplete: parsed.isComplete || false,
      };
    } catch {
      // If JSON parsing fails, return empty result with description
      console.warn('Failed to parse vision response as JSON:', response.slice(0, 200));
      return {
        elements: [],
        pageDescription: response.slice(0, 500),
        suggestedAction: undefined,
        errors: ['Failed to parse structured response'],
        isComplete: false,
      };
    }
  }

  private normalizeElement(el: Record<string, unknown>): Element {
    return {
      type: (el.type as Element['type']) || 'unknown',
      label: String(el.label || ''),
      bbox: (el.bbox as [number, number, number, number]) || [0, 0, 0, 0],
      confidence: typeof el.confidence === 'number' ? el.confidence : undefined,
      attributes: el.attributes as Record<string, string> | undefined,
    };
  }
}
