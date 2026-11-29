#!/usr/bin/env python3
"""Smoke-test a Vite dist build at GitHub Pages' project URL."""
import argparse
import functools
import http.server
import pathlib
import threading
from urllib.error import HTTPError
from urllib.request import urlopen

from playwright.sync_api import sync_playwright

BASE_PATH = "/CimaChirripo/"


class MountedHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, directory, mount, **kwargs):
        self.mount = mount
        super().__init__(*args, directory=str(directory), **kwargs)

    def translate_path(self, path):
        if self.mount:
            if not path.startswith(BASE_PATH):
                return str(pathlib.Path(self.directory) / "__missing_mount__")
            path = "/" + path[len(BASE_PATH):]
        return super().translate_path(path)

    def log_message(self, *_args):
        pass


def server_for(dist, mount):
    handler = functools.partial(MountedHandler, directory=dist, mount=mount)
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server


def check_page(url, executable):
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=executable, headless=True)
        page = browser.new_page()
        failures = []
        page.on("requestfailed", lambda request: failures.append(request.url))
        response = page.goto(url, wait_until="networkidle")
        assert response and response.status == 200, f"page returned {response.status if response else 'no response'}"
        assert page.get_by_role("heading", name="La subida").is_visible(), "expected page heading"
        assert page.evaluate("location.pathname") == BASE_PATH, "unexpected project base path"
        image = page.get_by_role("img", name="Montaña pixelada")
        assert image.evaluate("img => img.complete && img.naturalWidth > 0"), "mountain image did not load"
        assert not failures, f"failed browser requests: {failures}"
        browser.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dist", nargs="?", type=pathlib.Path, default=pathlib.Path("dist"))
    parser.add_argument("--chrome", default="/usr/bin/google-chrome", help="Chrome executable")
    args = parser.parse_args()
    dist = args.dist.resolve()
    if not (dist / "index.html").is_file():
        parser.error(f"{dist}/index.html not found; build the site first")

    # Demonstrate that a root-mounted server cannot satisfy the project URL.
    unmounted = server_for(dist, False)
    try:
        url = f"http://127.0.0.1:{unmounted.server_port}{BASE_PATH}"
        try:
            with urlopen(url) as response:
                raise AssertionError(f"missing mount unexpectedly returned {response.status}")
        except HTTPError as error:
            assert error.code == 404, f"missing mount returned {error.code}, expected 404"
        print("PASS: missing /CimaChirripo/ mount returns 404")
    finally:
        unmounted.shutdown()
        unmounted.server_close()

    mounted = server_for(dist, True)
    try:
        check_page(f"http://127.0.0.1:{mounted.server_port}{BASE_PATH}", args.chrome)
        print("PASS: project path, heading, base marker, and mountain image")
    finally:
        mounted.shutdown()
        mounted.server_close()


if __name__ == "__main__":
    main()
