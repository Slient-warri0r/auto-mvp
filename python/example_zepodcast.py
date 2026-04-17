"""
Example: Post to Zepodcast Forum
================================
Demonstrates full flow: AdsPower + Login + Post

Usage:
    python example_zepodcast.py
"""

import os
from browser_automation import (
    BrowserAutomation,
    post_to_forum,
    GmailChecker,
)
from datetime import datetime


def main():
    # Config
    PROFILE_ID = os.getenv("ADSPOWER_PROFILE_ID", "k15xkcrv")
    USERNAME = "user1776409509971"
    PASSWORD = "TestPass123!"
    FORUM_URL = "https://zepodcast.com/forums/forum/latelier-des-podcasteurs-le-forum-dedie-aux-createurs-de-podcasts-conseils-materiel/"

    print("=== Zepodcast Forum Post Example ===\n")

    # Create automation instance
    auto = BrowserAutomation(headless=False)

    try:
        # Connect to AdsPower
        print(f"1. Connecting to AdsPower profile: {PROFILE_ID}")
        auto.connect_adspower(PROFILE_ID)
        print("   Connected!")

        # Post to forum
        print("\n2. Posting to forum...")
        result = post_to_forum(
            auto,
            forum_url=FORUM_URL,
            title=f"Python Automation Test - {datetime.now().strftime('%H:%M:%S %d/%m/%Y')}",
            content="""Xin chào! Đây là bài test từ Python automation SDK.

Bài viết này được tạo tự động để kiểm tra tính năng đăng bài.

---
Automated by: Python Browser Automation SDK
""",
            tags="test, python, automation",
            login={
                "username": USERNAME,
                "password": PASSWORD,
            }
        )

        print(f"\n3. Result: {result}")

        if result["success"]:
            print(f"\n✅ Post created successfully!")
            print(f"   URL: {result.get('post_url')}")
        else:
            print(f"\n❌ Failed: {result.get('message')}")

    except Exception as e:
        print(f"Error: {e}")

    finally:
        print("\n4. Closing browser...")
        auto.close()
        print("   Done!")


if __name__ == "__main__":
    main()
