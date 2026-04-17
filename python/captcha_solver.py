#!/usr/bin/env python3
"""
CAPTCHA Solver - 2captcha/anticaptcha integration

Environment variables:
- CAPTCHA_SERVICE: "2captcha" | "anticaptcha" (default: 2captcha)
- CAPTCHA_API_KEY: API key for the service

Usage:
    from captcha_solver import CaptchaSolver, solve_recaptcha_v2

    # Method 1: Class instance
    solver = CaptchaSolver(api_key="your-key", service="2captcha")
    result = solver.solve_recaptcha_v2(site_key="...", page_url="...")

    # Method 2: Quick function
    result = solve_recaptcha_v2(site_key="...", page_url="...")
"""

import os
import time
import requests
from typing import Optional, Dict, Any
from dataclasses import dataclass


@dataclass
class CaptchaSolveResult:
    success: bool
    token: Optional[str] = None
    error: Optional[str] = None
    cost: Optional[float] = None


class CaptchaSolver:
    """CAPTCHA solving via 2captcha or anticaptcha services."""

    def __init__(
        self,
        api_key: Optional[str] = None,
        service: Optional[str] = None,
    ):
        self.api_key = api_key or os.getenv("CAPTCHA_API_KEY", "")
        self.service = service or os.getenv("CAPTCHA_SERVICE", "2captcha")

        if not self.api_key:
            print("[CaptchaSolver] Warning: No API key. Set CAPTCHA_API_KEY env var.")

    def solve_recaptcha_v2(
        self,
        site_key: str,
        page_url: str,
        invisible: bool = False,
        timeout: int = 120,
    ) -> CaptchaSolveResult:
        """
        Solve reCAPTCHA v2.

        Args:
            site_key: The reCAPTCHA site key (data-sitekey attribute)
            page_url: URL of the page with CAPTCHA
            invisible: Whether it's invisible reCAPTCHA
            timeout: Max seconds to wait for solution

        Returns:
            CaptchaSolveResult with token or error
        """
        if not self.api_key:
            return CaptchaSolveResult(success=False, error="No API key configured")

        print(f"[CaptchaSolver] Solving reCAPTCHA v2 via {self.service}...")
        print(f"  Site key: {site_key[:30]}...")
        print(f"  Page URL: {page_url}")

        try:
            if self.service == "2captcha":
                return self._solve_2captcha(site_key, page_url, invisible, timeout)
            elif self.service == "anticaptcha":
                return self._solve_anticaptcha(site_key, page_url, invisible, timeout)
            else:
                return CaptchaSolveResult(
                    success=False, error=f"Unknown service: {self.service}"
                )
        except Exception as e:
            return CaptchaSolveResult(success=False, error=str(e))

    def _solve_2captcha(
        self,
        site_key: str,
        page_url: str,
        invisible: bool,
        timeout: int,
    ) -> CaptchaSolveResult:
        """2captcha.com API implementation."""
        # Step 1: Submit task
        print("[2captcha] Submitting task...")
        params = {
            "key": self.api_key,
            "method": "userrecaptcha",
            "googlekey": site_key,
            "pageurl": page_url,
            "json": "1",
        }
        if invisible:
            params["invisible"] = "1"

        resp = requests.get("https://2captcha.com/in.php", params=params)
        data = resp.json()

        if data.get("status") != 1:
            return CaptchaSolveResult(
                success=False, error=data.get("request", "Submit failed")
            )

        task_id = data["request"]
        print(f"[2captcha] Task ID: {task_id}")

        # Step 2: Poll for result
        max_attempts = timeout // 5
        for i in range(max_attempts):
            time.sleep(5)
            print(f"[2captcha] Checking result... ({(i + 1) * 5}s)")

            resp = requests.get(
                "https://2captcha.com/res.php",
                params={
                    "key": self.api_key,
                    "action": "get",
                    "id": task_id,
                    "json": "1",
                },
            )
            data = resp.json()

            if data.get("status") == 1:
                print("[2captcha] CAPTCHA solved!")
                return CaptchaSolveResult(
                    success=True,
                    token=data["request"],
                    cost=0.003,  # ~$0.003 per reCAPTCHA v2
                )

            if data.get("request") != "CAPCHA_NOT_READY":
                return CaptchaSolveResult(success=False, error=data.get("request"))

        return CaptchaSolveResult(success=False, error="Timeout waiting for solution")

    def _solve_anticaptcha(
        self,
        site_key: str,
        page_url: str,
        invisible: bool,
        timeout: int,
    ) -> CaptchaSolveResult:
        """anti-captcha.com API implementation."""
        # Step 1: Create task
        print("[anticaptcha] Creating task...")
        resp = requests.post(
            "https://api.anti-captcha.com/createTask",
            json={
                "clientKey": self.api_key,
                "task": {
                    "type": "RecaptchaV2TaskProxyless",
                    "websiteURL": page_url,
                    "websiteKey": site_key,
                    "isInvisible": invisible,
                },
            },
        )
        data = resp.json()

        if data.get("errorId") != 0:
            return CaptchaSolveResult(
                success=False, error=data.get("errorDescription", "Create task failed")
            )

        task_id = data["taskId"]
        print(f"[anticaptcha] Task ID: {task_id}")

        # Step 2: Poll for result
        max_attempts = timeout // 5
        for i in range(max_attempts):
            time.sleep(5)
            print(f"[anticaptcha] Checking result... ({(i + 1) * 5}s)")

            resp = requests.post(
                "https://api.anti-captcha.com/getTaskResult",
                json={"clientKey": self.api_key, "taskId": task_id},
            )
            data = resp.json()

            if data.get("status") == "ready":
                print("[anticaptcha] CAPTCHA solved!")
                return CaptchaSolveResult(
                    success=True,
                    token=data["solution"]["gRecaptchaResponse"],
                    cost=data.get("cost"),
                )

            if data.get("errorId") != 0:
                return CaptchaSolveResult(
                    success=False, error=data.get("errorDescription")
                )

        return CaptchaSolveResult(success=False, error="Timeout waiting for solution")

    def get_balance(self) -> Optional[float]:
        """Get account balance."""
        try:
            if self.service == "2captcha":
                resp = requests.get(
                    "https://2captcha.com/res.php",
                    params={"key": self.api_key, "action": "getbalance", "json": "1"},
                )
                data = resp.json()
                return float(data["request"]) if data.get("status") == 1 else None
            else:
                resp = requests.post(
                    "https://api.anti-captcha.com/getBalance",
                    json={"clientKey": self.api_key},
                )
                data = resp.json()
                return data.get("balance") if data.get("errorId") == 0 else None
        except Exception:
            return None


# =============================================================================
# HELPER FUNCTIONS
# =============================================================================


def extract_recaptcha_site_key(page) -> Optional[str]:
    """Extract reCAPTCHA siteKey from Playwright page."""
    try:
        # Try data-sitekey attribute
        el = page.locator("[data-sitekey]").first
        if el.is_visible(timeout=1000):
            return el.get_attribute("data-sitekey")
    except Exception:
        pass

    try:
        # Try iframe src
        iframe = page.locator('iframe[src*="recaptcha"]').first
        src = iframe.get_attribute("src")
        if src and "k=" in src:
            import re
            match = re.search(r"[?&]k=([^&]+)", src)
            if match:
                return match.group(1)
    except Exception:
        pass

    return None


def inject_recaptcha_token(page, token: str) -> bool:
    """Inject solved reCAPTCHA token into page."""
    try:
        page.evaluate(
            """(token) => {
            const textarea = document.querySelector('textarea[name="g-recaptcha-response"]');
            if (textarea) {
                textarea.value = token;
                textarea.style.display = 'block';
            }
            // Try callback
            const callback = window.___grecaptcha_cfg?.clients?.[0]?.o?.callback;
            if (typeof callback === 'function') {
                callback(token);
            }
        }""",
            token,
        )
        return True
    except Exception:
        return False


# =============================================================================
# CONVENIENCE FUNCTIONS
# =============================================================================

_default_solver: Optional[CaptchaSolver] = None


def get_solver() -> CaptchaSolver:
    """Get default solver instance."""
    global _default_solver
    if _default_solver is None:
        _default_solver = CaptchaSolver()
    return _default_solver


def solve_recaptcha_v2(
    site_key: str,
    page_url: str,
    invisible: bool = False,
    api_key: Optional[str] = None,
    service: Optional[str] = None,
) -> CaptchaSolveResult:
    """
    Quick function to solve reCAPTCHA v2.

    Args:
        site_key: The reCAPTCHA site key
        page_url: URL of the page
        invisible: Whether invisible reCAPTCHA
        api_key: Optional API key override
        service: Optional service override ("2captcha" or "anticaptcha")

    Returns:
        CaptchaSolveResult with token or error
    """
    if api_key or service:
        solver = CaptchaSolver(api_key=api_key, service=service)
    else:
        solver = get_solver()

    return solver.solve_recaptcha_v2(site_key, page_url, invisible)


# =============================================================================
# EXAMPLE
# =============================================================================

if __name__ == "__main__":
    print("""
CAPTCHA Solver
==============

Environment variables:
  CAPTCHA_API_KEY  - Your 2captcha or anticaptcha API key
  CAPTCHA_SERVICE  - "2captcha" (default) or "anticaptcha"

Usage:
    from captcha_solver import CaptchaSolver, solve_recaptcha_v2

    # Quick function
    result = solve_recaptcha_v2(
        site_key="6LdXXX...",
        page_url="https://example.com/register"
    )
    if result.success:
        print(f"Token: {result.token}")
    else:
        print(f"Error: {result.error}")

    # With Playwright
    from captcha_solver import extract_recaptcha_site_key, inject_recaptcha_token

    site_key = extract_recaptcha_site_key(page)
    result = solve_recaptcha_v2(site_key, page.url)
    if result.success:
        inject_recaptcha_token(page, result.token)
""")

    # Check balance if API key is set
    solver = CaptchaSolver()
    balance = solver.get_balance()
    if balance is not None:
        print(f"Current balance: ${balance:.3f}")
    else:
        print("No API key configured or invalid key")
