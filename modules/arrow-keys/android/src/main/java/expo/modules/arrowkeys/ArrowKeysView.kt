package expo.modules.arrowkeys

import android.content.Context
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

  init {
    isFocusable = true
    isFocusableInTouchMode = true
  }

  private fun direction(keyCode: Int): String? = when (keyCode) {
    KeyEvent.KEYCODE_DPAD_UP, KeyEvent.KEYCODE_W -> "up"
    KeyEvent.KEYCODE_DPAD_DOWN, KeyEvent.KEYCODE_S -> "down"
    KeyEvent.KEYCODE_DPAD_LEFT, KeyEvent.KEYCODE_A -> "left"
    KeyEvent.KEYCODE_DPAD_RIGHT, KeyEvent.KEYCODE_D -> "right"
    else -> null
  }

  override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
    val dir = direction(keyCode) ?: return super.onKeyDown(keyCode, event)
    // Holding a key auto-repeats; JS keeps the hero running itself until the key is released.
    if ((event?.repeatCount ?: 0) == 0) onArrow(dir, true)
    return true
  }

  override fun onKeyUp(keyCode: Int, event: KeyEvent?): Boolean {
    val dir = direction(keyCode) ?: return super.onKeyUp(keyCode, event)
    onArrow(dir, false)
    return true
  }
}
