package com.org408.admob.tauri

import com.getcapacitor.community.admob.banner.BannerAdSizeInfo
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Test

class PlainJsonTest {
    @Test
    fun aSubclassWithItsOwnToStringBecomesPlainJson() {
        // BannerAdSizeInfo is a Kotlin data class: its toString() is "BannerAdSizeInfo(width=…)", not JSON
        val json = JSONObject(plainJson(BannerAdSizeInfo(402, 63)))
        assertEquals(402, json.getInt("width"))
        assertEquals(63, json.getInt("height"))
    }

    @Test
    fun nestedObjectsAreCopiedToo() {
        val outer = JSONObject().put("size", BannerAdSizeInfo(1, 2)).put("name", "banner")
        val json = JSONObject(plainJson(outer))
        assertEquals(2, json.getJSONObject("size").getInt("height"))
        assertEquals("banner", json.getString("name"))
    }
}
