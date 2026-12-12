package com.org408.admob.tauri

// The Native UI channel needs two things that reach the plugin separately: the app's origins (Rust sends them from
// `init`, `setAppOrigins`) and the WebView (`Plugin.load`, which Tauri calls when the WebView is created, before it
// navigates). Which comes first depends on when the first window is created, so the install runs when both are here,
// once.
internal class InstallWhenReady(private val install: (Set<String>) -> Unit) {
    private var origins: Set<String>? = null
    private var webViewReady = false
    private var installed = false

    @Synchronized
    fun setOrigins(origins: Set<String>) {
        this.origins = origins
        runIfReady()
    }

    @Synchronized
    fun webViewReady() {
        webViewReady = true
        runIfReady()
    }

    private fun runIfReady() {
        val origins = origins
        if (installed || !webViewReady || origins == null) return
        installed = true
        install(origins)
    }
}
