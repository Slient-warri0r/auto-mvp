"""
Browser Automation SDK - Python Version
========================================
Reusable module for browser automation with AdsPower, MiniMax AI, Gmail IMAP

Usage:
    from browser_automation import BrowserAutomation, MiniMaxAI, GmailChecker

Requirements:
    pip install playwright requests imap-tools

Setup:
    playwright install chromium
"""

import os
import re
import time
import json
import requests
from typing import Optional, Dict, List, Any
from dataclasses import dataclass, field
from datetime import datetime, timedelta

# Playwright import (lazy load)
playwright = None
sync_playwright = None


def _init_playwright():
    global playwright, sync_playwright
    if playwright is None:
        from playwright.sync_api import sync_playwright as sp
        sync_playwright = sp


# =============================================================================
# DATA CLASSES
# =============================================================================

@dataclass
class Element:
    type: str
    label: str
    bbox: tuple  # (x, y, width, height)
    attributes: Dict[str, str] = field(default_factory=dict)
    score: float = 0


@dataclass
class Action:
    type: str  # 'click', 'type', 'scroll', 'wait'
    target: Optional[Element] = None
    value: Optional[str] = None


@dataclass
class VerificationResult:
    found: bool
    code: Optional[str] = None
    link: Optional[str] = None
    subject: Optional[str] = None
    sender: Optional[str] = None
    full_text: Optional[str] = None


# =============================================================================
# ADSPOWER CLIENT
# =============================================================================

class AdsPowerClient:
    """AdsPower Local API Client"""

    def __init__(self, api_host: str = "http://local.adspower.net:50325"):
        self.api_host = api_host

    def start_profile(self, profile_id: str) -> Dict[str, str]:
        """Start AdsPower profile and return WebSocket endpoint"""
        # Check if already running
        check_url = f"{self.api_host}/api/v1/browser/active?user_id={profile_id}"
        check_res = requests.get(check_url).json()

        if check_res.get("data", {}).get("status") == "Active":
            # Stop and restart
            stop_url = f"{self.api_host}/api/v1/browser/stop?user_id={profile_id}"
            requests.get(stop_url)
            time.sleep(2)

        # Start profile
        start_url = f"{self.api_host}/api/v1/browser/start?user_id={profile_id}"
        start_res = requests.get(start_url).json()

        if start_res.get("code") != 0:
            raise Exception(f"AdsPower error: {start_res.get('msg')}")

        return {
            "ws_endpoint": start_res["data"]["ws"]["puppeteer"],
            "debug_port": start_res["data"].get("debug_port"),
        }

    def stop_profile(self, profile_id: str):
        """Stop AdsPower profile"""
        stop_url = f"{self.api_host}/api/v1/browser/stop?user_id={profile_id}"
        requests.get(stop_url)


# =============================================================================
# BROWSER AUTOMATION
# =============================================================================

class BrowserAutomation:
    """Main browser automation class with Playwright"""

    def __init__(self, headless: bool = False, timeout: int = 30000):
        self.headless = headless
        self.timeout = timeout
        self._playwright = None
        self._browser = None
        self._context = None
        self._page = None
        self._adspower = None

    def launch(self):
        """Launch regular browser"""
        _init_playwright()
        self._playwright = sync_playwright().__enter__()
        self._browser = self._playwright.chromium.launch(headless=self.headless)
        self._context = self._browser.new_context()
        self._page = self._context.new_page()
        return self._page

    def connect_adspower(self, profile_id: str, api_host: str = None) -> Any:
        """Connect to AdsPower browser profile"""
        _init_playwright()
        self._adspower = AdsPowerClient(api_host or "http://local.adspower.net:50325")
        result = self._adspower.start_profile(profile_id)

        self._playwright = sync_playwright().__enter__()
        self._browser = self._playwright.chromium.connect_over_cdp(result["ws_endpoint"])

        contexts = self._browser.contexts
        self._context = contexts[0] if contexts else self._browser.new_context()

        pages = self._context.pages
        self._page = pages[0] if pages else self._context.new_page()

        return self._page

    @property
    def page(self):
        return self._page

    def goto(self, url: str):
        """Navigate to URL"""
        self._page.goto(url, wait_until="networkidle", timeout=self.timeout)

    def detect_elements(self, prompt: str = None) -> List[Element]:
        """Detect interactive elements on page"""
        js_code = """
        () => {
            const results = [];
            const selectors = 'a, button, input, textarea, select, [role="button"], [onclick]';

            document.querySelectorAll(selectors).forEach((el) => {
                const rect = el.getBoundingClientRect();
                if (rect.width === 0 || rect.height === 0) return;
                if (rect.top < 0 || rect.top > window.innerHeight) return;

                const type = el.tagName.toLowerCase();
                const label = el.innerText?.slice(0, 50) ||
                    el.getAttribute('placeholder') ||
                    el.getAttribute('aria-label') ||
                    el.getAttribute('title') ||
                    el.getAttribute('name') || '';

                results.push({
                    type: type,
                    label: label.trim(),
                    bbox: [rect.x, rect.y, rect.width, rect.height],
                    attributes: {
                        id: el.id || null,
                        name: el.getAttribute('name'),
                        type: el.getAttribute('type'),
                        href: el.getAttribute('href'),
                    }
                });
            });

            return results.slice(0, 50);
        }
        """
        raw_elements = self._page.evaluate(js_code)

        elements = [
            Element(
                type=e["type"],
                label=e["label"],
                bbox=tuple(e["bbox"]),
                attributes=e["attributes"] or {},
            )
            for e in raw_elements
        ]

        # Score by prompt keywords
        if prompt:
            keywords = prompt.lower().split()
            for el in elements:
                text = f"{el.label} {el.attributes.get('name', '')} {el.attributes.get('id', '')}".lower()
                el.score = sum(1 for kw in keywords if kw in text)
            elements.sort(key=lambda x: x.score, reverse=True)

        return elements

    def click(self, element: Element):
        """Click on element by bbox"""
        x = element.bbox[0] + element.bbox[2] / 2
        y = element.bbox[1] + element.bbox[3] / 2
        self._page.mouse.click(x, y)

    def click_selector(self, selector: str):
        """Click by CSS selector"""
        self._page.click(selector, timeout=self.timeout)

    def type_text(self, element: Element, text: str):
        """Type text into element"""
        self.click(element)
        time.sleep(0.3)
        self._page.keyboard.type(text, delay=50)

    def fill(self, selector: str, text: str):
        """Fill input by selector"""
        self._page.fill(selector, text)

    def screenshot(self, path: str):
        """Take screenshot"""
        self._page.screenshot(path=path)

    def wait(self, ms: int):
        """Wait for timeout"""
        self._page.wait_for_timeout(ms)

    def get_text_content(self) -> str:
        """Get page text content"""
        return self._page.text_content("body") or ""

    def get_url(self) -> str:
        """Get current URL"""
        return self._page.url

    def scroll_to_bottom(self):
        """Scroll to bottom of page"""
        self._page.evaluate("window.scrollTo(0, document.body.scrollHeight)")

    def close(self, stop_adspower: bool = False):
        """Close browser"""
        if self._browser:
            self._browser.close()
        if self._playwright:
            self._playwright.__exit__(None, None, None)
        self._browser = None
        self._page = None


# =============================================================================
# MINIMAX AI CLIENT
# =============================================================================

class MiniMaxAI:
    """MiniMax AI for intelligent action decisions"""

    def __init__(self, api_key: str, model: str = "MiniMax-M2.7-highspeed"):
        self.api_key = api_key
        self.model = model
        self.base_url = "https://api.minimax.io/anthropic/v1/messages"

    def decide_action(
        self,
        elements: List[Element],
        goal: str,
        action_history: List[str] = None,
        current_url: str = ""
    ) -> Dict[str, Any]:
        """Analyze elements and decide next action"""
        action_history = action_history or []

        elements_list = "\n".join(
            f'{i + 1}. [{e.type}] "{e.label}" type="{e.attributes.get("type", "")}"'
            for i, e in enumerate(elements[:30])
        )

        history_text = ""
        if action_history:
            history_text = "\nActions taken:\n" + "\n".join(
                f"{i + 1}. {a}" for i, a in enumerate(action_history)
            )

        prompt = f"""Browser automation. Output JSON only.
Format: {{"action": {{"type": "click|type", "elementIndex": N, "value": "text"}}, "reasoning": "why", "isComplete": false}}
- elementIndex is 1-based
- If task done: {{"action": null, "reasoning": "done", "isComplete": true}}

Page: {current_url}
Goal: {goal}
{history_text}

Elements:
{elements_list}

Next action? JSON only."""

        try:
            response = requests.post(
                self.base_url,
                headers={
                    "x-api-key": self.api_key,
                    "anthropic-version": "2023-06-01",
                    "Content-Type": "application/json",
                },
                json={
                    "model": self.model,
                    "max_tokens": 1024,
                    "messages": [{"role": "user", "content": prompt}],
                },
            )

            data = response.json()
            text = ""
            for content in data.get("content", []):
                if content.get("type") == "text":
                    text = content.get("text", "")
                    break

            # Parse JSON
            json_match = re.search(r"\{[\s\S]*\}", text)
            if not json_match:
                return {"action": None, "reasoning": "Failed to parse", "is_complete": False}

            parsed = json.loads(json_match.group())

            action = None
            if parsed.get("action") and parsed["action"].get("elementIndex"):
                idx = parsed["action"]["elementIndex"] - 1
                if 0 <= idx < len(elements):
                    action = Action(
                        type=parsed["action"].get("type", "click"),
                        target=elements[idx],
                        value=parsed["action"].get("value"),
                    )

            return {
                "action": action,
                "reasoning": parsed.get("reasoning", ""),
                "is_complete": parsed.get("isComplete", False),
            }

        except Exception as e:
            print(f"MiniMax AI error: {e}")
            return {"action": None, "reasoning": str(e), "is_complete": False}


# =============================================================================
# GMAIL IMAP CHECKER
# =============================================================================

class GmailChecker:
    """Gmail IMAP checker for verification emails"""

    def __init__(self, user: str, password: str, host: str = "imap.gmail.com"):
        self.user = user
        self.password = password  # Google App Password
        self.host = host

    def check_for_email(
        self,
        to_email: str,
        max_age_minutes: int = 10,
        subject_contains: str = None,
    ) -> VerificationResult:
        """Check for verification email"""
        from imap_tools import MailBox, AND

        since_date = datetime.now() - timedelta(minutes=max_age_minutes)

        with MailBox(self.host).login(self.user, self.password) as mailbox:
            # Build criteria
            criteria = AND(seen=False, date_gte=since_date.date())

            for msg in mailbox.fetch(criteria, limit=50, reverse=True):
                # Check recipient
                to_addresses = [addr.lower() for addr in msg.to]
                to_match = any(to_email.lower().split("@")[0] in addr for addr in to_addresses)

                if not to_match:
                    continue

                # Check subject
                if subject_contains:
                    if subject_contains.lower() not in (msg.subject or "").lower():
                        continue

                text = msg.text or msg.html or ""

                # Extract verification code
                code = None
                code_match = re.search(r"(?:code|OTP)[:\s]+(\d{4,8})", text, re.I)
                if not code_match:
                    code_match = re.search(r"\b(\d{6})\b", text)
                if code_match:
                    code = code_match.group(1)

                # Extract verification link
                link = None
                link_match = re.search(
                    r"https?://[^\s<>\"]+(?:verify|confirm|activate|token=|code=)[^\s<>\"]*",
                    text,
                    re.I,
                )
                if link_match:
                    link = link_match.group().rstrip("<>\"'")

                return VerificationResult(
                    found=True,
                    code=code,
                    link=link,
                    subject=msg.subject,
                    sender=msg.from_,
                    full_text=text[:1000],
                )

        return VerificationResult(found=False)

    def wait_for_email(
        self,
        to_email: str,
        timeout: int = 120,
        poll_interval: int = 10,
        max_age_minutes: int = 10,
        subject_contains: str = None,
    ) -> VerificationResult:
        """Wait for verification email with polling"""
        start_time = time.time()

        while time.time() - start_time < timeout:
            result = self.check_for_email(to_email, max_age_minutes, subject_contains)
            if result.found:
                return result
            time.sleep(poll_interval)

        return VerificationResult(found=False)


# =============================================================================
# HIGH-LEVEL FUNCTIONS
# =============================================================================

def auto_fill_form(automation: BrowserAutomation, fields: Dict[str, str]):
    """Auto-fill form using selector -> value mapping"""
    for selector, value in fields.items():
        try:
            automation.fill(selector, value)
        except Exception as e:
            print(f"Warning: Failed to fill {selector}: {e}")


def post_to_forum(
    automation: BrowserAutomation,
    forum_url: str,
    title: str,
    content: str,
    tags: str = None,
    login: Dict[str, str] = None,
) -> Dict[str, Any]:
    """Post to bbPress forum"""
    page = automation.page

    # Login if needed
    if login:
        automation.goto(login.get("login_url", forum_url))
        automation.wait(2000)

        body_text = automation.get_text_content()
        if "Déconnexion" not in body_text and "Logout" not in body_text:
            try:
                # Try common login selectors
                for email_sel in ["#login_email", "#user_login", "input[name='log']"]:
                    try:
                        automation.fill(email_sel, login["username"])
                        break
                    except:
                        continue

                for pass_sel in ["#login_pass", "#user_pass", "input[name='pwd']"]:
                    try:
                        automation.fill(pass_sel, login["password"])
                        break
                    except:
                        continue

                for btn_sel in ["#login_button", "#wp-submit", "button[type='submit']"]:
                    try:
                        automation.click_selector(btn_sel)
                        break
                    except:
                        continue

                automation.wait(3000)
            except Exception as e:
                print(f"Login warning: {e}")

    # Go to forum
    automation.goto(forum_url)
    automation.wait(2000)

    # Scroll to form
    automation.scroll_to_bottom()
    automation.wait(1000)

    # Fill form
    try:
        automation.fill("#bbp_topic_title", title)
        automation.fill("#bbp_topic_content", content)

        if tags:
            automation.fill("#bbp_topic_tags", tags)

        # Submit
        automation.click_selector("#bbp_topic_submit")
        automation.wait(5000)

        new_url = automation.get_url()
        if "/topic/" in new_url:
            return {"success": True, "post_url": new_url, "message": "Topic created"}

        return {"success": False, "message": "Creation unclear"}

    except Exception as e:
        return {"success": False, "message": str(e)}


# =============================================================================
# EXAMPLE USAGE
# =============================================================================

if __name__ == "__main__":
    print("""
Browser Automation SDK - Python
================================

Example usage:

    from browser_automation import BrowserAutomation, MiniMaxAI, GmailChecker

    # 1. Basic browser
    auto = BrowserAutomation()
    auto.launch()
    auto.goto("https://example.com")
    auto.close()

    # 2. AdsPower
    auto = BrowserAutomation()
    auto.connect_adspower("profile-id")
    auto.goto("https://example.com")
    auto.close()

    # 3. Post to forum
    from browser_automation import post_to_forum

    auto = BrowserAutomation()
    auto.connect_adspower("profile-id")

    result = post_to_forum(
        auto,
        "https://forum.com/section/",
        title="My Post",
        content="Content here...",
        login={"username": "user", "password": "pass"}
    )
    print(result)

    # 4. Email verification
    gmail = GmailChecker("email@gmail.com", "app-password")
    result = gmail.wait_for_email("test@domain.com", timeout=120)
    if result.found:
        print(f"Code: {result.code}")
        print(f"Link: {result.link}")

Environment variables:
    ADSPOWER_PROFILE_ID
    MINIMAX_API_KEY
    GMAIL_USER
    GMAIL_APP_PASSWORD
""")
