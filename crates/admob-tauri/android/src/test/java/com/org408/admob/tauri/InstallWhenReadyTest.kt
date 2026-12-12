package com.org408.admob.tauri

import org.junit.Assert.assertEquals
import org.junit.Test

class InstallWhenReadyTest {
    private val installs = mutableListOf<Set<String>>()
    private val gate = InstallWhenReady { installs.add(it) }

    @Test
    fun nothingIsInstalledUntilTheWebViewAndTheOriginsAreBothHere() {
        gate.setOrigins(setOf("http://tauri.localhost"))
        assertEquals(0, installs.size)
    }

    @Test
    fun originsFirstThenWebView() {
        gate.setOrigins(setOf("http://tauri.localhost"))
        gate.webViewReady()
        assertEquals(listOf(setOf("http://tauri.localhost")), installs)
    }

    @Test
    fun webViewFirstThenOrigins() {
        gate.webViewReady()
        assertEquals(0, installs.size)
        gate.setOrigins(setOf("https://tauri.localhost"))
        assertEquals(listOf(setOf("https://tauri.localhost")), installs)
    }

    @Test
    fun installsOnlyOnce() {
        gate.setOrigins(setOf("http://tauri.localhost"))
        gate.webViewReady()
        gate.setOrigins(setOf("http://other.example"))
        gate.webViewReady()
        assertEquals(1, installs.size)
    }
}
