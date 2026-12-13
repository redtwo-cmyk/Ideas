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

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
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
                    shape = QuadShapeOptions(width = 1.1f, height = 0.46f),
                    display = DpDisplayOptions(width = 1100f, height = 460f),
                )
              },
          ))

  override fun onSceneReady() {
    super.onSceneReady()
    // The room is baked (emissive); this ambient + the lamps in buildLights() light the props to match it.
    scene.setLightingEnvironment(
        ambientColor = Vector3(0.2f, 0.18f, 0.16f),
        sunColor = Vector3(0.18f, 0.15f, 0.12f),
        sunDirection = Vector3(-0.3f, -1f, 0.25f),
        environmentIntensity = 0.22f,
    )
    lightLevel = getPreferences(MODE_PRIVATE).getInt("lightLevel", 1).coerceIn(0, LIGHT_LEVELS.size - 1)
    // Which yaw turns a panel's front (it faces -Z by default) to face east (+X)? Work it out from the
    // SDK's own maths so we don't depend on the handedness convention.
    val probe = Quaternion(0f, 90f, 0f) * Vector3(0f, 0f, -1f)
    eastYaw = if (probe.x > 0f) 90f else -90f
    mirrorX = getPreferences(MODE_PRIVATE).getBoolean("mirrorX", true)
    buildWorld()
    // TV on the west wall (faces east, towards the sofa). Plan point x 0.14, z 9.5, centre 1.9 m high.
    tvEntity = Entity.create(listOf(Panel(R.id.tv_panel), Transform(Pose(p(0.16f, 1.9f, 9.5f), Quaternion(0f, eastYaw, 0f)))))
    tvSize = getPreferences(MODE_PRIVATE).getInt("tvSize", 0).coerceIn(0, TV_SIZES.size - 1)
    applyTvSize()
    // Keyboard floats between the sofa and the coffee table, facing the seat.
    Entity.create(listOf(Panel(R.id.keyboard_panel), Transform(Pose(p(3.55f, 0.95f, 9.5f), Quaternion(0f, eastYaw, 0f)))))
    goEntrance()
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
      if (pressed and ButtonBits.ButtonB != 0) goSofa()
      if (pressed and ButtonBits.ButtonY != 0) goEntrance()
      if (pressed and ButtonBits.ButtonA != 0) cycleLightLevel()
      if (pressed and ButtonBits.ButtonX != 0) toggleMirror()
      held = held or c.buttonState
    }
    smoothWalk(held)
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
  private fun goSofa() { val s = p(4.3f, 0f, 9.5f); scene.setViewOrigin(s.x, 0f, s.z, eastYaw) }       // faces west (-X): same turn as a panel facing east
  private fun goEntrance() { val s = p(12f, 0f, 16f); scene.setViewOrigin(s.x, 0f, s.z) }               // faces north (+Z)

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
   * mirrorX: the SDK converts glTF into its left-handed space; we believe it mirrors X, so the default GLBs are
   * pre-mirrored. If the room comes out back to front, X swaps to the "-alt" set (and remembers it).
   */
  private var mirrorX = true
  private val sceneEntities = mutableListOf<Entity>()

  private fun buildWorld() {
    sceneEntities.forEach { it.destroy() }
    sceneEntities.clear()
    lights.clear(); glows.clear()
    val sfx = if (mirrorX) "" else "-alt"
    for (g in listOf("mirror", "floor", "walls", "mezz", "fit", "roof")) {
      val parts = mutableListOf<ComponentBase>(Mesh(Uri.parse("apk:///models/room-$g$sfx.glb")), Transform(Pose(Vector3(0f, 0f, 0f))))
      if (g == "floor") parts.add(SupportsLocomotion())
      sceneEntities += Entity.create(parts)
    }
    buildGlass()
    buildProps()
    buildLights()
  }

  private fun buildGlass() {
    val glass = Material(baseColor = Color4(0.6f, 0.68f, 0.72f, 0.12f), roughnessInternal = 0.05f, metallicInternal = 0f,
        alphaMode = AlphaMode.TRANSLUCENT.ordinal)
    // mezzanine balustrade
    sceneEntities += pb(0f, mz, 4.965f, 18.95f, mz + 1.07f, 4.985f, glass)
    sceneEntities += pb(18.965f, mz, 5.05f, 18.985f, mz + 1.07f, 10.95f, glass)
    sceneEntities += pb(19.05f, mz, 10.965f, 24f, mz + 1.07f, 10.985f, glass)
    // stair balustrade (one sloped pane is not possible with boxes: a low glass upstand along the open side)
    // trophy cabinets: front + sides
    for (x in listOf(4.8f, 6.3f)) {
      sceneEntities += pb(x + 0.04f, 0.15f, 0.785f, x + 1.16f, 2.15f, 0.8f, glass)
      sceneEntities += pb(x, 0.15f, 0.24f, x + 0.015f, 2.15f, 0.76f, glass)
      sceneEntities += pb(x + 1.185f, 0.15f, 0.24f, x + 1.2f, 2.15f, 0.76f, glass)
    }
    // race-suit case
    sceneEntities += pb(22.6f, 0.15f, 5.3f, 23.4f, 2.2f, 6.1f, glass)
  }

  // ---------------------------------------------------------------- props (layout shared with Blender: assets/props.json)
  private fun buildProps() {
    val j = org.json.JSONObject(assets.open("props.json").bufferedReader().readText())
    val bounds = j.getJSONObject("bounds")
    val arr = j.getJSONArray("props")
    for (i in 0 until arr.length()) {
      val o = arr.getJSONObject(i)
      val name = o.getString("name")
      val b = bounds.optJSONArray(name) ?: bounds.getJSONArray(if (name.startsWith("helmet")) "helmet" else "trophy-cup")
      val f = o.getString("face")
      val yaw = if (f.startsWith("raw:")) rawYaw(name, f.substring(4).toFloat()) else face(f)
      prop(name, o.getDouble("x").toFloat(), o.getDouble("z").toFloat(), o.getDouble("floorY").toFloat(),
          o.getDouble("height").toFloat(), yaw, b.getDouble(0).toFloat(), b.getDouble(1).toFloat())
      if (name == "car") {   // its reflection under the glossy floor (pre-mirrored, self-lit copy)
        prop("car-mirror", o.getDouble("x").toFloat(), o.getDouble("z").toFloat(), -o.getDouble("floorY").toFloat(),
            o.getDouble("height").toFloat(), yaw, b.getDouble(0).toFloat(), b.getDouble(1).toFloat(), mirrored = true)
      }
    }
  }

  /** Models placed by raw angle were tuned for the X-mirror conversion; the sim rig needs a half turn otherwise. */
  private fun rawYaw(name: String, v: Float) = if (!mirrorX && name == "sim-rig") v + 180f else v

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

  /** X swaps between the two room orientations (see mirrorX). */
  private fun toggleMirror() {
    mirrorX = !mirrorX
    getPreferences(MODE_PRIVATE).edit().putBoolean("mirrorX", mirrorX).apply()
    buildWorld()
  }

  private fun buildLights() {
    val down = Vector3(0f, -1f, 0f)
    val wr = 1f; val wg = 0.78f; val wb = 0.52f
    // car: theatre spots from the truss line + two raking spots (paint highlights, floor sheen)
    for (x in listOf(10.3f, 12f, 13.7f)) lamp(x, 7.5f, 9.5f, 1f, 0.93f, 0.82f, 14f, 12f, down, outer = 26f, inner = 14f)
    lamp(12f, 6.5f, 14.5f, 1f, 0.92f, 0.8f, 6f, 12f, Vector3(0f, -0.9f, -0.9f), outer = 30f, inner = 18f)
    lamp(12f, 6.5f, 4.8f, 1f, 0.92f, 0.8f, 4f, 12f, Vector3(0f, -0.9f, 0.8f), outer = 30f, inner = 18f)
    // lounge soffit downlights
    for (z in listOf(6.5f, 9.5f, 12.5f)) for (x in listOf(2f, 5f)) {
      lamp(x, 3.95f, z, wr, wg, wb, 5f, 6f, down, outer = 50f, inner = 30f)
      ceilingHalo(x, 4.0f, z)
    }
    lamp(1.2f, 1.9f, 9.5f, 0.55f, 0.65f, 1f, 1.6f, 5f)                   // TV spill (cool)
    lamp(4.25f, 1.55f, 11.65f, 1f, 0.75f, 0.45f, 2.2f, 4f)              // floor lamp
    // under-mezzanine downlights (bar stools, trophies)
    for (x in listOf(4.5f, 10.5f, 13.5f)) for (z in listOf(1.6f, 3.8f)) lamp(x, 3.75f, z, wr, wg, wb, 4f, 5f, down, outer = 48f, inner = 28f)
    for (x in listOf(1.5f, 4.5f, 7.5f, 10.5f, 13.5f, 16.5f, 21f)) for (z in listOf(1.6f, 3.8f)) ceilingHalo(x, mz - 0.4f, z, 0.26f)
    for (z in listOf(6.5f, 9f)) ceilingHalo(21f, mz - 0.4f, z, 0.26f)
    for (z in listOf(12.5f, 15.5f)) for (x in listOf(20.8f, 22.8f)) ceilingHalo(x, 4.0f, z, 0.3f)
    for (x in listOf(5.4f, 6.9f)) lamp(x, 1.9f, 0.5f, 1f, 0.85f, 0.65f, 2.2f, 2.2f)   // inside each cabinet
    // helmet wall + suit case + sim rig
    for (z in listOf(7.0f, 9.2f)) lamp(21.6f, 3.6f, z, 1f, 0.88f, 0.7f, 7f, 6f, Vector3(2.4f, -1.2f, 0f), outer = 42f, inner = 26f)
    lamp(22.4f, 2.6f, 5.7f, 1f, 0.9f, 0.75f, 2.5f, 3f, Vector3(1f, -1.2f, 0f), outer = 35f, inner = 20f)
    lamp(22.4f, 1.4f, 12.3f, 0.5f, 0.65f, 1f, 2.5f, 4f)
    for (z in listOf(12.5f, 15.5f)) lamp(21.8f, 3.95f, z, wr, wg, wb, 4f, 6f, down, outer = 50f, inner = 30f)
    // red LED rim light near the strips, so props pick up the colour
    lamp(0.4f, 0.3f, 13f, 1f, 0.12f, 0.06f, 1.2f, 3f)
    lamp(23.6f, 0.3f, 14f, 1f, 0.12f, 0.06f, 1.2f, 3f)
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
    val full = android.widget.FrameLayout(ctx).apply { setBackgroundColor(Color.BLACK); visibility = View.GONE }
    var fullView: View? = null
    var fullCallback: WebChromeClient.CustomViewCallback? = null
    val exitFull = Button(ctx).apply {
      text = "✕ Exit fullscreen"; textSize = 18f; isAllCaps = false; alpha = 0.55f
      setOnClickListener { fullCallback?.onCustomViewHidden() ?: web?.evaluateJavascript("document.exitFullscreen&&document.exitFullscreen()", null) }
    }
    val bar = LinearLayout(ctx).apply {
      orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL
      setBackgroundColor(Color.rgb(20, 20, 22)); setPadding(12, 8, 12, 8)
    }
    val web = WebView(ctx).also { this.web = it }
    web.setOnTouchListener { _, _ -> typeIntoUrl = false; false }
    val url = EditText(ctx).also { urlBox = it }.apply {
      showSoftInputOnFocus = false
      setOnFocusChangeListener { _, f -> if (f) typeIntoUrl = true }
      setOnClickListener { typeIntoUrl = true }
      setSingleLine(); textSize = 22f; setTextColor(Color.WHITE); setHintTextColor(Color.GRAY)
      hint = "Address"; imeOptions = EditorInfo.IME_ACTION_GO
      setOnEditorActionListener { v, action, ev ->
        if (action == EditorInfo.IME_ACTION_GO || ev?.keyCode == KeyEvent.KEYCODE_ENTER) { web.loadUrl(fix(v.text.toString())); true } else false
      }
    }
    fun btn(label: String, onClick: () -> Unit) = Button(ctx).apply {
      text = label; textSize = 20f; isAllCaps = false; setOnClickListener { onClick() }
    }
    bar.addView(btn("◀") { if (web.canGoBack()) web.goBack() })
    bar.addView(btn("⟳") { web.reload() })
    bar.addView(btn("Kayo") { web.loadUrl(KAYO) })
    bar.addView(btn("Sign in") { web.loadUrl("https://kayosports.com.au/login") })
    bar.addView(btn("YouTube") { web.loadUrl("https://m.youtube.com/") })
    bar.addView(btn("Size") { tvSizePending = true })
    bar.addView(url, LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f))
    bar.addView(btn("Go") { web.loadUrl(fix(url.text.toString())) })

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
        if (fullView != null) { callback.onCustomViewHidden(); return }
        fullView = view; fullCallback = callback
        full.addView(view, 0, android.widget.FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        full.visibility = View.VISIBLE; root.visibility = View.GONE
      }
      override fun onHideCustomView() {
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

  // ---------------------------------------------------------------- in-VR keyboard

  private var shift = false
  private val letterKeys = mutableListOf<Button>()

  private fun buildKeyboard(ctx: Context): View {
    val root = LinearLayout(ctx).apply {
      orientation = LinearLayout.VERTICAL; setBackgroundColor(Color.rgb(18, 18, 20)); setPadding(8, 8, 8, 8)
    }
    val rows = listOf(
        "! # $ % & * ( ) + = ? / : ; '",
        "1 2 3 4 5 6 7 8 9 0",
        "q w e r t y u i o p",
        "a s d f g h j k l @",
        "SHIFT z x c v b n m . BACK",
        "TAB , _ - SPACE .com.au .com ENTER",
    )
    for (row in rows) {
      val line = LinearLayout(ctx).apply { orientation = LinearLayout.HORIZONTAL }
      for (k in row.split(" ")) {
        val weight = when (k) { "SPACE" -> 4f; "SHIFT", "BACK", "ENTER", "TAB", ".com.au" -> 1.6f; else -> 1f }
        val label = when (k) { "SHIFT" -> "⇧"; "BACK" -> "⌫"; "ENTER" -> "⏎ Enter"; "TAB" -> "Next"; "SPACE" -> "space"; else -> k }
        val b = Button(ctx).apply {
          text = label; textSize = 22f; isAllCaps = false; setPadding(0, 0, 0, 0)
          setOnClickListener { press(k) }
        }
        if (k.length == 1 && k[0].isLetter()) letterKeys.add(b)
        line.addView(b, LinearLayout.LayoutParams(0, MATCH_PARENT, weight).apply { setMargins(3, 3, 3, 3) })
      }
      root.addView(line, LinearLayout.LayoutParams(MATCH_PARENT, 0, 1f))
    }
    return root
  }

  private fun press(k: String) {
    when (k) {
      "SHIFT" -> { shift = !shift; for (b in letterKeys) b.text = if (shift) b.text.toString().uppercase() else b.text.toString().lowercase() }
      "BACK" -> backspace()
      "ENTER" -> enter()
      "TAB" -> js("(function(){var f=[...document.querySelectorAll('input,select,textarea,button')].filter(e=>!e.disabled&&e.offsetParent);var i=f.indexOf(document.activeElement);if(f[i+1])f[i+1].focus();})()")
      "SPACE" -> type(" ")
      else -> { type(if (shift && k.length == 1) k.uppercase() else k); if (shift) press("SHIFT") }
    }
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
    if (typeIntoUrl && u != null) { web?.loadUrl(fix(u.text.toString())); typeIntoUrl = false; return }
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
    val LIGHT_LEVELS = floatArrayOf(0.5f, 1f, 1.8f, 3f)   // A button cycles these
    const val KAYO = "https://kayosports.com.au/"
  }
}
