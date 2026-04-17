#!/usr/bin/env python3
"""
zepodcast.com - bbPress forum automation (Playwright version)

Based on browser_automation.py library using Playwright instead of Selenium.

Public functions:
- login(username, password, profile_id) -> ZepodcastService | None
- quick_login(...) -> alias for login()
- create_post(content, url, title, **kwargs) -> dict

Usage:
    from zepodcast_service import login, create_post

    # Login
    service = login("user@email.com", "password", profile_id="adspower-id")

    # Create post
    result = service.create_post(
        content="My post content",
        title="My Topic Title",
        forum_url="https://zepodcast.com/forums/forum/latelier-des-podcasteurs/"
    )
"""

import time
from typing import Optional, Dict, Any
from browser_automation import BrowserAutomation, AdsPowerClient


BASE_URL = "https://zepodcast.com"
LOGIN_URL = f"{BASE_URL}/se-connecter/"
FORUM_URL = f"{BASE_URL}/forum/"


class ZepodcastService:
    """Zepodcast bbPress forum service using Playwright."""

    def __init__(self, browser: BrowserAutomation, wait_timeout: int = 20):
        self.browser = browser
        self.wait_timeout = wait_timeout * 1000  # Convert to ms for Playwright
        self.last_url = ""
        self._logged_in = False

    def close(self):
        """Close browser."""
        try:
            self.browser.close()
        except Exception:
            pass

    def get_current_url(self) -> str:
        """Get current page URL."""
        try:
            return self.browser.get_url()
        except Exception:
            return self.last_url

    def _is_logged_in(self) -> bool:
        """Check if logged in by looking for logout link or user menu."""
        page = self.browser.page
        if not page:
            return False

        selectors = [
            "a[href*='logout']",
            "a[href*='wp-login.php?action=logout']",
            ".logout",
            "#wp-admin-bar-logout",
            "a:has-text('Déconnexion')",
        ]

        for sel in selectors:
            try:
                if page.locator(sel).first.is_visible(timeout=1000):
                    return True
            except Exception:
                continue

        # Also check page content
        try:
            body = self.browser.get_text_content()
            if "Déconnexion" in body or "Mon compte" in body:
                return True
        except Exception:
            pass

        return False

    def login(self, username: str, password: str) -> bool:
        """
        Login to zepodcast.com via popup modal or login page.

        Args:
            username: Email or username
            password: Account password

        Returns:
            bool: True if login successful
        """
        page = self.browser.page
        if not page:
            print("[Zepodcast] No page available")
            return False

        # Navigate to base URL
        self.browser.goto(BASE_URL)
        self.browser.wait(3000)
        print(f"[Zepodcast] Base URL: {self.browser.get_url()}")

        if self._is_logged_in():
            print("[Zepodcast] Already logged in")
            self._logged_in = True
            return True

        try:
            # Try to find and click "Se connecter" link to open modal
            login_link_selectors = [
                "a[href='#login-form']",
                ".td-menu-login-section a",
                "a:has-text('Se connecter')",
                "a:has-text('Connexion')",
            ]

            login_link_clicked = False
            for sel in login_link_selectors:
                try:
                    link = page.locator(sel).first
                    if link.is_visible(timeout=2000):
                        link.click()
                        login_link_clicked = True
                        print(f"[Zepodcast] Clicked login link: {sel}")
                        break
                except Exception:
                    continue

            if login_link_clicked:
                self.browser.wait(3000)  # Wait for modal animation
                page.evaluate("window.scrollTo(0, 0)")
                self.browser.wait(1000)

            # Try modal login form first
            modal_login = self._try_modal_login(username, password)
            if modal_login:
                return True

            # If modal didn't work, try direct login page
            print("[Zepodcast] Trying direct login page...")
            self.browser.goto(LOGIN_URL)
            self.browser.wait(2000)

            return self._try_form_login(username, password)

        except Exception as e:
            print(f"[Zepodcast] Login failed: {e}")
            return False

    def _try_modal_login(self, username: str, password: str) -> bool:
        """Try to login via modal form."""
        page = self.browser.page

        # Modal selectors
        username_selectors = ["#login_email", "input[name='login_email']"]
        password_selectors = ["#login_pass", "input[name='login_pass']"]
        submit_selectors = ["#login_button", "button[name='login_button']"]

        # Find username input
        username_input = None
        for sel in username_selectors:
            try:
                el = page.locator(sel)
                if el.is_visible(timeout=2000):
                    username_input = el
                    break
            except Exception:
                continue

        if not username_input:
            return False

        # Fill username
        username_input.clear()
        username_input.fill(username)
        print(f"[Zepodcast] Username entered: {username}")
        self.browser.wait(500)

        # Find and fill password
        for sel in password_selectors:
            try:
                pwd = page.locator(sel)
                if pwd.is_visible(timeout=1000):
                    pwd.clear()
                    pwd.fill(password)
                    print("[Zepodcast] Password entered")
                    break
            except Exception:
                continue

        self.browser.wait(500)

        # Click submit
        for sel in submit_selectors:
            try:
                btn = page.locator(sel)
                if btn.is_visible(timeout=1000):
                    btn.click()
                    print("[Zepodcast] Login button clicked")
                    break
            except Exception:
                continue

        self.browser.wait(5000)

        if self._is_logged_in():
            print("[Zepodcast] Login successful (modal)")
            self._logged_in = True
            return True

        return False

    def _try_form_login(self, username: str, password: str) -> bool:
        """Try to login via standard WordPress login form."""
        page = self.browser.page

        # WordPress login selectors
        username_selectors = ["#user_login", "input[name='log']", "#username"]
        password_selectors = ["#user_pass", "input[name='pwd']", "#password"]
        submit_selectors = ["#wp-submit", "input[type='submit']", "button[type='submit']"]

        # Fill username
        for sel in username_selectors:
            try:
                el = page.locator(sel)
                if el.is_visible(timeout=2000):
                    el.clear()
                    el.fill(username)
                    print(f"[Zepodcast] Username entered: {username}")
                    break
            except Exception:
                continue

        self.browser.wait(500)

        # Fill password
        for sel in password_selectors:
            try:
                el = page.locator(sel)
                if el.is_visible(timeout=1000):
                    el.clear()
                    el.fill(password)
                    print("[Zepodcast] Password entered")
                    break
            except Exception:
                continue

        self.browser.wait(500)

        # Submit
        for sel in submit_selectors:
            try:
                btn = page.locator(sel)
                if btn.is_visible(timeout=1000):
                    btn.click()
                    print("[Zepodcast] Submit clicked")
                    break
            except Exception:
                continue

        self.browser.wait(5000)

        if self._is_logged_in():
            print("[Zepodcast] Login successful")
            self._logged_in = True
            return True

        print("[Zepodcast] Login failed")
        return False

    def create_post(
        self,
        content: str,
        url: Optional[str] = None,
        title: Optional[str] = None,
        forum_url: Optional[str] = None,
        tags: Optional[str] = None,
        **kwargs,
    ) -> Dict[str, Any]:
        """
        Create a topic post on zepodcast forum (bbPress).

        Args:
            content: Post body content
            url: URL to include in content (optional)
            title: Post title/topic subject
            forum_url: Forum URL to post to (required)
            tags: Comma-separated tags (optional)

        Returns:
            dict with success, url, error keys
        """
        page = self.browser.page

        if not forum_url:
            return {"success": False, "error": "forum_url is required"}

        # Build full content with URL if provided
        full_content = content or ""
        if url and url not in full_content:
            full_content = f"{full_content}\n\n{url}"

        try:
            # Navigate to forum
            self.browser.goto(forum_url)
            self.browser.wait(3000)

            if not self._is_logged_in():
                return {"success": False, "error": "Not logged in"}

            # Scroll to bottom where form usually is
            page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
            self.browser.wait(1000)

            # Check if form is visible, if not look for "New Topic" button
            form_visible = False
            try:
                form_visible = page.locator("#bbp_topic_title, #bbp-topic-form").is_visible(timeout=2000)
            except Exception:
                pass

            if not form_visible:
                # Click new topic button
                new_topic_selectors = [
                    "a:has-text('Nouveau sujet')",
                    "a:has-text('New Topic')",
                    ".bbp-topic-form-link",
                ]
                for sel in new_topic_selectors:
                    try:
                        btn = page.locator(sel).first
                        if btn.is_visible(timeout=2000):
                            btn.click()
                            print("[Zepodcast] Clicked new topic button")
                            self.browser.wait(2000)
                            break
                    except Exception:
                        continue

            # Fill title
            title_selectors = [
                "#bbp_topic_title",
                "input[name='bbp_topic_title']",
                "input[name='topic_title']",
            ]
            title_filled = False
            for sel in title_selectors:
                try:
                    el = page.locator(sel)
                    if el.is_visible(timeout=2000):
                        el.clear()
                        el.fill(title or "Untitled Topic")
                        title_filled = True
                        print(f"[Zepodcast] Title entered: {title}")
                        break
                except Exception:
                    continue

            if not title_filled:
                print("[Zepodcast] Warning: Title field not found")

            # Fill content
            content_selectors = [
                "#bbp_topic_content",
                "textarea[name='bbp_topic_content']",
                "textarea[name='topic_content']",
            ]
            content_filled = False
            for sel in content_selectors:
                try:
                    el = page.locator(sel)
                    if el.is_visible(timeout=2000):
                        el.clear()
                        el.fill(full_content)
                        content_filled = True
                        print(f"[Zepodcast] Content entered ({len(full_content)} chars)")
                        break
                except Exception:
                    continue

            if not content_filled:
                return {"success": False, "error": "Content editor not found"}

            # Fill tags if provided
            if tags:
                tag_selectors = ["#bbp_topic_tags", "input[name='bbp_topic_tags']"]
                for sel in tag_selectors:
                    try:
                        el = page.locator(sel)
                        if el.is_visible(timeout=1000):
                            el.fill(tags)
                            print(f"[Zepodcast] Tags entered: {tags}")
                            break
                    except Exception:
                        continue

            self.browser.wait(1000)

            # Submit
            submit_selectors = [
                "#bbp_topic_submit",
                "button[name='bbp_topic_submit']",
                "input[type='submit'][name='bbp_topic_submit']",
                "button[type='submit']:has-text('Envoyer')",
            ]
            for sel in submit_selectors:
                try:
                    btn = page.locator(sel)
                    if btn.is_visible(timeout=2000):
                        btn.scroll_into_view_if_needed()
                        self.browser.wait(500)
                        btn.click()
                        print("[Zepodcast] Submit clicked")
                        break
                except Exception:
                    continue

            self.browser.wait(5000)
            self.last_url = self.browser.get_url()

            # Check success
            if "/topic/" in self.last_url:
                print(f"[Zepodcast] Topic created: {self.last_url}")
                return {"success": True, "url": self.last_url}

            return {
                "success": False,
                "error": "Post may not have published",
                "url": self.last_url,
            }

        except Exception as e:
            return {"success": False, "error": str(e)[:200]}

    def screenshot(self, path: str):
        """Take screenshot."""
        self.browser.screenshot(path)


# =============================================================================
# PUBLIC FUNCTIONS
# =============================================================================


def login(
    username: str,
    password: str,
    profile_id: Optional[str] = None,
    headless: bool = False,
) -> Optional[ZepodcastService]:
    """
    Build and authenticate a ZepodcastService.

    Args:
        username: Email or username
        password: Account password
        profile_id: AdsPower profile ID (optional, recommended)
        headless: Run browser in headless mode

    Returns:
        ZepodcastService if login successful, None otherwise
    """
    browser = BrowserAutomation(headless=headless)

    try:
        if profile_id:
            browser.connect_adspower(profile_id)
        else:
            browser.launch()

        service = ZepodcastService(browser)

        if service.login(username, password):
            return service
        else:
            service.close()
            return None

    except Exception as e:
        print(f"[Zepodcast] Failed to create service: {e}")
        try:
            browser.close()
        except Exception:
            pass
        return None


def quick_login(
    username: str,
    password: str,
    profile_id: Optional[str] = None,
) -> Optional[ZepodcastService]:
    """Alias for login()."""
    return login(username, password, profile_id)


def create_post(
    username: str,
    password: str,
    content: str,
    title: str,
    forum_url: str,
    profile_id: Optional[str] = None,
    url: Optional[str] = None,
    tags: Optional[str] = None,
    keep_open: bool = False,
) -> Dict[str, Any]:
    """
    Quick function to login and create a post.

    Args:
        username: Account username/email
        password: Account password
        content: Post content
        title: Post title
        forum_url: Forum URL to post to
        profile_id: AdsPower profile ID
        url: URL to include in post
        tags: Tags for the post
        keep_open: Keep browser open after posting

    Returns:
        dict with success, url, error
    """
    service = login(username, password, profile_id)

    if not service:
        return {"success": False, "error": "Login failed"}

    try:
        result = service.create_post(
            content=content,
            title=title,
            forum_url=forum_url,
            url=url,
            tags=tags,
        )
        return result
    finally:
        if not keep_open:
            service.close()


# =============================================================================
# EXAMPLE
# =============================================================================

if __name__ == "__main__":
    print("""
Zepodcast Service (Playwright)
==============================

Usage:
    from zepodcast_service import login, create_post

    # Method 1: Login then post
    service = login("user@email.com", "password", profile_id="xxx")
    if service:
        result = service.create_post(
            content="My content here",
            title="My Topic",
            forum_url="https://zepodcast.com/forums/forum/latelier-des-podcasteurs/"
        )
        print(result)
        service.close()

    # Method 2: Quick post
    result = create_post(
        username="user@email.com",
        password="password",
        content="My content",
        title="My Topic",
        forum_url="https://zepodcast.com/forums/forum/latelier-des-podcasteurs/",
        profile_id="adspower-id"
    )
    print(result)

Forum URLs:
    - L'atelier des podcasteurs: https://zepodcast.com/forums/forum/latelier-des-podcasteurs/
    - Annonces: https://zepodcast.com/forums/forum/annonces/
    - General: https://zepodcast.com/forum/
""")
