"""
Hatena.ne.jp Automation
=======================
Login, Post Blog, Comment on Hatena services

Usage:
    from hatena_automation import HatenaAutomation

    hatena = HatenaAutomation()
    hatena.connect_adspower("profile-id")
    hatena.login("username", "password")
    hatena.create_blog_post("Title", "Content")
    hatena.add_bookmark_comment("https://example.com", "My comment")

Requirements:
    pip install playwright requests
    playwright install chromium
"""

import os
import time
import re
from typing import Optional, Dict, Any
from dataclasses import dataclass
from browser_automation import BrowserAutomation, AdsPowerClient


@dataclass
class HatenaConfig:
    """Hatena configuration"""
    username: str
    password: str
    blog_id: Optional[str] = None  # your-blog-id.hatenablog.com


class HatenaAutomation:
    """Hatena.ne.jp automation for login, blog posting, and commenting"""

    # URLs
    LOGIN_URL = "https://www.hatena.ne.jp/login"
    BLOG_HOME = "https://blog.hatena.ne.jp/"
    BLOG_EDIT = "https://blog.hatena.ne.jp/my/edit"
    BOOKMARK_URL = "https://b.hatena.ne.jp/"
    REGISTER_URL = "https://www.hatena.ne.jp/register"

    def __init__(self, headless: bool = False):
        self.browser = BrowserAutomation(headless=headless)
        self._logged_in = False
        self._blog_id = None

    def connect_adspower(self, profile_id: str, api_host: str = None):
        """Connect to AdsPower browser profile"""
        self.browser.connect_adspower(profile_id, api_host)
        return self

    def launch(self):
        """Launch regular browser (without AdsPower)"""
        self.browser.launch()
        return self

    # =========================================================================
    # LOGIN / REGISTER
    # =========================================================================

    def login(self, username: str, password: str) -> bool:
        """
        Login to Hatena with username/email and password

        Args:
            username: Hatena ID or email
            password: Account password

        Returns:
            bool: True if login successful
        """
        print(f"[Hatena] Logging in as {username}...")

        self.browser.goto(self.LOGIN_URL)
        self.browser.wait(2000)

        # Fill login form
        try:
            self.browser.fill("#username", username)
            self.browser.fill("#password", password)
            self.browser.wait(500)

            # Click login button
            self.browser.click_selector('button[type="submit"], input[type="submit"], button:has-text("Login")')
            self.browser.wait(3000)

            # Check if login successful
            current_url = self.browser.get_url()
            body_text = self.browser.get_text_content()

            if "login" not in current_url.lower() and "error" not in body_text.lower():
                self._logged_in = True
                print("[Hatena] Login successful!")
                return True
            else:
                print("[Hatena] Login failed - check credentials")
                return False

        except Exception as e:
            print(f"[Hatena] Login error: {e}")
            return False

    def is_logged_in(self) -> bool:
        """Check if currently logged in"""
        body_text = self.browser.get_text_content()
        # Check for logout link or user menu
        return "ログアウト" in body_text or "logout" in body_text.lower() or self._logged_in

    def register_google_oauth(
        self,
        wait_for_login: int = 120
    ) -> Dict[str, Any]:
        """
        Register Hatena account via Google OAuth (bypasses CAPTCHA)

        Args:
            wait_for_login: Seconds to wait for user to login with Google

        Returns:
            dict: Registration result
        """
        print("[Hatena] Registering via Google OAuth...")

        self.browser.goto(self.REGISTER_URL)
        self.browser.wait(3000)

        page = self.browser.page

        try:
            # Scroll to make OAuth buttons visible
            page.evaluate("window.scrollTo(0, 400)")
            self.browser.wait(1000)

            # Find Google iframe (Google Sign In button is rendered in iframe)
            print("   Finding Google Sign In button...")
            google_iframe = page.locator('iframe[src*="accounts.google.com"]')

            if google_iframe.is_visible(timeout=5000):
                box = google_iframe.bounding_box()
                if box:
                    # Click center of iframe
                    click_x = box["x"] + box["width"] / 2
                    click_y = box["y"] + box["height"] / 2
                    print(f"   Found at ({click_x:.0f}, {click_y:.0f})")

                    page.mouse.click(click_x, click_y)
                    print("   ✓ Clicked Google Sign In")
                    self.browser.wait(5000)

                    current_url = self.browser.get_url()
                    self.browser.screenshot("./screenshots/hatena-google-oauth.png")

                    # Check if redirected to Google
                    if "google.com" in current_url or "accounts.google" in current_url:
                        print("\n   ✅ Redirected to Google login!")
                        print(f"   Please login with Google account...")
                        print(f"   Waiting {wait_for_login}s...")

                        # Wait for Google OAuth to complete
                        for i in range(wait_for_login // 2):
                            self.browser.wait(2000)
                            new_url = self.browser.get_url()

                            # Check if redirected back to Hatena
                            if "hatena.ne.jp" in new_url and "register" not in new_url:
                                self.browser.screenshot("./screenshots/hatena-google-success.png")
                                print("\n   ✅ Google OAuth complete!")

                                # Check if logged in
                                body_text = self.browser.get_text_content()
                                if "ログアウト" in body_text or "logout" in body_text.lower():
                                    self._logged_in = True
                                    return {
                                        "success": True,
                                        "message": "Successfully registered via Google OAuth!",
                                        "url": new_url,
                                        "logged_in": True,
                                        "screenshot": "./screenshots/hatena-google-success.png"
                                    }
                                else:
                                    return {
                                        "success": True,
                                        "message": "Google OAuth complete - check if registration finished",
                                        "url": new_url,
                                        "screenshot": "./screenshots/hatena-google-success.png"
                                    }

                            if i % 15 == 14:
                                print(f"   ... waiting ({(i+1)*2}s)")

                        # Timeout - still on Google page
                        return {
                            "success": False,
                            "message": "Timeout waiting for Google login - please login manually",
                            "url": self.browser.get_url(),
                            "screenshot": "./screenshots/hatena-google-oauth.png"
                        }

                    else:
                        return {
                            "success": False,
                            "message": "Did not redirect to Google - try again",
                            "url": current_url
                        }
            else:
                print("   Google iframe not found")
                return {
                    "success": False,
                    "message": "Google Sign In button not found on page"
                }

        except Exception as e:
            self.browser.screenshot("./screenshots/hatena-google-error.png")
            return {"success": False, "message": str(e)}

    def register(
        self,
        username: str,
        password: str,
        email: str,
        country: str = "Japan",
        auto_submit: bool = True,
        wait_for_captcha: int = 30
    ) -> Dict[str, Any]:
        """
        Register new Hatena account

        Args:
            username: Desired Hatena ID (3-32 chars, alphanumeric + underscore)
            password: Account password (min 8 chars)
            email: Email address for verification
            country: Country selection (default: Japan)
            auto_submit: If True, click submit after filling (needs captcha solved)
            wait_for_captcha: Seconds to wait for 2captcha extension to solve

        Returns:
            dict: Registration result with next steps
        """
        print(f"[Hatena] Registering new account: {username}")
        print(f"   Email: {email}")

        self.browser.goto(self.REGISTER_URL)
        self.browser.wait(3000)

        page = self.browser.page

        try:
            # Fill Hatena ID
            self.browser.fill("#username", username)
            print("   ✓ Hatena ID filled")
            self.browser.wait(300)

            # Fill Password
            self.browser.fill("#password", password)
            print("   ✓ Password filled")
            self.browser.wait(300)

            # Fill Email
            self.browser.fill("#email", email)
            print("   ✓ Email filled")
            self.browser.wait(300)

            # Select Country
            try:
                country_select = page.locator("#country-select")
                if country_select.is_visible(timeout=2000):
                    country_select.select_option(label=country)
                    print(f"   ✓ Country: {country}")
            except:
                print("   - Country selection skipped")

            # Uncheck announcement checkbox (optional)
            try:
                checkbox = page.locator("#receive_announcement_mail")
                if checkbox.is_checked():
                    checkbox.uncheck()
                    print("   ✓ Unchecked announcements")
            except:
                pass

            self.browser.screenshot("./screenshots/hatena-register-filled.png")
            print("   Screenshot: hatena-register-filled.png")

            # Wait for reCAPTCHA to be solved (by 2captcha extension)
            if auto_submit:
                print(f"\n   Waiting {wait_for_captcha}s for CAPTCHA to be solved...")

                # Check if 2captcha solved it
                captcha_solved = False
                for i in range(wait_for_captcha // 2):
                    self.browser.wait(2000)

                    # Check if captcha is solved (green checkmark)
                    try:
                        # reCAPTCHA iframe check
                        captcha_response = page.locator('textarea[name="g-recaptcha-response"]').input_value()
                        if captcha_response and len(captcha_response) > 10:
                            captcha_solved = True
                            print("   ✓ CAPTCHA solved!")
                            break

                        # Also check for checkmark
                        recaptcha_frame = page.frame_locator('iframe[title*="reCAPTCHA"]')
                        checkmark = recaptcha_frame.locator('.recaptcha-checkbox-checked, .recaptcha-checkbox-checkmark')
                        if checkmark.count() > 0:
                            captcha_solved = True
                            print("   ✓ CAPTCHA solved!")
                            break
                    except:
                        pass

                    print(f"   ... waiting ({(i+1)*2}s)")

                if not captcha_solved:
                    self.browser.screenshot("./screenshots/hatena-register-captcha-wait.png")
                    return {
                        "success": False,
                        "message": "CAPTCHA not solved - solve manually or install 2captcha extension",
                        "next_step": "Solve CAPTCHA and click 'Confirm Form'",
                        "screenshot": "./screenshots/hatena-register-captcha-wait.png"
                    }

                # Click submit
                print("   Submitting registration...")
                self.browser.click_selector('button[type="submit"]')
                self.browser.wait(5000)

                # Check result
                current_url = self.browser.get_url()
                body_text = self.browser.get_text_content()
                self.browser.screenshot("./screenshots/hatena-register-result.png")

                if "confirm" in current_url.lower() or "verify" in current_url.lower() or "email" in body_text.lower():
                    return {
                        "success": True,
                        "message": "Registration submitted! Check email for verification link.",
                        "email": email,
                        "username": username,
                        "next_step": "Click verification link in email to activate account",
                        "screenshot": "./screenshots/hatena-register-result.png"
                    }
                elif "error" in body_text.lower() or "already" in body_text.lower():
                    return {
                        "success": False,
                        "message": "Registration failed - username or email may already exist",
                        "screenshot": "./screenshots/hatena-register-result.png"
                    }
                else:
                    return {
                        "success": True,
                        "message": "Registration submitted - check result manually",
                        "url": current_url,
                        "screenshot": "./screenshots/hatena-register-result.png"
                    }

            else:
                return {
                    "success": True,
                    "message": "Form filled - solve CAPTCHA and click 'Confirm Form' manually",
                    "screenshot": "./screenshots/hatena-register-filled.png"
                }

        except Exception as e:
            self.browser.screenshot("./screenshots/hatena-register-error.png")
            return {"success": False, "message": str(e)}

    # =========================================================================
    # BLOG POSTING
    # =========================================================================

    def create_blog_post(
        self,
        title: str,
        content: str,
        category: str = None,
        draft: bool = False
    ) -> Dict[str, Any]:
        """
        Create a new blog post on Hatena Blog

        Args:
            title: Post title
            content: Post content (supports markdown)
            category: Optional category
            draft: If True, save as draft instead of publishing

        Returns:
            dict: Result with post URL if successful
        """
        if not self._logged_in:
            return {"success": False, "message": "Not logged in"}

        print(f"[Hatena] Creating blog post: {title}")

        try:
            # Go to blog editor
            self.browser.goto(self.BLOG_EDIT)
            self.browser.wait(3000)

            # Check for editor
            page = self.browser.page

            # Fill title
            title_selectors = [
                'input[name="title"]',
                '#title',
                '.entry-title input',
                'input[placeholder*="タイトル"]',
            ]
            for sel in title_selectors:
                try:
                    if page.locator(sel).is_visible(timeout=1000):
                        self.browser.fill(sel, title)
                        print("   Title filled")
                        break
                except:
                    continue

            # Fill content
            content_selectors = [
                'textarea[name="body"]',
                '#body',
                '.entry-body textarea',
                '.editor-body textarea',
                '[contenteditable="true"]',
            ]
            for sel in content_selectors:
                try:
                    if page.locator(sel).is_visible(timeout=1000):
                        self.browser.fill(sel, content)
                        print("   Content filled")
                        break
                except:
                    continue

            self.browser.screenshot("./screenshots/hatena-post-filled.png")

            if draft:
                # Save as draft
                draft_btn = page.locator('button:has-text("下書き"), button:has-text("Draft")')
                if draft_btn.is_visible():
                    draft_btn.click()
            else:
                # Publish
                publish_btn = page.locator('button:has-text("公開"), button:has-text("Publish"), button[type="submit"]')
                if publish_btn.is_visible():
                    publish_btn.click()

            self.browser.wait(3000)
            new_url = self.browser.get_url()

            if "entry" in new_url or "edit" not in new_url:
                return {
                    "success": True,
                    "post_url": new_url,
                    "message": "Post created successfully"
                }
            else:
                return {
                    "success": False,
                    "message": "Post may not have been created - check manually",
                    "screenshot": "./screenshots/hatena-post-filled.png"
                }

        except Exception as e:
            self.browser.screenshot("./screenshots/hatena-post-error.png")
            return {"success": False, "message": str(e)}

    def get_my_blog_url(self) -> Optional[str]:
        """Get the user's blog URL"""
        if not self._logged_in:
            return None

        try:
            self.browser.goto(self.BLOG_HOME)
            self.browser.wait(2000)

            page = self.browser.page
            # Look for "my blog" link
            my_blog = page.locator('a[href*=".hatenablog"], a:has-text("マイブログ")').first()
            if my_blog.is_visible():
                return my_blog.get_attribute("href")
        except:
            pass

        return None

    # =========================================================================
    # HATENA BOOKMARK (Comments)
    # =========================================================================

    def add_bookmark_comment(
        self,
        url: str,
        comment: str,
        tags: list = None
    ) -> Dict[str, Any]:
        """
        Add a bookmark with comment on Hatena Bookmark

        Args:
            url: URL to bookmark
            comment: Comment to add (max 100 chars)
            tags: Optional list of tags

        Returns:
            dict: Result of bookmark action
        """
        if not self._logged_in:
            return {"success": False, "message": "Not logged in"}

        print(f"[Hatena] Adding bookmark: {url[:50]}...")

        try:
            # Go to bookmark add page
            bookmark_url = f"https://b.hatena.ne.jp/entry/s/{url.replace('https://', '').replace('http://', '')}"
            self.browser.goto(bookmark_url)
            self.browser.wait(3000)

            page = self.browser.page

            # Look for bookmark button or form
            bookmark_btn = page.locator('button:has-text("ブックマーク"), a:has-text("ブックマーク"), .bookmark-button')

            if bookmark_btn.is_visible(timeout=3000):
                bookmark_btn.click()
                self.browser.wait(2000)

            # Fill comment
            comment_input = page.locator('textarea[name="comment"], #comment, .bookmark-comment-input')
            if comment_input.is_visible(timeout=2000):
                comment_input.fill(comment[:100])  # Max 100 chars
                print("   Comment filled")

            # Add tags if provided
            if tags:
                tags_input = page.locator('input[name="tags"], #tags, .bookmark-tags-input')
                if tags_input.is_visible(timeout=1000):
                    tags_input.fill(" ".join(tags))
                    print("   Tags filled")

            self.browser.screenshot("./screenshots/hatena-bookmark-filled.png")

            # Submit bookmark
            submit_btn = page.locator('button[type="submit"], button:has-text("ブックマーク")')
            if submit_btn.is_visible():
                submit_btn.click()
                self.browser.wait(2000)

            return {
                "success": True,
                "message": "Bookmark added",
                "url": url
            }

        except Exception as e:
            self.browser.screenshot("./screenshots/hatena-bookmark-error.png")
            return {"success": False, "message": str(e)}

    def get_bookmarks(self, url: str) -> list:
        """
        Get list of bookmarks/comments for a URL

        Args:
            url: URL to check bookmarks for

        Returns:
            list: List of bookmark comments
        """
        try:
            bookmark_url = f"https://b.hatena.ne.jp/entry/s/{url.replace('https://', '').replace('http://', '')}"
            self.browser.goto(bookmark_url)
            self.browser.wait(3000)

            page = self.browser.page
            comments = []

            # Find bookmark entries
            entries = page.locator('.bookmark-item, .entry-comment').all()
            for entry in entries[:20]:
                try:
                    user = entry.locator('.user, .bookmark-user').text_content()
                    comment = entry.locator('.comment, .bookmark-comment').text_content()
                    if user and comment:
                        comments.append({"user": user.strip(), "comment": comment.strip()})
                except:
                    continue

            return comments

        except Exception as e:
            print(f"[Hatena] Error getting bookmarks: {e}")
            return []

    # =========================================================================
    # UTILITY
    # =========================================================================

    def screenshot(self, path: str):
        """Take screenshot"""
        self.browser.screenshot(path)

    def close(self):
        """Close browser"""
        self.browser.close()


# =============================================================================
# CONVENIENCE FUNCTIONS
# =============================================================================

def hatena_login(
    username: str,
    password: str,
    profile_id: str = None
) -> HatenaAutomation:
    """
    Quick login to Hatena

    Args:
        username: Hatena ID or email
        password: Password
        profile_id: AdsPower profile ID (optional)

    Returns:
        HatenaAutomation: Logged in automation instance
    """
    hatena = HatenaAutomation()

    if profile_id:
        hatena.connect_adspower(profile_id)
    else:
        hatena.launch()

    hatena.login(username, password)
    return hatena


def hatena_post(
    username: str,
    password: str,
    title: str,
    content: str,
    profile_id: str = None
) -> Dict[str, Any]:
    """
    Quick post to Hatena Blog

    Args:
        username: Hatena ID or email
        password: Password
        title: Post title
        content: Post content
        profile_id: AdsPower profile ID (optional)

    Returns:
        dict: Post result
    """
    hatena = HatenaAutomation()

    try:
        if profile_id:
            hatena.connect_adspower(profile_id)
        else:
            hatena.launch()

        if hatena.login(username, password):
            return hatena.create_blog_post(title, content)
        else:
            return {"success": False, "message": "Login failed"}
    finally:
        hatena.close()


def hatena_bookmark(
    username: str,
    password: str,
    url: str,
    comment: str,
    profile_id: str = None
) -> Dict[str, Any]:
    """
    Quick bookmark with comment

    Args:
        username: Hatena ID or email
        password: Password
        url: URL to bookmark
        comment: Comment text
        profile_id: AdsPower profile ID (optional)

    Returns:
        dict: Bookmark result
    """
    hatena = HatenaAutomation()

    try:
        if profile_id:
            hatena.connect_adspower(profile_id)
        else:
            hatena.launch()

        if hatena.login(username, password):
            return hatena.add_bookmark_comment(url, comment)
        else:
            return {"success": False, "message": "Login failed"}
    finally:
        hatena.close()


def hatena_register_google(
    profile_id: str = None,
    wait_for_login: int = 120
) -> Dict[str, Any]:
    """
    Register Hatena account via Google OAuth (bypasses CAPTCHA)

    This method opens the registration page and clicks "Sign in with Google",
    then waits for the user to complete Google authentication.

    Args:
        profile_id: AdsPower profile ID (recommended for anti-detect)
        wait_for_login: Seconds to wait for Google login (default 120)

    Returns:
        dict: Registration result with success status

    Example:
        result = hatena_register_google(profile_id="my-profile")
        # Browser opens Google login - login manually
        # After login, function returns success
    """
    hatena = HatenaAutomation()

    try:
        if profile_id:
            hatena.connect_adspower(profile_id)
        else:
            hatena.launch()

        return hatena.register_google_oauth(wait_for_login=wait_for_login)

    finally:
        # Don't close browser on success - keep session
        pass


def hatena_register(
    username: str,
    password: str,
    email: str,
    profile_id: str = None,
    gmail_user: str = None,
    gmail_password: str = None,
    auto_verify: bool = False
) -> Dict[str, Any]:
    """
    Register new Hatena account with optional email verification

    Args:
        username: Desired Hatena ID
        password: Account password
        email: Email address (use @devwp.buzz for auto-verification)
        profile_id: AdsPower profile ID (optional)
        gmail_user: Gmail address for checking verification email
        gmail_password: Gmail app password
        auto_verify: If True, automatically click verification link

    Returns:
        dict: Registration result
    """
    hatena = HatenaAutomation()

    try:
        if profile_id:
            hatena.connect_adspower(profile_id)
        else:
            hatena.launch()

        # Register
        result = hatena.register(username, password, email)

        if not result.get("success"):
            return result

        # Auto verify email if configured
        if auto_verify and gmail_user and gmail_password:
            print("\n[Hatena] Checking for verification email...")

            from browser_automation import GmailChecker

            gmail = GmailChecker(gmail_user, gmail_password)
            email_result = gmail.wait_for_email(
                email,
                timeout=120,
                poll_interval=10,
                subject_contains="Hatena"
            )

            if email_result.found and email_result.link:
                print(f"   ✓ Verification email found!")
                print(f"   Link: {email_result.link}")

                # Click verification link
                hatena.browser.goto(email_result.link)
                hatena.browser.wait(5000)
                hatena.browser.screenshot("./screenshots/hatena-verified.png")

                result["verified"] = True
                result["message"] = "Account registered and verified!"
            else:
                result["verified"] = False
                result["message"] = "Registered but verification email not found - check manually"

        return result

    finally:
        hatena.close()


# =============================================================================
# EXAMPLE
# =============================================================================

if __name__ == "__main__":
    print("""
Hatena.ne.jp Automation
=======================

Example usage:

    from hatena_automation import (
        HatenaAutomation,
        hatena_register_google,
        hatena_register,
        hatena_login,
        hatena_post,
        hatena_bookmark
    )

    # === 1. REGISTER VIA GOOGLE OAUTH (RECOMMENDED - No CAPTCHA!) ===
    result = hatena_register_google(
        profile_id="adspower-profile-id",
        wait_for_login=120  # Wait 2 min for Google login
    )
    # Browser opens Google login page
    # Login with your Google account
    # Function returns when OAuth completes
    print(result)

    # === 2. REGISTER WITH FORM (Requires CAPTCHA) ===
    result = hatena_register(
        username="myhatena123",
        password="SecurePass123!",
        email="test@devwp.buzz",
        profile_id="adspower-profile-id",
        gmail_user="your@gmail.com",       # For auto-verify
        gmail_password="app-password",      # Gmail app password
        auto_verify=True
    )
    print(result)

    # === 2. MANUAL REGISTRATION ===
    hatena = HatenaAutomation()
    hatena.connect_adspower("profile-id")
    result = hatena.register(
        username="myhatena123",
        password="SecurePass123!",
        email="test@devwp.buzz",
        auto_submit=True,           # False = just fill form
        wait_for_captcha=30         # Wait for 2captcha extension
    )
    hatena.close()

    # === 3. LOGIN & POST BLOG ===
    hatena = HatenaAutomation()
    hatena.connect_adspower("profile-id")
    hatena.login("username", "password")
    hatena.create_blog_post("My Title", "My content here...")
    hatena.close()

    # === 4. BOOKMARK WITH COMMENT ===
    hatena.add_bookmark_comment("https://example.com", "Great article!")

    # === 5. QUICK FUNCTIONS ===
    result = hatena_post("user", "pass", "Title", "Content", profile_id="xxx")
    result = hatena_bookmark("user", "pass", "https://url.com", "Nice!")

Services supported:
    - Hatena Registration (accounts.hatena.ne.jp)
    - Hatena Login (hatena.ne.jp)
    - Hatena Blog (hatenablog.com) - Post articles
    - Hatena Bookmark (b.hatena.ne.jp) - Bookmark + comment

Registration Methods:
    1. Google OAuth (RECOMMENDED)
       - Use hatena_register_google() or register_google_oauth()
       - No CAPTCHA required!
       - Login with Google account when prompted

    2. Form Registration (Requires CAPTCHA)
       - Use hatena_register() or register()
       - Needs 2captcha extension to solve reCAPTCHA
       - Email verification required after registration

Notes:
    - Google OAuth bypasses CAPTCHA entirely
    - For form registration, use 2captcha extension
    - Use @devwp.buzz email + Gmail IMAP for auto-verification

Environment variables:
    HATENA_USERNAME
    HATENA_PASSWORD
    ADSPOWER_PROFILE_ID
    GMAIL_USER
    GMAIL_APP_PASSWORD
""")
