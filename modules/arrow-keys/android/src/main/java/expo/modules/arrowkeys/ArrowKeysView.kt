package expo.modules.arrowkeys

import android.content.Context
import android.graphics.Rect
import android.view.KeyEvent
import android.view.View

/**
 * Invisible view that holds focus and handles the movement keys. They are consumed (return true)
 * so Android doesn't also use them to move focus between buttons, which would take the keys away
 * from the game after one press. Every other key (Back included) goes on to Android as usual.
 */
class ArrowKeysView(
  context: Context,
  private val onArrow: (direction: String, down: Boolean) -> Unit
) : View(context) {

  /** Movement keys that are down right now, so they can be released if focus goes away. */
  private val held = mutableSetOf<String>()

  init {
    isFocusable = true
    isFocusableInTouchMode = true
    // Nothing for TalkBack to read: it's not a real control.
    importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
  }

  private fun direction(keyCode: Int): String? = when (keyCode) {
    KeyEvent.KEYCODE_DPAD_UP, KeyEvent.KEYCODE_W -> "up"
    KeyEvent.KEYCODE_DPAD_DOWN, KeyEvent.KEYCODE_S -> "down"
    KeyEvent.KEYCODE_DPAD_LEFT, KeyEvent.KEYCODE_A -> "left"
    KeyEvent.KEYCODE_DPAD_RIGHT, KeyEvent.KEYCODE_D -> "right"
    else -> null
  }

  /** Ctrl, Alt or Meta held: a shortcut, not a move. */
  private fun isShortcut(event: KeyEvent?): Boolean =
    event != null && (event.isCtrlPressed || event.isAltPressed || event.isMetaPressed)

  override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
    val dir = direction(keyCode)
    if (dir == null || isShortcut(event)) return super.onKeyDown(keyCode, event)
    // Holding a key auto-repeats; JS keeps the hero running itself until the key is released.
    if ((event?.repeatCount ?: 0) == 0 && held.add(dir)) onArrow(dir, true)
    return true
  }

  override fun onKeyUp(keyCode: Int, event: KeyEvent?): Boolean {
    val dir = direction(keyCode) ?: return super.onKeyUp(keyCode, event)
    if (held.remove(dir)) onArrow(dir, false)
    return true
  }

  /** Lets go of every held key, so the hero never keeps running after the key-up was missed. */
  fun releaseAll() {
    val keys = held.toList()
    held.clear()
    for (dir in keys) onArrow(dir, false)
  }

  override fun onFocusChanged(gainFocus: Boolean, direction: Int, previouslyFocusedRect: Rect?) {
    super.onFocusChanged(gainFocus, direction, previouslyFocusedRect)
    // Another view took focus (e.g. Tab to a popup button): let it have it. The game asks for
    // focus again when play resumes (`start` from JS).
    if (!gainFocus) releaseAll()
  }

  override fun onWindowFocusChanged(hasWindowFocus: Boolean) {
    super.onWindowFocusChanged(hasWindowFocus)
    // A dialog or another app came in front: the key-up may never arrive here.
    if (!hasWindowFocus) releaseAll() else if (rootView.findFocus() == null) requestFocus()
  }
}
