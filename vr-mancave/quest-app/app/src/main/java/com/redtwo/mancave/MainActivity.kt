package com.redtwo.mancave

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.view.inputmethod.EditorInfo
import android.webkit.CookieManager
import android.webkit.GeolocationPermissions
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import com.meta.spatial.core.ComponentBase
import com.meta.spatial.core.Entity
import com.meta.spatial.core.Pose
import com.meta.spatial.core.Quaternion
import com.meta.spatial.core.Query
import com.meta.spatial.runtime.ButtonBits
import com.meta.spatial.toolkit.Controller
import com.meta.spatial.core.SpatialFeature
import com.meta.spatial.core.Vector3
import com.meta.spatial.core.Color4
import com.meta.spatial.toolkit.AppSystemActivity
import com.meta.spatial.toolkit.Box
import com.meta.spatial.toolkit.Material
import com.meta.spatial.toolkit.Mesh
import com.meta.spatial.toolkit.Panel
import com.meta.spatial.toolkit.PanelRegistration
import com.meta.spatial.toolkit.DpDisplayOptions
import com.meta.spatial.toolkit.QuadShapeOptions
import com.meta.spatial.toolkit.Scale
import com.meta.spatial.toolkit.SupportsLocomotion
import com.meta.spatial.toolkit.Transform
import com.meta.spatial.toolkit.Light
import com.meta.spatial.toolkit.LightType
import com.meta.spatial.runtime.AlphaMode
import com.meta.spatial.toolkit.UIPanelSettings
import com.meta.spatial.toolkit.Grabbable
import com.meta.spatial.toolkit.GrabbableType
import com.meta.spatial.toolkit.Visible
import com.meta.spatial.toolkit.ViewPanelRegistration
import com.meta.spatial.vr.LocomotionControls
import com.meta.spatial.vr.VRFeature

/**
 * Man Cave – Kayo test build.
 * A real-scale blockout of the warehouse man cave with a working browser (Android WebView)
 * on the TV wall, inside VR. Coordinates: metres, +X right, +Y up, +Z forward (Spatial SDK).
 * The viewer starts on the sofa facing +Z, towards the TV.
 */
class MainActivity : AppSystemActivity() {

  // Room: 24 m wide (x), 18 m deep (z), 9 m high; mezzanine floor at 4.2 m.
  private val w = 24f
  private val d = 18f
  private val h = 9f
  private val mz = 4.2f

  override fun registerFeatures(): List<SpatialFeature> =
      listOf(VRFeature(this, LocomotionControls.Right))   // right stick: Meta turn/teleport. Left stick: our smooth walk (onSceneTick)

  // Keep the system loading screen up until the room's models have had time to load, so it never pops in.
  private val sceneShown = java.util.concurrent.CompletableFuture<Unit>()
  private var readyAt = 0L

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    holdSplashScreenUntil(sceneShown, 8000L)
    // Kayo checks you're in Australia: ask for location up front.
    requestPermissions(
        arrayOf(Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION), 1)
  }

  override fun registerPanels(): List<PanelRegistration> =
      listOf(
          ViewPanelRegistration(
              R.id.tv_panel,
              { _, ctx -> buildTv(ctx) },
              {
                UIPanelSettings(
                    shape = QuadShapeOptions(width = TV_W, height = TV_H),
                    display = DpDisplayOptions(width = 1280f, height = 760f),
                )
              },
          ),
          ViewPanelRegistration(
              R.id.keyboard_panel,
              { _, ctx -> buildKeyboard(ctx) },
              {
                UIPanelSettings(
                    shape = QuadShapeOptions(width = KB_W, height = KB_W / 2f),
                    display = DpDisplayOptions(width = 1100f, height = 550f),
                )
              },
          ),
          ViewPanelRegistration(
              R.id.welcome_panel,
              { _, ctx -> buildWelcome(ctx) },
              {
                UIPanelSettings(
                    shape = QuadShapeOptions(width = WELCOME_W, height = WELCOME_W * 0.5f),
                    display = DpDisplayOptions(width = 1200f, height = 600f),
                )
              },
          ))

  override fun onSceneReady() {
    super.onSceneReady()
    runCatching { spatial.setPerformanceLevel(com.meta.spatial.core.PerformanceLevel.SUSTAINED_HIGH) }
    readyAt = System.nanoTime()
    // Reflections and fill for the lit (glossy) models come from the room itself: room.env is a 360° render of the
    // lit warehouse from the car's spot (blender/ibl_env.py), so the paint reflects the TV wall, LEDs and lamps.
    scene.updateIBLEnvironment("room.env")
    scene.setLightingEnvironment(
        ambientColor = Vector3(0.02f, 0.02f, 0.02f),
        sunColor = Vector3(0f, 0f, 0f),
        sunDirection = Vector3(-0.3f, -1f, 0.25f),
        environmentIntensity = 1.0f,
    )
    lightLevel = getPreferences(MODE_PRIVATE).getInt("lightLevel", 1).coerceIn(0, LIGHT_LEVELS.size - 1)
    // Which yaw turns a panel's front (it faces -Z by default) to face east (+X)? Work it out from the
    // SDK's own maths so we don't depend on the handedness convention.
    val probe = Quaternion(0f, 90f, 0f) * Vector3(0f, 0f, -1f)
    eastYaw = if (probe.x > 0f) 90f else -90f
    buildWorld()
    // Our own movement: left stick walks, right stick turns smoothly. The SDK's snap turn / teleport is off.
    systemManager.findSystem<com.meta.spatial.vr.LocomotionSystem>().enableLocomotion(false)
    // TV on the west wall (faces east, towards the sofa). Plan point x 0.14, z 9.5, centre 1.9 m high.
    tvEntity = Entity.create(listOf(Panel(R.id.tv_panel), Transform(Pose(p(0.16f, 1.9f, 9.5f), Quaternion(0f, eastYaw, 0f)))))
    tvSize = getPreferences(MODE_PRIVATE).getInt("tvSize", 0).coerceIn(0, TV_SIZES.size - 1)
    applyTvSize()
    // Keyboard floats between the sofa and the coffee table, facing the seat.
    keyboardEntity = Entity.create(listOf(Panel(R.id.keyboard_panel), Visible(false),
        Grabbable(enabled = true, type = GrabbableType.FACE, minHeight = 0.4f, maxHeight = 2.2f), Transform(Pose(p(3.55f, 0.95f, 9.5f), Quaternion(0f, eastYaw, 0f)))))
    goEntrance()
    // welcome card: just in front of the entrance, below eye level so the car stays in view; any button hides it
    val tilt = if ((Quaternion(15f, 0f, 0f) * Vector3(0f, 0f, -1f)).y > 0f) 15f else -15f   // lean back towards your eyes
    welcomeEntity = Entity.create(listOf(Panel(R.id.welcome_panel),
        Transform(Pose(p(12f, 1.12f, 14.75f), Quaternion(tilt, 0f, 0f)))))
  }
  private var welcomeEntity: Entity? = null
  private var welcomeShownAt = 0L
  private fun hideWelcome() {
    welcomeEntity?.let { it.destroy(); welcomeEntity = null }
  }

  // TV size: the toolbar's Size button cycles through these widths (metres). Remembered between visits.
  private var tvEntity: Entity? = null
  private var tvSize = 0
  @Volatile private var tvSizePending = false

  private fun applyTvSize() {
    val e = tvEntity ?: return
    val f = TV_SIZES[tvSize] / TV_W
    val hgt = TV_H * f
    e.setComponents(listOf(
        Scale(Vector3(f, f, f)),
        Transform(Pose(p(0.16f, 0.62f + hgt / 2f, 9.5f), Quaternion(0f, eastYaw, 0f))),   // bottom edge stays just above the media unit
    ))
    // thin black bezel / body behind the screen
    tvBezel?.destroy()
    val wid = TV_SIZES[tvSize]
    tvBezel = pb(0.10f, 0.62f - 0.03f, 9.5f - wid / 2f - 0.03f, 0.155f, 0.62f + hgt + 0.03f, 9.5f + wid / 2f + 0.03f,
        Material(baseColor = Color4(0.01f, 0.01f, 0.012f, 1f), roughnessInternal = 0.3f, metallicInternal = 0.2f))
  }
  private var tvBezel: Entity? = null

  override fun onSceneTick() {
    super.onSceneTick()
    if (!sceneShown.isDone && readyAt != 0L && System.nanoTime() - readyAt > 3_500_000_000L) {
      sceneShown.complete(Unit); welcomeShownAt = System.nanoTime()
    }
    if (welcomeEntity != null && welcomeShownAt != 0L && System.nanoTime() - welcomeShownAt > 25_000_000_000L) hideWelcome()
    if (keyboardPending) { keyboardPending = false; applyKeyboard() }
    keyboardAutoHide()
    updateTvGlow()
    scene.getViewerPose().t.let { val tv = p(0.16f, 1.9f, 9.5f); viewerNearTv = (it.x - tv.x) * (it.x - tv.x) + (it.z - tv.z) * (it.z - tv.z) < 81f }
    if (tvSizePending) {
      tvSizePending = false
      tvSize = (tvSize + 1) % TV_SIZES.size
      getPreferences(MODE_PRIVATE).edit().putInt("tvSize", tvSize).apply()
      applyTvSize()
    }
    // B = jump to the sofa seat (facing the TV). Y = jump back to the entrance.
    var held = 0
    for (e in Query.where { has(Controller.id) }.eval()) {
      val c = e.getComponent<Controller>()
      if (!c.isActive) continue
      val pressed = c.changedButtons and c.buttonState
      if (pressed != 0 && welcomeEntity != null && sceneShown.isDone) hideWelcome()
      if (pressed and ButtonBits.ButtonB != 0) { if (seated) standUp() else goSofa() }
      if (pressed and ButtonBits.ButtonY != 0) goEntrance()
      if (pressed and ButtonBits.ButtonA != 0) cycleLightLevel()
      held = held or c.buttonState
    }
    if (!seated) smoothWalk(held)    // seated: the left stick can scroll the TV page without moving you
    smoothTurn(held)
    updateTvAudio()
  }

  // ---------------------------------------------------------------- TV sound placed at the TV
  private var lastAudioTick = 0L
  private var lastPan = 9f; private var lastGain = 9f
  private var tvAudioOn = true
  /** ~8x a second: pan the page's sound towards the TV and let it fall off with distance (see TV_AUDIO_JS). */
  private fun updateTvAudio() {
    val now = System.nanoTime()
    if (now - lastAudioTick < 125_000_000L) return
    lastAudioTick = now
    val w = web ?: return
    val head = scene.getViewerPose()
    val tv = p(0.16f, 1.9f, 9.5f)
    var dx = tv.x - head.t.x; var dz = tv.z - head.t.z
    val dist = kotlin.math.sqrt(dx * dx + dz * dz).coerceAtLeast(0.01f)
    dx /= dist; dz /= dist
    val r = head.right()
    val rl = kotlin.math.sqrt(r.x * r.x + r.z * r.z).coerceAtLeast(0.01f)
    var pan = (((dx * r.x + dz * r.z) / rl) * 0.85f).coerceIn(-0.85f, 0.85f)
    var gain = if (tvFullscreen) 1f else (3.2f / (dist + 1.2f)).coerceIn(0.2f, 1f)   // full volume ~2 m away (sofa)
    if (!tvAudioOn || tvFullscreen) { pan = 0f; if (!tvAudioOn) gain = 1f }          // 3D ♪ off: plain stereo
    if (kotlin.math.abs(pan - lastPan) < 0.03f && kotlin.math.abs(gain - lastGain) < 0.02f) return
    lastPan = pan; lastGain = gain
    w.evaluateJavascript("window.__mcSpatial&&window.__mcSpatial(${"%.3f".format(java.util.Locale.US, pan)},${"%.3f".format(java.util.Locale.US, gain)})", null)
  }

  private var viewYaw = 0f      // our record of the view rotation (we are the only ones who change it)
  private var lastTurnTick = 0L

  /** Right stick left/right turns smoothly around your head (not around the play-space centre). */
  private fun smoothTurn(buttons: Int) {
    val now = System.nanoTime()
    val dt = if (lastTurnTick == 0L) 0f else ((now - lastTurnTick) / 1e9f).coerceAtMost(0.05f)
    lastTurnTick = now
    var dir = 0f
    if (buttons and ButtonBits.ButtonThumbRR != 0) dir += 1f
    if (buttons and ButtonBits.ButtonThumbRL != 0) dir -= 1f
    if (dir == 0f || dt == 0f) return
    val head = scene.getViewerPose()
    val sign = turnSign ?: findTurnSign(head) ?: return
    val delta = dir * sign * TURN_SPEED * dt
    // keep the head where it is: rotate the origin around it
    val o = scene.getViewOrigin()
    val off = Vector3(o.x - head.t.x, 0f, o.z - head.t.z)
    val rot = Quaternion(0f, delta, 0f) * off
    viewYaw += delta
    scene.setViewOrigin(head.t.x + rot.x, o.y, head.t.z + rot.z, viewYaw)
  }

  /**
   * Which sign of yaw turns the view to your right. It is a property of the SDK's handedness, so it is worked out
   * once and kept. The old per-frame test compared vectors 1 degree apart, which any head tilt or roll swamped:
   * that made the stick turn left or right at random. Here the head's right vector is flattened and made exactly
   * perpendicular to the flattened forward, and the probe turns a full 90 degrees.
   */
  private var turnSign: Float? = null
  private fun findTurnSign(head: Pose): Float? {
    val f = head.forward(); val r = head.right()
    val fl = kotlin.math.sqrt(f.x * f.x + f.z * f.z)
    if (fl < 0.3f) return null                       // looking straight up or down: try again next frame
    val fx = f.x / fl; val fz = f.z / fl
    val d = r.x * fx + r.z * fz
    var rx = r.x - d * fx; var rz = r.z - d * fz      // right, flattened and perpendicular to forward
    val rl = kotlin.math.sqrt(rx * rx + rz * rz)
    if (rl < 0.3f) return null
    rx /= rl; rz /= rl
    val probe = Quaternion(0f, 90f, 0f) * Vector3(fx, 0f, fz)
    val dot = probe.x * rx + probe.z * rz            // about +1 or -1
    if (kotlin.math.abs(dot) < 0.5f) return null
    turnSign = if (dot > 0f) 1f else -1f
    android.util.Log.i("ManCave", "turn sign = $turnSign")
    return turnSign
  }

  private var eastYaw = 90f
  private var lastTick = 0L

  /** Left stick walks in the direction you're looking (2 m/s), kept inside the room. */
  private fun smoothWalk(buttons: Int) {
    val now = System.nanoTime()
    val dt = if (lastTick == 0L) 0f else ((now - lastTick) / 1e9f).coerceAtMost(0.05f)
    lastTick = now
    var fwd = 0f; var side = 0f
    if (buttons and ButtonBits.ButtonThumbLU != 0) fwd += 1f
    if (buttons and ButtonBits.ButtonThumbLD != 0) fwd -= 1f
    if (buttons and ButtonBits.ButtonThumbLR != 0) side += 1f
    if (buttons and ButtonBits.ButtonThumbLL != 0) side -= 1f
    if ((fwd == 0f && side == 0f) || dt == 0f) return
    val head = scene.getViewerPose()
    val f = head.forward(); val rgt = head.right()
    var mx = f.x * fwd + rgt.x * side
    var mz = f.z * fwd + rgt.z * side
    val len = kotlin.math.sqrt(mx * mx + mz * mz)
    if (len < 1e-4f) return
    mx /= len; mz /= len
    val step = WALK_SPEED * dt
    val o = scene.getViewOrigin()
    // keep the head (not just the origin) inside the walls
    val nx = (o.x + mx * step).coerceIn(-w / 2 + 0.4f - (head.t.x - o.x), w / 2 - 0.4f - (head.t.x - o.x))
    val nz = (o.z + mz * step).coerceIn(-d / 2 + 0.4f - (head.t.z - o.z), d / 2 - 0.4f - (head.t.z - o.z))
    // Position only: passing getViewSceneRotation() back in re-applied the turn in a different convention
    // every frame, which twisted the view against your head (v0.9 bug).
    scene.setViewOrigin(nx, o.y, nz)
  }
  private var seated = false
  /** B: sit on the sofa facing the TV and stay put (sticks only turn); B again stands you up where you are. */
  private fun goSofa() { val s = p(4.3f, 0f, 9.5f); viewYaw = eastYaw; seated = true; scene.setViewOrigin(s.x, 0f, s.z, eastYaw) }
  private fun standUp() { seated = false }       // faces west (-X): same turn as a panel facing east
  private fun goEntrance() { val s = p(12f, 0f, 16f); viewYaw = 0f; seated = false; scene.setViewOrigin(s.x, 0f, s.z, 0f) }               // faces north (+Z)

  // ---------------------------------------------------------------- the room
  // Plan coordinates (PLAN.md): x 0..24 west->east, z 0..18 north->south, metres.
  // Scene: +X east, +Z north, centred. So scene x = plan x - 12, scene z = 9 - plan z.
  private fun p(x: Float, y: Float, z: Float) = Vector3(x - w / 2, y, d / 2 - z)

  /** Axis-aligned box between two plan corners. */
  private fun pb(x0: Float, y0: Float, z0: Float, x1: Float, y1: Float, z1: Float, m: Material): Entity {
    val a = p(x0, y0, z0); val b = p(x1, y1, z1)
    return Entity.create(listOf(
        Mesh(Uri.parse("mesh://box")),
        Box(Vector3(minOf(a.x, b.x), minOf(a.y, b.y), minOf(a.z, b.z)), Vector3(maxOf(a.x, b.x), maxOf(a.y, b.y), maxOf(a.z, b.z))),
        m,
        Transform(Pose(Vector3(0f, 0f, 0f))),
    ))
  }

  /**
   * The architecture is built and light-baked in Blender (vr-mancave/blender/build_room.py) and shipped as GLBs:
   * floor (glossy, slightly see-through), walls, mezzanine, fitted joinery, roof. Under the floor sits a mirrored,
   * blurred copy of the room ("room-mirror"), which shows through the floor as its reflection.
   *
   * The SDK converts glTF into its left-handed space by mirroring X, so the room GLBs are exported pre-mirrored
   * (confirmed on the headset in v0.11).
   */
  private val sceneEntities = mutableListOf<Entity>()

  private fun buildWorld() {
    sceneEntities.forEach { it.destroy() }
    sceneEntities.clear()
    lights.clear(); glows.clear()
    for (g in listOf("mirror", "floor", "walls", "mezz", "fit", "roof")) {
      val parts = mutableListOf<ComponentBase>(Mesh(Uri.parse("apk:///models/room-$g.glb")), Transform(Pose(Vector3(0f, 0f, 0f))))
      if (g == "floor") parts.add(SupportsLocomotion())
      sceneEntities += Entity.create(parts)
    }
    buildProps()
    buildGlass()     // after the props so the translucent glass draws over what is behind it
    buildLights()
    buildTvGlow()
  }

  /** Balustrades, the sloped stair pane, trophy-cabinet and suit-case glass: one translucent model from Blender. */
  private fun buildGlass() {
    sceneEntities += Entity.create(listOf(Mesh(Uri.parse("apk:///models/glass.glb")), Transform(Pose(Vector3(0f, 0f, 0f)))))
  }

  // ---------------------------------------------------------------- props (layout shared with Blender: assets/props.json)
  private fun buildProps() {
    val j = org.json.JSONObject(assets.open("props.json").bufferedReader().readText())
    val bounds = j.getJSONObject("bounds")
    val arr = j.getJSONArray("props")
    // trophies are pre-placed, decimated and merged into one model each (one load, few draw calls)
    for (g in listOf("trophies"))
      sceneEntities += Entity.create(listOf(Mesh(Uri.parse("apk:///models/$g.glb")), Transform(Pose(Vector3(0f, 0f, 0f)))))
    for (i in 0 until arr.length()) {
      val o = arr.getJSONObject(i)
      if (o.has("merged")) continue
      val name = o.getString("name")
      val b = bounds.optJSONArray(name) ?: bounds.getJSONArray(if (name.startsWith("helmet")) "helmet" else "trophy-cup")
      val f = o.getString("face")
      val yaw = if (f.startsWith("raw:")) f.substring(4).toFloat() else face(f)
      prop(name, o.getDouble("x").toFloat(), o.getDouble("z").toFloat(), o.getDouble("floorY").toFloat(),
          o.getDouble("height").toFloat(), yaw, b.getDouble(0).toFloat(), b.getDouble(1).toFloat())
      if (name == "car") {   // its reflection under the glossy floor (pre-mirrored, self-lit copy)
        prop("car-mirror", o.getDouble("x").toFloat(), o.getDouble("z").toFloat(), -o.getDouble("floorY").toFloat(),
            o.getDouble("height").toFloat(), yaw, b.getDouble(0).toFloat(), b.getDouble(1).toFloat(), mirrored = true)
      }
    }
  }

  /**
   * Facing directions in the plan. On the headset a Meshy model's front (glTF +Z) lands on scene +Z, i.e. the
   * opposite of a panel's front (-Z), so models get an extra half turn compared with panels (v0.10 fix).
   */
  private fun face(dir: String) = 180f + when (dir) { "south" -> 0f; "north" -> 180f; "east" -> eastYaw; else -> -eastYaw }

  /** Place a model with its base at plan height [floorY], scaled to [height] metres, turned [yaw] degrees. */
  private fun prop(name: String, x: Float, z: Float, floorY: Float, height: Float, yaw: Float, lo: Float, hi: Float, mirrored: Boolean = false) {
    val k = height / (hi - lo)
    val y = if (mirrored) floorY + lo * k else floorY - lo * k
    sceneEntities += Entity.create(listOf(
        Mesh(Uri.parse("apk:///models/$name.glb")),
        Scale(Vector3(k, k, k)),
        Transform(Pose(p(x, y, z), Quaternion(0f, yaw, 0f))),
    ))
  }

  // ---------------------------------------------------------------- lighting for the props
  // The room itself carries baked light. These real-time lamps light the Meshy props to match it and put
  // highlights on the glossy floor.
  private val lights = mutableListOf<Pair<Entity, Float>>()        // light entity, base intensity
  private val glows = mutableListOf<Pair<Entity, FloatArray>>()    // additive halo, base colour
  private var lightLevel = 1

  /** Real-time lamp at plan point (x, y, z). [dir] is a plan-space direction for spots (null = point light). */
  private fun lamp(x: Float, y: Float, z: Float, r: Float, g: Float, b: Float, intensity: Float, range: Float,
                   dir: Vector3? = null, outer: Float = 40f, inner: Float = 25f) {
    val k = LIGHT_LEVELS[lightLevel]
    val light = if (dir == null) Light(type = LightType.POINT, color = Vector3(r, g, b), intensity = intensity * k, range = range)
    else Light(type = LightType.SPOT, color = Vector3(r, g, b), intensity = intensity * k, range = range,
        direction = Vector3(dir.x, dir.y, -dir.z).normalize(), spotOuterAngle = outer, spotInnerAngle = inner)
    val e = Entity.create(listOf(light, Transform(Pose(p(x, y, z)))))
    lights += e to intensity
    sceneEntities += e
  }

  /** Soft additive halo (fake bloom) between two plan corners. */
  private fun halo(x0: Float, y0: Float, z0: Float, x1: Float, y1: Float, z1: Float, r: Float, g: Float, b: Float) {
    val a = p(x0, y0, z0); val c = p(x1, y1, z1); val k = minOf(LIGHT_LEVELS[lightLevel], 1.8f)
    val m = Material(baseColor = Color4(r * k, g * k, b * k, 1f), unlit = true,
        alphaMode = AlphaMode.ADDITIVE.ordinal, baseTextureAndroidResourceId = R.drawable.glow_radial)
    val e = Entity.create(listOf(
        Mesh(Uri.parse("mesh://box")),
        Box(Vector3(minOf(a.x, c.x), minOf(a.y, c.y), minOf(a.z, c.z)), Vector3(maxOf(a.x, c.x), maxOf(a.y, c.y), maxOf(a.z, c.z))),
        m, Transform(Pose(Vector3(0f, 0f, 0f))),
    ))
    glows += e to floatArrayOf(r, g, b)
    sceneEntities += e
  }
  private fun ceilingHalo(x: Float, y: Float, z: Float, s: Float = 0.32f) = halo(x - s, y - 0.012f, z - s, x + s, y - 0.004f, z + s, 0.8f, 0.62f, 0.4f)

  /** A cycles the light level (saved). */
  private fun cycleLightLevel() {
    lightLevel = (lightLevel + 1) % LIGHT_LEVELS.size
    getPreferences(MODE_PRIVATE).edit().putInt("lightLevel", lightLevel).apply()
    val k = LIGHT_LEVELS[lightLevel]; val kg = minOf(k, 1.8f)
    for ((e, i) in lights) { val l = e.getComponent<Light>(); l.intensity = i * k; e.setComponent(l) }
    for ((e, c) in glows) { val m = e.getComponent<Material>(); m.baseColor = Color4(c[0] * kg, c[1] * kg, c[2] * kg, 1f); e.setComponent(m) }
  }

  private fun buildLights() {
    val down = Vector3(0f, -1f, 0f)
    // v1.3: the room and the static props carry baked light (Blender/Cycles), so real-time lamps are only for
    // what stays glossy and lit: the Supercar, the F1 car, the helmets and the trophies. Fewer lights = steadier
    // frame rate, and no lamp-selection popping as you walk.
    // car: theatre spots from the truss line + one raking spot (paint highlights)
    for (x in listOf(10.3f, 12f, 13.7f)) lamp(x, 7.5f, 9.5f, 1f, 0.93f, 0.82f, 14f, 12f, down, outer = 26f, inner = 14f)
    lamp(12f, 6.5f, 14.5f, 1f, 0.92f, 0.8f, 7f, 12f, Vector3(0f, -0.9f, -0.9f), outer = 30f, inner = 18f)
    // soffit glow round the downlights (additive halos; the light itself is baked)
    for (z in listOf(6.5f, 9.5f, 12.5f)) for (x in listOf(2f, 5f)) ceilingHalo(x, 4.0f, z)
    for (x in listOf(1.5f, 4.5f, 7.5f, 10.5f, 13.5f, 16.5f, 21f)) for (z in listOf(1.6f, 3.8f)) ceilingHalo(x, mz - 0.4f, z, 0.26f)
    for (z in listOf(6.5f, 9f)) ceilingHalo(21f, mz - 0.4f, z, 0.26f)
    for (z in listOf(12.5f, 15.5f)) for (x in listOf(20.8f, 22.8f)) ceilingHalo(x, 4.0f, z, 0.3f)
    lamp(6.15f, 1.9f, 0.6f, 1f, 0.85f, 0.65f, 3f, 2.6f)   // between the trophy cabinets
    // F1 display: wash on the car, pin light on the three helmet shelves
    lamp(21.6f, 3.7f, 8.0f, 1f, 0.92f, 0.8f, 11f, 5f, Vector3(0.4f, -1f, 0f), outer = 55f, inner = 30f)
    lamp(23.0f, 3.6f, 8.0f, 1f, 0.92f, 0.8f, 5f, 3f, Vector3(0.45f, -1f, 0f), outer = 62f, inner = 40f)
  }

  // ---------------------------------------------------------------- TV light: the screen lights the lounge a little
  // The room's light is baked, so the TV's spill is drawn as additive glow (on the wall round the TV, the rug /
  // floor in front and the soffit above) plus one real light for the sofa, table and speakers.
  // Colour comes from sampling the TV panel ~6x a second. DRM video (Kayo etc.) can't be read - it samples as
  // black - so while protected or unreadable video plays we fake a TV-ish flicker instead.
  private var tvScreen: View? = null
  @Volatile private var viewerNearTv = true        // updated each tick: within ~9 m of the TV wall
  @Volatile private var tvFullscreen = false
  @Volatile private var lastPlaying = 0L
  @Volatile private var lastProtected = 0L
  @Volatile private var sampled = floatArrayOf(0f, 0f, 0f)     // linear rgb of the screen, 0..1
  private var tvGlowOn = true
  private val glowCur = floatArrayOf(0f, 0f, 0f)
  private var tvGlowParts = listOf<Pair<Entity, Float>>()      // halo entity, weight
  private var tvLight: Entity? = null
  private var lastGlowTick = 0L
  private var flickerLevel = 0.6f; private var flickerTarget = 0.6f; private var nextCut = 0L
  private val rnd = java.util.Random()

  private fun startScreenSampler() {
    val bmp = android.graphics.Bitmap.createBitmap(24, 14, android.graphics.Bitmap.Config.ARGB_8888)
    val px = IntArray(24 * 14)
    val h = android.os.Handler(android.os.Looper.getMainLooper())
    var interval = 200L
    val task = object : Runnable {
      override fun run() {
        val v = tvScreen
        // Drawing the WebView into a bitmap runs on the main (frame) thread, so only do it when it can matter:
        // glow on, you're in the lounge, and the video isn't DRM (that reads as black; the glow fakes a flicker).
        val near = viewerNearTv
        val drm = System.nanoTime() - lastProtected < 3_000_000_000L   // same clock as MCBridge.media
        if (tvGlowOn && near && !drm && v != null && v.width > 0 && v.height > 0) {
          try {
            val t0 = System.nanoTime()
            bmp.eraseColor(Color.BLACK)
            val c = android.graphics.Canvas(bmp)
            c.scale(24f / v.width, 14f / v.height)
            v.draw(c)
            bmp.getPixels(px, 0, 24, 0, 0, 24, 14)
            var r = 0f; var g = 0f; var b = 0f
            for (p in px) {   // sRGB -> roughly linear, so bright areas dominate like real light
              val rr = Color.red(p) / 255f; val gg = Color.green(p) / 255f; val bb = Color.blue(p) / 255f
              r += rr * rr; g += gg * gg; b += bb * bb
            }
            val n = px.size.toFloat()
            sampled = floatArrayOf(r / n, g / n, b / n)
            // keep this under ~5% of the main thread: a 10 ms draw means sampling every 200 ms at most
            val ms = (System.nanoTime() - t0) / 1_000_000L
            interval = (ms * 20L).coerceIn(200L, 2000L)
          } catch (e: Exception) { sampled = floatArrayOf(0f, 0f, 0f) }
        }
        h.postDelayed(this, if (near) interval else 1000L)
      }
    }
    getPreferences(MODE_PRIVATE).getBoolean("tvGlow", true).let { tvGlowOn = it }
    h.postDelayed(task, 1000)
  }

  private fun tvHalo(x0: Float, y0: Float, z0: Float, x1: Float, y1: Float, z1: Float): Entity {
    val a = p(x0, y0, z0); val c = p(x1, y1, z1)
    val e = Entity.create(listOf(
        Mesh(Uri.parse("mesh://box")),
        Box(Vector3(minOf(a.x, c.x), minOf(a.y, c.y), minOf(a.z, c.z)), Vector3(maxOf(a.x, c.x), maxOf(a.y, c.y), maxOf(a.z, c.z))),
        Material(baseColor = Color4(0f, 0f, 0f, 1f), unlit = true, alphaMode = AlphaMode.ADDITIVE.ordinal,
            baseTextureAndroidResourceId = R.drawable.glow_radial),
        Transform(Pose(Vector3(0f, 0f, 0f))),
    ))
    sceneEntities += e
    return e
  }

  private fun buildTvGlow() {
    tvGlowParts = listOf(
        tvHalo(0.02f, 0.2f, 5.6f, 0.03f, 4.6f, 13.4f) to 0.55f,      // wall round the TV (bias-light look)
        tvHalo(0.6f, 0.014f, 6.6f, 6.2f, 0.018f, 12.4f) to 0.45f,    // floor + rug in front
        tvHalo(0.2f, 3.985f, 6.0f, 6.0f, 3.99f, 13.0f) to 0.22f,     // soffit above
    )
    tvLight = Entity.create(listOf(Light(type = LightType.POINT, color = Vector3(0f, 0f, 0f), intensity = 0f, range = 6.5f),
        Transform(Pose(p(1.3f, 1.8f, 9.5f)))))
    sceneEntities += tvLight!!
  }

  private fun updateTvGlow() {
    val now = System.nanoTime()
    if (now - lastGlowTick < 33_000_000L) return       // ~30 updates a second is plenty
    val dt = if (lastGlowTick == 0L) 0.033f else ((now - lastGlowTick) / 1e9f).coerceAtMost(0.1f)
    lastGlowTick = now
    val playing = tvFullscreen || now - lastPlaying < 1_500_000_000L
    val prot = now - lastProtected < 1_500_000_000L
    val s = sampled
    val lum = 0.2126f * s[0] + 0.7152f * s[1] + 0.0722f * s[2]
    val target = when {
      !tvGlowOn -> floatArrayOf(0f, 0f, 0f)
      playing && (prot || lum < 0.004f) -> {
        // can't see the picture: a soft cool TV flicker with the odd "scene cut"
        if (now > nextCut) { flickerTarget = 0.3f + rnd.nextFloat() * 0.7f; nextCut = now + (1_200_000_000L + rnd.nextInt(2800) * 1_000_000L) }
        flickerLevel += (flickerTarget - flickerLevel) * minOf(1f, dt * 6f)
        val t = now / 1e9f
        val k = 0.16f * (flickerLevel + 0.08f * kotlin.math.sin(t * 7.3f) + 0.05f * kotlin.math.sin(t * 13.1f))
        floatArrayOf(0.55f * k, 0.68f * k, 1f * k)
      }
      playing -> floatArrayOf(s[0], s[1], s[2])
      else -> floatArrayOf(s[0] * 0.6f, s[1] * 0.6f, s[2] * 0.6f)   // browsing: a white page still lights a little
    }
    // follow quickly when it gets brighter, fade a bit slower
    for (i in 0..2) {
      val rate = if (target[i] > glowCur[i]) 10f else 4f
      glowCur[i] += (target[i] - glowCur[i]) * minOf(1f, dt * rate)
    }
    val (r, g, b) = Triple(glowCur[0], glowCur[1], glowCur[2])
    for ((e, w) in tvGlowParts) {
      val m = e.getComponent<Material>(); m.baseColor = Color4(r * w, g * w, b * w, 1f); e.setComponent(m)
    }
    tvLight?.let { e ->
      val l = e.getComponent<Light>()
      val mx = maxOf(r, g, b, 1e-4f)
      l.color = Vector3(r / mx, g / mx, b / mx); l.intensity = mx * 6f * LIGHT_LEVELS[lightLevel]
      e.setComponent(l)
    }
  }

  // ---------------------------------------------------------------- the TV: toolbar + WebView

  private var web: WebView? = null
  private var urlBox: EditText? = null
  private var typeIntoUrl = false

  @SuppressLint("SetJavaScriptEnabled", "ClickableViewAccessibility")
  private fun buildTv(ctx: Context): View {
    val root = LinearLayout(ctx).apply { orientation = LinearLayout.VERTICAL; setBackgroundColor(Color.BLACK) }
    // Fullscreen layer: when a page asks for fullscreen (Kayo's player button), the video view goes here
    // and fills the whole TV, hiding the toolbar and the site's navigation.
    val screen = android.widget.FrameLayout(ctx).apply { setBackgroundColor(Color.BLACK) }
    tvScreen = screen
    startScreenSampler()
    val full = android.widget.FrameLayout(ctx).apply { setBackgroundColor(Color.BLACK); visibility = View.GONE }
    var fullView: View? = null
    var fullCallback: WebChromeClient.CustomViewCallback? = null
    val exitFull = Button(ctx).apply {
      text = "✕ Exit fullscreen"; textSize = 18f; isAllCaps = false; alpha = 0.55f
      setOnClickListener { fullCallback?.onCustomViewHidden() ?: web?.evaluateJavascript("document.exitFullscreen&&document.exitFullscreen()", null) }
    }
    // Toolbar (v1.3): dark glass bar, pill buttons, a thin racing-red line underneath.
    val bar = LinearLayout(ctx).apply {
      orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL
      background = android.graphics.drawable.LayerDrawable(arrayOf(
          android.graphics.drawable.GradientDrawable(android.graphics.drawable.GradientDrawable.Orientation.TOP_BOTTOM,
              intArrayOf(Color.rgb(24, 24, 28), Color.rgb(12, 12, 14))),
          android.graphics.drawable.ColorDrawable(ACCENT))).apply { setLayerGravity(1, Gravity.BOTTOM); setLayerHeight(1, 3) }
      setPadding(14, 10, 14, 12)
    }
    val web = WebView(ctx).also { this.web = it }
    web.setOnTouchListener { _, _ -> typeIntoUrl = false; false }
    val url = EditText(ctx).also { urlBox = it }.apply {
      showSoftInputOnFocus = false
      setOnFocusChangeListener { _, f -> if (f) { typeIntoUrl = true; keyboardShow = true; keyboardPending = true } }
      setOnClickListener { typeIntoUrl = true; keyboardShow = true; keyboardPending = true }
      setSingleLine(); textSize = 19f; setTextColor(Color.rgb(230, 230, 235)); setHintTextColor(Color.rgb(120, 120, 128))
      hint = "Search or enter address"; imeOptions = EditorInfo.IME_ACTION_GO
      background = android.graphics.drawable.GradientDrawable().apply { cornerRadius = 40f; setColor(Color.rgb(34, 34, 40)); setStroke(2, Color.rgb(52, 52, 60)) }
      setPadding(26, 10, 26, 10)
      setOnEditorActionListener { v, action, ev ->
        if (action == EditorInfo.IME_ACTION_GO || ev?.keyCode == KeyEvent.KEYCODE_ENTER) { web.loadUrl(fix(v.text.toString())); true } else false
      }
    }
    val medium = android.graphics.Typeface.create("sans-serif-medium", android.graphics.Typeface.NORMAL)
    fun pillBg(base: Int) = android.graphics.drawable.StateListDrawable().apply {
      fun shape(c: Int) = android.graphics.drawable.GradientDrawable().apply { cornerRadius = 40f; setColor(c) }
      addState(intArrayOf(android.R.attr.state_pressed), shape(ACCENT))
      addState(intArrayOf(android.R.attr.state_hovered), shape(Color.rgb(78, 78, 88)))
      addState(intArrayOf(), shape(base))
    }
    fun btn(label: String, base: Int = Color.rgb(40, 40, 46), onClick: () -> Unit) = Button(ctx).apply {
      text = label; textSize = 18f; isAllCaps = false; typeface = medium; setTextColor(Color.WHITE)
      stateListAnimator = null; minWidth = 0; minimumWidth = 0; minHeight = 0; minimumHeight = 0
      setPadding(24, 8, 24, 8); background = pillBg(base); setOnClickListener { onClick() }
    }
    fun add(v: View, gap: Int = 5) = bar.addView(v, LinearLayout.LayoutParams(WRAP_CONTENT, 58).apply { setMargins(gap, 0, gap, 0) })
    fun spacer() = bar.addView(View(ctx).apply { setBackgroundColor(Color.rgb(50, 50, 58)) }, LinearLayout.LayoutParams(2, 34).apply { setMargins(10, 0, 10, 0) })
    // a toggle pill shows its state by colour (red = on)
    fun toggle(label: String, key: String, def: Boolean, onChange: (Boolean) -> Unit): Button {
      var on = getPreferences(MODE_PRIVATE).getBoolean(key, def)
      val b = btn(label, if (on) ACCENT_DIM else Color.rgb(40, 40, 46)) {}
      b.setOnClickListener {
        on = !on
        getPreferences(MODE_PRIVATE).edit().putBoolean(key, on).apply()
        b.background = pillBg(if (on) ACCENT_DIM else Color.rgb(40, 40, 46))
        onChange(on)
      }
      return b
    }
    add(btn("‹  Back") { if (web.canGoBack()) web.goBack() })
    add(btn("⟳") { web.reload() })
    spacer()
    add(btn("Kayo", Color.rgb(58, 58, 68)) { web.loadUrl(KAYO) })
    add(btn("YouTube", Color.rgb(58, 58, 68)) { web.loadUrl("https://m.youtube.com/") })
    add(btn("Sign in") { web.loadUrl("https://kayosports.com.au/login") })
    spacer()
    bar.addView(url, LinearLayout.LayoutParams(0, 58, 1f).apply { setMargins(5, 0, 5, 0) })
    add(btn("Go", ACCENT_DIM) { web.loadUrl(fix(url.text.toString())) })
    spacer()
    add(btn("Size") { tvSizePending = true })
    add(btn("⌨") { keyboardShow = !keyboardShow; keyboardPending = true })
    add(toggle("Glow", "tvGlow", tvGlowOn) { tvGlowOn = it })
    tvAudioOn = getPreferences(MODE_PRIVATE).getBoolean("tvAudio", true)
    add(toggle("3D ♪", "tvAudio", tvAudioOn) { tvAudioOn = it; lastPan = 9f; lastGain = 9f })   // push the new state next tick
    bar.addView(android.widget.TextView(ctx).apply {   // which build is installed
      text = "v" + (runCatching { ctx.packageManager.getPackageInfo(ctx.packageName, 0).versionName }.getOrNull() ?: "?")
      textSize = 14f; setTextColor(Color.rgb(110, 110, 120)); setPadding(12, 0, 6, 0); gravity = Gravity.CENTER_VERTICAL
    }, LinearLayout.LayoutParams(WRAP_CONTENT, MATCH_PARENT))

    CookieManager.getInstance().apply { setAcceptCookie(true); setAcceptThirdPartyCookies(web, true) }
    web.settings.apply {
      javaScriptEnabled = true
      domStorageEnabled = true
      databaseEnabled = true
      mediaPlaybackRequiresUserGesture = false
      setGeolocationEnabled(true)
      loadWithOverviewMode = true
      useWideViewPort = true
      // Kayo sends anything that says "Android" to the Play Store app. Present as desktop Chrome
      // (same engine version), like the Quest Browser does, so the web player is used instead.
      val chrome = Regex("Chrome/([\\d.]+)").find(userAgentString)?.groupValues?.get(1) ?: "132.0.0.0"
      userAgentString = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/$chrome Safari/537.36"
    }
    // Hide the other "I'm Android" signals (client hints, platform, touch) before any page script runs.
    if (androidx.webkit.WebViewFeature.isFeatureSupported(androidx.webkit.WebViewFeature.DOCUMENT_START_SCRIPT)) {
      androidx.webkit.WebViewCompat.addDocumentStartJavaScript(web,
          "try{Object.defineProperty(navigator,'platform',{get:()=>'Linux x86_64'});" +
          "Object.defineProperty(navigator,'maxTouchPoints',{get:()=>0});" +
          "if(navigator.userAgentData){var b=navigator.userAgentData.brands;" +
          "Object.defineProperty(navigator,'userAgentData',{get:()=>({brands:b,mobile:false,platform:'Linux'," +
          "getHighEntropyValues:()=>Promise.resolve({brands:b,mobile:false,platform:'Linux',platformVersion:'6.0.0',architecture:'x86',model:''})," +
          "toJSON:()=>({brands:b,mobile:false,platform:'Linux'})})});}}catch(e){}",
          setOf("*"))
    }
    // TV sound comes from the TV: the app calls __mcSpatial(pan, gain) as you move (updateTvAudio).
    if (androidx.webkit.WebViewFeature.isFeatureSupported(androidx.webkit.WebViewFeature.DOCUMENT_START_SCRIPT))
      androidx.webkit.WebViewCompat.addDocumentStartJavaScript(web, TV_AUDIO_JS, setOf("*"))
    // When a text box on the page gets focus, bring the keyboard over.
    web.addJavascriptInterface(PageBridge(), "MCBridge")
    if (androidx.webkit.WebViewFeature.isFeatureSupported(androidx.webkit.WebViewFeature.DOCUMENT_START_SCRIPT)) {
      androidx.webkit.WebViewCompat.addDocumentStartJavaScript(web,
          "setInterval(function(){var p=0,e=0;document.querySelectorAll('video').forEach(function(v){" +
          "if(!v.paused&&!v.ended&&v.readyState>2){p=1;if(v.mediaKeys)e=1;}});if(p){try{MCBridge.media(p,e)}catch(x){}}},500);",
          setOf("*"))
    }
    if (androidx.webkit.WebViewFeature.isFeatureSupported(androidx.webkit.WebViewFeature.DOCUMENT_START_SCRIPT)) {
      androidx.webkit.WebViewCompat.addDocumentStartJavaScript(web,
          "document.addEventListener('focusin',function(e){var t=e.composedPath?e.composedPath()[0]:e.target;" +
          "if(t&&(t.isContentEditable||t.tagName==='TEXTAREA'||(t.tagName==='INPUT'&&!/^(button|submit|checkbox|radio|range|color|file|image|reset)$/i.test(t.type))))" +
          "{try{MCBridge.textFocus()}catch(x){}}},true);" +
          "document.addEventListener('focusout',function(){setTimeout(function(){var a=document.activeElement;" +
          "while(a&&a.shadowRoot&&a.shadowRoot.activeElement)a=a.shadowRoot.activeElement;" +
          "if(a&&(a.isContentEditable||a.tagName==='TEXTAREA'||a.tagName==='INPUT'))return;" +   // still in a box (e.g. window lost focus)
          "try{MCBridge.textBlur()}catch(x){}},300)},true);", setOf("*"))
    }
    web.webViewClient = object : WebViewClient() {
      override fun onPageFinished(view: WebView, u: String) { url.setText(u) }
      // Never leave the TV for app-store / app links.
      override fun shouldOverrideUrlLoading(view: WebView, req: android.webkit.WebResourceRequest): Boolean {
        val u = req.url
        val scheme = u.scheme ?: ""
        if (scheme != "http" && scheme != "https") return true             // intent://, market://, kayo:// ...
        if (u.host?.endsWith("play.google.com") == true) return true
        return false
      }
    }
    web.webChromeClient = object : WebChromeClient() {
      // DRM (Widevine "protected media ID"), autoplay etc.
      override fun onPermissionRequest(request: PermissionRequest) {
        runOnUiThread { request.grant(request.resources) }
      }
      // Kayo's Australia check.
      override fun onShowCustomView(view: View, callback: CustomViewCallback) {
        tvFullscreen = true
        if (fullView != null) { callback.onCustomViewHidden(); return }
        fullView = view; fullCallback = callback
        full.addView(view, 0, android.widget.FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        full.visibility = View.VISIBLE; root.visibility = View.GONE
      }
      override fun onHideCustomView() {
        tvFullscreen = false
        fullView?.let { full.removeView(it) }
        fullView = null; fullCallback = null
        full.visibility = View.GONE; root.visibility = View.VISIBLE
      }
      override fun onGeolocationPermissionsShowPrompt(origin: String, callback: GeolocationPermissions.Callback) {
        callback.invoke(origin, true, false)
      }
    }
    root.addView(bar, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
    root.addView(web, LinearLayout.LayoutParams(MATCH_PARENT, 0, 1f))
    full.addView(exitFull, android.widget.FrameLayout.LayoutParams(WRAP_CONTENT, WRAP_CONTENT, Gravity.TOP or Gravity.END))
    screen.addView(root, android.widget.FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
    screen.addView(full, android.widget.FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
    web.loadUrl(KAYO)
    return screen
  }

  // ---------------------------------------------------------------- welcome card
  private fun buildWelcome(ctx: Context): View {
    val bold = android.graphics.Typeface.create("sans-serif-black", android.graphics.Typeface.ITALIC)
    val medium = android.graphics.Typeface.create("sans-serif-medium", android.graphics.Typeface.NORMAL)
    val root = LinearLayout(ctx).apply {
      orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER_HORIZONTAL; setPadding(60, 44, 60, 40)
      background = android.graphics.drawable.GradientDrawable(android.graphics.drawable.GradientDrawable.Orientation.TOP_BOTTOM,
          intArrayOf(Color.argb(242, 22, 22, 27), Color.argb(242, 10, 10, 12))).apply { cornerRadius = 44f; setStroke(2, Color.argb(90, 255, 255, 255)) }
    }
    fun tv(t: String, size: Float, col: Int, tf: android.graphics.Typeface = medium, ls: Float = 0f) = android.widget.TextView(ctx).apply {
      text = t; textSize = size; setTextColor(col); typeface = tf; letterSpacing = ls; gravity = Gravity.CENTER
    }
    root.addView(tv("MAN CAVE", 64f, Color.WHITE, bold, 0.04f))
    root.addView(View(ctx).apply { setBackgroundColor(ACCENT) }, LinearLayout.LayoutParams(220, 6).apply { setMargins(0, 6, 0, 14) })
    root.addView(tv("SUPERCARS  ·  FORMULA 1", 22f, Color.rgb(200, 200, 208), medium, 0.3f))
    val grid = android.widget.GridLayout(ctx).apply { columnCount = 2; setPadding(0, 34, 0, 26) }
    for ((k, v) in listOf("Left stick" to "Walk", "Right stick" to "Turn", "B" to "Sit on the sofa / stand up",
        "Y" to "Back to the entrance", "A" to "Lighting level", "Trigger" to "Use the TV and keyboard")) {
      grid.addView(tv(k, 22f, Color.WHITE, medium).apply {
        gravity = Gravity.END
        background = android.graphics.drawable.GradientDrawable().apply { cornerRadius = 30f; setColor(Color.rgb(44, 44, 52)) }
        setPadding(22, 6, 22, 6)
      }, android.widget.GridLayout.LayoutParams().apply { setMargins(0, 6, 22, 6); setGravity(Gravity.END) })
      grid.addView(tv(v, 22f, Color.rgb(205, 205, 212)).apply { gravity = Gravity.START },
          android.widget.GridLayout.LayoutParams().apply { setMargins(0, 6, 0, 6); setGravity(Gravity.START or Gravity.CENTER_VERTICAL) })
    }
    root.addView(grid)
    root.addView(tv("Press any button to start", 18f, Color.rgb(140, 140, 150)))
    return root
  }

  // ---------------------------------------------------------------- in-VR keyboard

  private var shift = false
  private val letterKeys = mutableListOf<Button>()
  private var preview: android.widget.TextView? = null

  private fun keyBg(ctx: Context, base: Int) = android.graphics.drawable.StateListDrawable().apply {
    fun shape(c: Int) = android.graphics.drawable.GradientDrawable().apply { cornerRadius = 14f; setColor(c) }
    addState(intArrayOf(android.R.attr.state_pressed), shape(Color.rgb(200, 40, 30)))
    addState(intArrayOf(android.R.attr.state_hovered), shape(Color.rgb(90, 90, 98)))
    addState(intArrayOf(), shape(base))
  }

  private fun buildKeyboard(ctx: Context): View {
    val root = LinearLayout(ctx).apply {
      orientation = LinearLayout.VERTICAL; setPadding(14, 12, 14, 14)
      background = android.graphics.drawable.GradientDrawable().apply { cornerRadius = 28f; setColor(Color.argb(235, 14, 14, 16)) }
    }
    // what you're typing (passwords shown as dots), plus a hide button
    val top = LinearLayout(ctx).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
    preview = android.widget.TextView(ctx).apply {
      textSize = 24f; setTextColor(Color.WHITE); setPadding(18, 0, 18, 0); isSingleLine = true
      ellipsize = android.text.TextUtils.TruncateAt.START; text = "Tap a box on the TV, then type"
      background = android.graphics.drawable.GradientDrawable().apply { cornerRadius = 12f; setColor(Color.rgb(34, 34, 38)) }
      gravity = Gravity.CENTER_VERTICAL
    }
    top.addView(preview, LinearLayout.LayoutParams(0, MATCH_PARENT, 1f).apply { setMargins(4, 4, 8, 4) })
    top.addView(Button(ctx).apply {
      text = "Hide ✕"; textSize = 20f; isAllCaps = false; setTextColor(Color.WHITE); background = keyBg(ctx, Color.rgb(60, 60, 66))
      setOnClickListener { keyboardShow = false; keyboardPending = true }
    }, LinearLayout.LayoutParams(WRAP_CONTENT, MATCH_PARENT).apply { setMargins(4, 4, 4, 4) })
    root.addView(top, LinearLayout.LayoutParams(MATCH_PARENT, 0, 0.9f))
    val rows = listOf(
        "1 2 3 4 5 6 7 8 9 0 BACK",
        "q w e r t y u i o p @",
        "a s d f g h j k l ENTER",
        "SHIFT z x c v b n m . -",
        "SYM _ SPACE .com .com.au TAB",
    )
    for (row in rows) {
      val line = LinearLayout(ctx).apply { orientation = LinearLayout.HORIZONTAL }
      for (k in row.split(" ")) {
        val weight = when (k) { "SPACE" -> 4.2f; "ENTER" -> 1.9f; "SHIFT", "BACK", "TAB", ".com.au", "SYM" -> 1.5f; ".com" -> 1.3f; else -> 1f }
        val label = when (k) { "SHIFT" -> "⇧"; "BACK" -> "⌫"; "ENTER" -> "Enter ⏎"; "TAB" -> "Next ⇥"; "SPACE" -> ""; "SYM" -> "#+="; else -> k }
        val special = k.length > 1
        val b = Button(ctx).apply {
          text = label; textSize = if (special) 22f else 28f; isAllCaps = false; setPadding(0, 0, 0, 0)
          setTextColor(Color.WHITE)
          background = keyBg(ctx, when (k) { "ENTER" -> Color.rgb(170, 30, 24); else -> if (special) Color.rgb(52, 52, 58) else Color.rgb(36, 36, 41) })
          setOnClickListener { press(k) }
        }
        if (k.length == 1) letterKeys.add(b)
        line.addView(b, LinearLayout.LayoutParams(0, MATCH_PARENT, weight).apply { setMargins(5, 5, 5, 5) })
      }
      root.addView(line, LinearLayout.LayoutParams(MATCH_PARENT, 0, 1f))
    }
    return root
  }

  private var symbols = false
  private val SYM_MAP = mapOf("q" to "!", "w" to "#", "e" to "$", "r" to "%", "t" to "&", "y" to "*", "u" to "(", "i" to ")", "o" to "+",
      "p" to "=", "a" to "?", "s" to "/", "d" to ":", "f" to ";", "g" to "'", "h" to "\"", "j" to ",", "k" to "<", "l" to ">",
      "z" to "[", "x" to "]", "c" to "{", "v" to "}", "b" to "~", "n" to "^", "m" to "|")

  private fun relabel() {
    for (b in letterKeys) {
      val base = b.tag as? String ?: b.text.toString().lowercase().also { b.tag = it }
      b.text = when {
        symbols && SYM_MAP.containsKey(base) -> SYM_MAP[base]
        shift && base[0].isLetter() -> base.uppercase()
        else -> base
      }
    }
  }

  /** Ask the page what's in the focused box and show it on the keyboard. */
  private fun refreshPreview() {
    val u = urlBox
    if (typeIntoUrl && u != null) { preview?.text = u.text.toString(); return }
    web?.evaluateJavascript("(function(){var e=document.activeElement;while(e&&e.shadowRoot&&e.shadowRoot.activeElement)e=e.shadowRoot.activeElement;" +
        "if(!e||!('value' in e))return '';return (e.type==='password'?'•'.repeat(e.value.length):e.value);})()") { v ->
      preview?.text = try { org.json.JSONArray("[$v]").getString(0) } catch (x: Exception) { "" }
    }
  }

  // ---- show / hide: the keyboard comes to you (in front, below eye level) when a text box is tapped
  @Volatile private var keyboardPending = false
  @Volatile private var keyboardShow = false
  private var keyboardEntity: Entity? = null

  @Volatile private var lastFocus = 0L
  inner class PageBridge {
    // reported by every frame of the page twice a second: is a <video> playing, and is it DRM-protected?
    @android.webkit.JavascriptInterface fun media(playing: Int, protected: Int) {
      val now = System.nanoTime()
      if (playing == 1) { lastPlaying = now; if (protected == 1) lastProtected = now }
    }
    @android.webkit.JavascriptInterface fun textFocus() { lastFocus = System.nanoTime(); keyboardShow = true; keyboardPending = true }
    // the page left its text box (e.g. form submitted, clicked elsewhere): tuck the keyboard away
    @android.webkit.JavascriptInterface fun textBlur() {
      val at = System.nanoTime()
      web?.postDelayed({ if (lastFocus < at && !typeIntoUrl) { keyboardShow = false; keyboardPending = true } }, 500)
    }
  }
  private var keyboardAt: Vector3? = null

  /** Put the keyboard away if you walk off and leave it. */
  private fun keyboardAutoHide() {
    val at = keyboardAt ?: return
    if (!keyboardShow) return
    val h = scene.getViewerPose().t
    val dx = h.x - at.x; val dz = h.z - at.z
    if (dx * dx + dz * dz > 2.5f * 2.5f) { keyboardShow = false; applyKeyboard() }
  }

  private fun applyKeyboard() {
    val e = keyboardEntity ?: return
    if (!keyboardShow) { e.setComponent(Visible(false)); keyboardAt = null; return }
    val head = scene.getViewerPose()
    val f = head.forward()
    val len = kotlin.math.sqrt(f.x * f.x + f.z * f.z).coerceAtLeast(1e-3f)
    val fx = f.x / len; val fz = f.z / len
    // panel front is -Z at yaw 0: pick the yaw that turns it to face back at you
    var best = 0f; var bestDot = -2f
    for (a in 0 until 360 step 3) {
      val v = Quaternion(0f, a.toFloat(), 0f) * Vector3(0f, 0f, -1f)
      val dot = -(v.x * fx + v.z * fz)
      if (dot > bestDot) { bestDot = dot; best = a.toFloat() }
    }
    // ~arm's length, below your line of sight so it doesn't cover the TV; grab it (grip) to move it
    val pos = Vector3(head.t.x + fx * 0.5f, (head.t.y - 0.5f).coerceAtLeast(0.5f), head.t.z + fz * 0.5f)
    keyboardAt = pos
    e.setComponents(listOf(Visible(true), Transform(Pose(pos, Quaternion(0f, best, 0f)))))
    refreshPreview()
  }

  private fun press(k: String) {
    when (k) {
      "SHIFT" -> { shift = !shift; relabel() }
      "SYM" -> { symbols = !symbols; relabel() }
      "BACK" -> backspace()
      "ENTER" -> enter()
      "TAB" -> js("(function(){var f=[...document.querySelectorAll('input,select,textarea,button')].filter(e=>!e.disabled&&e.offsetParent);var i=f.indexOf(document.activeElement);if(f[i+1])f[i+1].focus();})()")
      "SPACE" -> type(" ")
      else -> {
        val t = when { symbols && SYM_MAP.containsKey(k) -> SYM_MAP.getValue(k); shift && k.length == 1 -> k.uppercase(); else -> k }
        type(t); if (shift) press("SHIFT")
      }
    }
    web?.postDelayed({ refreshPreview() }, 60)
  }

  private fun type(t: String) {
    val u = urlBox
    if (typeIntoUrl && u != null) { u.text.replace(maxOf(u.selectionStart, 0), maxOf(u.selectionEnd, 0), t); return }
    val q = org.json.JSONObject.quote(t)
    // Native value setter + input event so React-style forms (like Kayo's) notice the change.
    js("(function(t){var e=document.activeElement;while(e&&e.shadowRoot&&e.shadowRoot.activeElement)e=e.shadowRoot.activeElement;" +
        "if(!e||!('value' in e))return;var d=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),'value');" +
        "var s,n;try{s=e.selectionStart;n=e.selectionEnd}catch(x){}if(s==null){s=n=e.value.length}" +
        "d.set.call(e,e.value.slice(0,s)+t+e.value.slice(n));try{e.selectionStart=e.selectionEnd=s+t.length}catch(x){}" +
        "e.dispatchEvent(new Event('input',{bubbles:true}));})($q)")
  }

  private fun backspace() {
    val u = urlBox
    if (typeIntoUrl && u != null) {
      val s = maxOf(u.selectionStart, 0); val e = maxOf(u.selectionEnd, 0)
      if (s != e) u.text.delete(s, e) else if (s > 0) u.text.delete(s - 1, s)
      return
    }
    js("(function(){var e=document.activeElement;if(!e||!('value' in e))return;var d=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),'value');" +
        "var s,n;try{s=e.selectionStart;n=e.selectionEnd}catch(x){}if(s==null){s=n=e.value.length}if(s==n&&s>0)s--;" +
        "d.set.call(e,e.value.slice(0,s)+e.value.slice(n));try{e.selectionStart=e.selectionEnd=s}catch(x){}" +
        "e.dispatchEvent(new Event('input',{bubbles:true}));})()")
  }

  private fun enter() {
    val u = urlBox
    if (typeIntoUrl && u != null) { web?.loadUrl(fix(u.text.toString())); typeIntoUrl = false; keyboardShow = false; keyboardPending = true; return }
    js("(function(){var e=document.activeElement;if(!e)return;" +
        "['keydown','keypress','keyup'].forEach(function(t){e.dispatchEvent(new KeyboardEvent(t,{key:'Enter',code:'Enter',keyCode:13,which:13,bubbles:true}))});" +
        "if(e.form){if(e.form.requestSubmit)e.form.requestSubmit();else e.form.submit();}})()")
  }

  private fun js(code: String) { web?.evaluateJavascript(code, null) }

  private fun fix(u: String): String {
    val t = u.trim()
    return if (t.startsWith("http://") || t.startsWith("https://")) t else "https://$t"
  }

  companion object {
    const val TV_W = 3.0f
    const val TV_H = 1.78f
    val TV_SIZES = floatArrayOf(3.0f, 3.6f, 4.2f, 5.0f)
    const val WALK_SPEED = 2.0f
    const val TURN_SPEED = 100f      // degrees per second
    /**
     * Same-origin / MSE (blob:) video is routed through Web Audio (element -> stereo pan -> gain) so it pans
     * towards the TV. DRM video (Kayo, Netflix: mediaKeys set) and cross-origin files can't be routed without
     * going silent, so they only get the distance fade via element.volume. Routing is decided once per element.
     */
    const val TV_AUDIO_JS = "(function(){var S={pan:0,gain:1};" +
        "function route(v){if(v.__mc)return v.__mc;var src=v.currentSrc||'';" +
        "var ok=!v.mediaKeys&&(src.indexOf('blob:')==0||src.indexOf(location.origin)==0);" +
        "if(!ok||v.paused)return null;" +
        "try{var C=window.__mcCtx||(window.__mcCtx=new (window.AudioContext||window.webkitAudioContext)());" +
        "var n=C.createMediaElementSource(v),p=C.createStereoPanner(),g=C.createGain();" +
        "n.connect(p);p.connect(g);g.connect(C.destination);v.__mc={p:p,g:g,C:C};}catch(e){v.__mc={fail:1};}" +
        "return v.__mc;}" +
        "function apply(){document.querySelectorAll('video,audio').forEach(function(v){var m=route(v);" +
        "if(m&&!m.fail){if(m.C.state!=='running')m.C.resume();m.p.pan.value=S.pan;m.g.gain.value=S.gain;" +
        "if(v.__mcVol!==undefined){v.volume=v.__mcVol;delete v.__mcVol;}}" +
        "else{if(v.__mcVol===undefined)v.__mcVol=v.volume;v.volume=Math.max(0,Math.min(1,v.__mcVol*S.gain));}});}" +
        "window.__mcSpatial=function(pan,gain){S.pan=pan;S.gain=gain;apply();};" +
        "document.addEventListener('play',function(){setTimeout(apply,300);},true);})();"
    const val WELCOME_W = 0.9f       // welcome card width, metres
    const val KB_W = 0.7f            // keyboard width, metres (was 1.1 m)
    val LIGHT_LEVELS = floatArrayOf(0.5f, 1f, 1.8f, 3f)   // A button cycles these
    const val KAYO = "https://kayosports.com.au/"
    val ACCENT = Color.rgb(225, 6, 0)          // racing red: pressed buttons, the bar's underline
    val ACCENT_DIM = Color.rgb(150, 18, 14)    // toggles that are on, Go
  }
}
