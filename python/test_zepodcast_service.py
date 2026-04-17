#!/usr/bin/env python3
"""Test zepodcast_service.py"""

import os
import sys
sys.path.insert(0, os.path.dirname(__file__))

from zepodcast_service import login, create_post

# Test credentials (account created earlier)
USERNAME = "user1776409509971"
PASSWORD = "TestPass123!"
PROFILE_ID = "k15xkcrv"  # AdsPower profile

FORUM_URL = "https://zepodcast.com/forums/forum/latelier-des-podcasteurs-le-forum-dedie-aux-createurs-de-podcasts-conseils-materiel/"

def test_login():
    print("=== Test Login ===")
    service = login(USERNAME, PASSWORD, profile_id=PROFILE_ID)

    if service:
        print("✓ Login successful!")
        print(f"  URL: {service.get_current_url()}")
        service.screenshot("./screenshots/zepodcast-py-login.png")
        return service
    else:
        print("✗ Login failed")
        return None

def test_create_post(service):
    print("\n=== Test Create Post ===")

    result = service.create_post(
        content=f"""Test post từ Python SDK (Playwright)

Nội dung:
- Test tự động hóa bằng Python
- Sử dụng thư viện Playwright
- Thời gian: {__import__('datetime').datetime.now().isoformat()}

Đây là bài test!""",
        title="Test Python SDK - Playwright",
        forum_url=FORUM_URL,
    )

    print(f"Result: {result}")

    if result.get("success"):
        print(f"✓ Post created: {result.get('url')}")
    else:
        print(f"✗ Post failed: {result.get('error')}")

    return result

if __name__ == "__main__":
    service = test_login()

    if service:
        # Uncomment to test posting
        # result = test_create_post(service)

        print("\nKeeping browser open for 30s...")
        import time
        time.sleep(30)

        service.close()

    print("\nDone!")
