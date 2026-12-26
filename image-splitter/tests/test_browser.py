"""Offline browser checks. See README.md for setup."""
import os
import unittest
from pathlib import Path

from playwright.sync_api import sync_playwright


class BrowserTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.driver = sync_playwright().start()
        cls.browser = cls.driver.chromium.launch(executable_path=os.getenv("CHROMIUM_BIN"))

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.driver.stop()

    def setUp(self):
        self.page = self.browser.new_page(accept_downloads=True)
        self.page.set_default_timeout(7000)
        self.errors = []
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))
        self.page.on("request", lambda r: self.errors.append(r.url)
                     if r.url.startswith(("http:", "https:")) else None)
        self.page.context.set_offline(True)
        self.page.goto((Path(__file__).resolve().parents[1] / "index.html").as_uri())

    def tearDown(self):
        self.page.close()
        self.assertEqual(self.errors, [])

    def download(self, button):
        with self.page.expect_download(timeout=20000) as event:
            self.page.click(button)
        return event.value.path()

    def test_phone_width(self):
        self.page.set_viewport_size({"width": 390, "height": 844})
        self.assertLessEqual(self.page.evaluate("document.documentElement.scrollWidth"), 390)

    def test_automatic_and_grid_export(self):
        import struct
        import zipfile
        page = self.page
        page.click("#demo")
        page.wait_for_selector("#autoDetectStatus.success")
        self.assertEqual(page.inner_text("#pieceCount"), "12")
        page.click("#splitBtn")
        with zipfile.ZipFile(self.download("#downloadZipBtn")) as z:
            self.assertIsNone(z.testzip())
            self.assertEqual(z.namelist(), [f"element_{i:02}.png" for i in range(1, 13)])
        page.check("#allGrids")
        page.fill("#gridCols", "3")
        page.fill("#gridRows", "2")
        page.click("#genGridBtn")
        page.click("#splitBtn")
        with zipfile.ZipFile(self.download("#downloadZipBtn")) as z:
            self.assertEqual(len(z.namelist()), 12)
            self.assertEqual(struct.unpack(">II", z.read("element_01.png")[16:24]), (240, 240))
        page.check("#multiSizeToggle")
        page.click("#splitBtn")
        with zipfile.ZipFile(self.download("#downloadZipBtn")) as z:
            self.assertEqual(len(z.namelist()), 48)
            self.assertIsNone(z.testzip())
            for name in z.namelist():
                size = int(name.split("x")[0])
                self.assertEqual(struct.unpack(">II", z.read(name)[16:24]), (size, size))
        page.click("#clearBatchBtn")
        self.assertEqual(page.inner_text("#pieceCount"), "0")
        self.assertTrue(page.is_visible("#demo"))
