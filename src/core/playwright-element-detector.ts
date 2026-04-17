import type { Page } from 'playwright';
import type { Element, VisionResult } from './types.js';

interface DetectedElement {
  type: string;
  label: string;
  selector: string;
  bbox: [number, number, number, number];
  attributes: Record<string, string>;
}

export class PlaywrightElementDetector {
  private page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async detectElements(prompt?: string): Promise<VisionResult> {
    // Wait for page to be stable
    await this.page.waitForLoadState('domcontentloaded');

    const elements = await this.getAllInteractiveElements();
    const pageDescription = await this.getPageDescription();

    console.log(`[Detector] Found ${elements.length} raw elements`);

    // Filter elements based on prompt if provided
    const relevantElements = prompt
      ? this.filterByRelevance(elements, prompt)
      : elements;

    // Determine suggested action based on prompt
    const suggestedAction = prompt
      ? this.determineSuggestedAction(relevantElements, prompt)
      : undefined;

    return {
      elements: relevantElements.map(this.toElement),
      pageDescription,
      suggestedAction,
      errors: [],
      isComplete: false,
    };
  }

  private async getAllInteractiveElements(): Promise<DetectedElement[]> {
    // Use page.evaluate to get all visible interactive elements
    const rawElements = await this.page.evaluate(`
      (function() {
        var results = [];

        function isVisible(el) {
          var style = window.getComputedStyle(el);
          var rect = el.getBoundingClientRect();
          return (
            style.display !== 'none' &&
            style.visibility !== 'hidden' &&
            style.opacity !== '0' &&
            rect.width > 0 &&
            rect.height > 0
          );
        }

        function getLabel(el) {
          var text = (el.textContent || '').trim().slice(0, 100);
          var ariaLabel = el.getAttribute('aria-label') || '';
          var title = el.getAttribute('title') || '';
          var placeholder = el.placeholder || '';
          var name = el.getAttribute('name') || '';
          return ariaLabel || title || text || placeholder || name || 'unlabeled';
        }

        function getSelector(el) {
          if (el.id) return '#' + el.id;
          var name = el.getAttribute('name');
          if (name) return '[name="' + name + '"]';
          return el.tagName.toLowerCase();
        }

        function processElements(selector, type) {
          var elements = document.querySelectorAll(selector);
          for (var i = 0; i < elements.length && results.length < 100; i++) {
            var el = elements[i];
            if (!isVisible(el)) continue;
            var rect = el.getBoundingClientRect();
            results.push({
              type: type,
              label: getLabel(el),
              selector: getSelector(el),
              bbox: [rect.left, rect.top, rect.right, rect.bottom],
              attributes: {
                id: el.id || '',
                name: el.getAttribute('name') || '',
                type: el.getAttribute('type') || '',
                href: el.getAttribute('href') || '',
                placeholder: el.placeholder || ''
              }
            });
          }
        }

        processElements('button', 'button');
        processElements('input[type="submit"]', 'button');
        processElements('[role="button"]', 'button');
        processElements('a[href]', 'link');
        processElements('input[type="text"]', 'input');
        processElements('input[type="email"]', 'input');
        processElements('input[type="search"]', 'input');
        processElements('input:not([type])', 'input');
        processElements('input[type="password"]', 'input');
        processElements('textarea', 'textarea');
        processElements('select', 'select');
        processElements('input[type="checkbox"]', 'checkbox');

        return results;
      })()
    `);

    console.log('[Detector] Found ' + (rawElements as DetectedElement[]).length + ' visible elements');
    return rawElements as DetectedElement[];
  }

  private async getPageDescription(): Promise<string> {
    const title = await this.page.title();
    const url = this.page.url();
    return `Page: ${title} | URL: ${url}`;
  }

  private filterByRelevance(elements: DetectedElement[], prompt: string): DetectedElement[] {
    const promptLower = prompt.toLowerCase();
    const keywords = promptLower.split(/\s+/).filter(w => w.length > 2);

    // Score elements by relevance
    const scored = elements.map(el => {
      let score = 0;
      const labelLower = el.label.toLowerCase();
      const attrValues = Object.values(el.attributes).join(' ').toLowerCase();

      for (const keyword of keywords) {
        if (labelLower.includes(keyword)) score += 10;
        if (attrValues.includes(keyword)) score += 5;
      }

      // Boost certain element types based on prompt
      if (promptLower.includes('login') || promptLower.includes('sign in')) {
        if (el.type === 'button' && (labelLower.includes('login') || labelLower.includes('sign'))) score += 20;
        if (el.type === 'input' && el.attributes.inputType === 'password') score += 15;
        if (el.type === 'input' && (labelLower.includes('email') || labelLower.includes('user'))) score += 15;
      }

      // Boost registration flow elements
      if (promptLower.includes('register') || promptLower.includes('sign up') || promptLower.includes('inscription')) {
        // Primary CTA buttons (multi-language)
        if (labelLower.includes('start for free') || labelLower.includes('sign up') ||
            labelLower.includes('register') || labelLower.includes('create account') ||
            labelLower.includes('get started') || labelLower.includes('get evernote') ||
            labelLower.includes('inscription') ||  // French
            labelLower.includes('đăng ký')) score += 25;  // Vietnamese
        // Intermediate selection steps - exact matches to avoid footer links
        if (labelLower === 'for my productivity' || labelLower === 'for work' ||
            labelLower === 'for me' || labelLower === 'personal use') score += 20;
        if (el.type === 'input' && (labelLower.includes('email') || labelLower.includes('user'))) score += 15;
        if (el.type === 'input' && el.attributes.type === 'password') score += 15;
      }

      if (promptLower.includes('search')) {
        if (el.type === 'input' && (labelLower.includes('search') || el.attributes.type === 'search')) score += 20;
      }

      // Boost all interactive elements minimally to ensure they appear
      if (el.type === 'button' || el.type === 'input') score += 1;

      return { element: el, score };
    });

    // Sort by score and return top 30
    return scored
      .sort((a, b) => b.score - a.score)
      .slice(0, 30)
      .map(s => s.element);
  }

  private determineSuggestedAction(elements: DetectedElement[], prompt: string): string | undefined {
    const promptLower = prompt.toLowerCase();

    // Login flow
    if (promptLower.includes('login') || promptLower.includes('sign in')) {
      const loginBtn = elements.find(e =>
        e.type === 'button' &&
        (e.label.toLowerCase().includes('login') || e.label.toLowerCase().includes('sign'))
      );
      if (loginBtn) return `Click "${loginBtn.label}" button`;

      const emailInput = elements.find(e =>
        e.type === 'input' &&
        (e.label.toLowerCase().includes('email') || e.label.toLowerCase().includes('user'))
      );
      if (emailInput) return `Type email in "${emailInput.label}" field`;
    }

    // Click action
    if (promptLower.includes('click')) {
      const target = elements[0];
      if (target) return `Click "${target.label}"`;
    }

    // Search action
    if (promptLower.includes('search')) {
      const searchInput = elements.find(e => e.type === 'input');
      if (searchInput) return `Type search query in "${searchInput.label}"`;
    }

    return undefined;
  }

  private toElement(detected: DetectedElement): Element {
    return {
      type: detected.type as Element['type'],
      label: detected.label,
      bbox: detected.bbox,
      confidence: 1.0, // Playwright detection is deterministic
      attributes: detected.attributes,
    };
  }
}
