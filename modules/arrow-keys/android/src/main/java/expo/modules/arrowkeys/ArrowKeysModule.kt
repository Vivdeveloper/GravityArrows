package expo.modules.arrowkeys

import android.view.ViewGroup
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Sends arrow keys and WASD from a hardware keyboard (Chromebook, Bluetooth or USB keyboard) to JS.
 * `start` adds a 1x1 focusable view that receives the keys; `stop` removes it. See docs/controls.md.
 */
class ArrowKeysModule : Module() {
  private var listener: ArrowKeysView? = null

  override fun definition() = ModuleDefinition {
    Name("ArrowKeys")
    Events("onArrowKey")

    Function("start") {
      val activity = appContext.currentActivity ?: return@Function null
      activity.runOnUiThread {
        val current = listener
        if (current != null && current.isAttachedToWindow) {
          current.requestFocus()
        } else {
          val view = ArrowKeysView(activity) { direction, down ->
            sendEvent("onArrowKey", mapOf("direction" to direction, "down" to down))
          }
          activity.findViewById<ViewGroup>(android.R.id.content).addView(view, 1, 1)
          view.requestFocus()
          listener = view
        }
      }
      return@Function null
    }

    Function("stop") {
      // Runs on the UI thread, after any `start` still queued there, so a quick start-then-stop
      // never leaves the view behind. Without an activity, the view is still forgotten.
      val remove = Runnable {
        listener?.let { view -> (view.parent as? ViewGroup)?.removeView(view) }
        listener = null
      }
      val activity = appContext.currentActivity
      if (activity != null) {
        activity.runOnUiThread(remove)
      } else {
        val view = listener
        if (view != null) view.post(remove) else listener = null
      }
      return@Function null
    }
  }
}
