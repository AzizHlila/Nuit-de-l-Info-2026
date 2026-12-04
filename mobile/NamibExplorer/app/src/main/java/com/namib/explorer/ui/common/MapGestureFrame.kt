package com.namib.explorer.ui.common

import android.content.Context
import android.util.AttributeSet
import android.view.MotionEvent
import android.widget.FrameLayout

/**
 * Frame for an osmdroid MapView that lives inside a scrolling page.
 *
 * osmdroid never calls `requestDisallowInterceptTouchEvent`, so a ScrollView above it
 * claims every vertical drag and the map looks frozen: panning scrolls the page
 * instead. This frame claims the gesture for the map on the first touch and releases
 * it on lift, which is what gives a map-in-scroll the expected behaviour.
 *
 * The MapView still handles the events itself — the frame only arbitrates between the
 * map and the scroller.
 */
class MapGestureFrame @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null
) : FrameLayout(context, attrs) {

    /** Set while a finger is on the map. Also lets the fragment know a drag is a pan. */
    private var gestureClaimed = false

    override fun onInterceptTouchEvent(ev: MotionEvent): Boolean {
        // Never intercept: the child MapView must receive the stream. We only need to
        // tell the parent to stop consuming it.
        when (ev.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                gestureClaimed = true
                parent?.requestDisallowInterceptTouchEvent(true)
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> release()
        }
        return false
    }

    override fun onTouchEvent(ev: MotionEvent): Boolean {
        if (ev.actionMasked == MotionEvent.ACTION_UP || ev.actionMasked == MotionEvent.ACTION_CANCEL) {
            release()
        }
        return super.onTouchEvent(ev)
    }

    private fun release() {
        if (!gestureClaimed) return
        gestureClaimed = false
        parent?.requestDisallowInterceptTouchEvent(false)
    }
}
