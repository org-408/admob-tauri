import Tauri
import WebKit
import XCTest
@testable import admob_tauri

// @capacitor-community/admob: ios/Tests/AdMobPluginTests/NativeAdDocumentTests.swift (9.0.0), with Tauri's `Invoke` in
// place of `CAPPluginCall`. A rejection travels as a resolved result carrying `PluginCall.rejectionKey`.
@MainActor
final class NativeAdDocumentTests: XCTestCase, WKNavigationDelegate {
    private var loaded: XCTestExpectation?

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation?) {
        loaded?.fulfill()
        loaded = nil
    }

    func testReplacementDocumentGetsItsOwnFeedCapacity() async throws {
        let webView = WKWebView()
        webView.navigationDelegate = self
        let plugin = AdMobPlugin()
        plugin.webView = webView

        func navigate() async {
            let finished = expectation(description: "Main document loaded")
            loaded = finished
            webView.loadHTMLString("<body>Feed</body>", baseURL: nil)
            await fulfillment(of: [finished], timeout: 10)
        }

        func start(_ id: String, expectsSuccess: Bool) async throws {
            let settled = expectation(description: "Start feed " + id)
            let invoke = Invoke(
                command: "start_native_ad_feed", callback: 1, error: 2,
                sendResponse: { _, payload in
                    let rejected = payload?.contains(PluginCall.rejectionKey) ?? false
                    XCTAssertEqual(rejected, !expectsSuccess)
                    settled.fulfill()
                },
                sendChannelData: { _, _ in },
                data: "{\"feedId\":\"\(id)\",\"sessionId\":\"\(id)\"}")
            plugin.startNativeAdFeed(invoke)
            await fulfillment(of: [settled], timeout: 10)
        }

        await navigate()
        try await start("first", expectsSuccess: true)
        try await start("second", expectsSuccess: true)
        try await start("third", expectsSuccess: false)
        await navigate()
        try await start("third", expectsSuccess: true)
    }
}
