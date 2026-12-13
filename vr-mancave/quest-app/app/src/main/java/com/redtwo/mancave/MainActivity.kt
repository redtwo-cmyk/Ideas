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
    // Evening mood: low ambient, the room is lit by its own fixtures (Light entities + glow pools, see buildLights).
    scene.setLightingEnvironment(
        ambientColor = Vector3(0.12f, 0.105f, 0.095f),
        sunColor = Vector3(0.16f, 0.13f, 0.11f),
        sunDirection = Vector3(-0.3f, -1f, 0.25f),
        environmentIntensity = 0.22f,
    )
    lightLevel = getPreferences(MODE_PRIVATE).getInt("lightLevel", 1).coerceIn(0, LIGHT_LEVELS.size - 1)
    // Which yaw turns a panel's front (it faces -Z by default) to face east (+X)? Work it out from the
    // SDK's own maths so we don't depend on the handedness convention.
    val probe = Quaternion(0f, 90f, 0f) * Vector3(0f, 0f, -1f)
    eastYaw = if (probe.x > 0f) 90f else -90f
    buildRoom()
    buildLights()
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
  }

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

  // ---------------------------------------------------------------- room blockout
  // Plan coordinates (PLAN.md): x 0..24 west->east, z 0..18 north->south, metres.
  // Scene: +X east, +Z north, centred. So scene x = plan x - 12, scene z = 9 - plan z.
  private fun p(x: Float, y: Float, z: Float) = Vector3(x - w / 2, y, d / 2 - z)

  /** Axis-aligned box between two plan corners. */
  private fun pb(x0: Float, y0: Float, z0: Float, x1: Float, y1: Float, z1: Float, m: Material, walkable: Boolean = false) {
    val a = p(x0, y0, z0); val b = p(x1, y1, z1)
    val parts = mutableListOf(
        Mesh(Uri.parse("mesh://box")),
        Box(Vector3(minOf(a.x, b.x), minOf(a.y, b.y), minOf(a.z, b.z)), Vector3(maxOf(a.x, b.x), maxOf(a.y, b.y), maxOf(a.z, b.z))),
        m,
        Transform(Pose(Vector3(0f, 0f, 0f))),
    )
    if (walkable) parts.add(SupportsLocomotion())
    Entity.create(parts)
  }

  private fun mat(r: Float, g: Float, b: Float, rough: Float = 0.8f, metal: Float = 0f) =
      Material(baseColor = Color4(r, g, b, 1f), roughnessInternal = rough, metallicInternal = metal)

  private fun glow(r: Float, g: Float, b: Float) = Material(baseColor = Color4(r, g, b, 1f), unlit = true)

  private fun buildRoom() {
    val concrete = mat(0.16f, 0.16f, 0.17f, rough = 0.2f, metal = 0.1f)
    val timber = mat(0.48f, 0.29f, 0.16f, rough = 0.7f)
    val panel = mat(0.08f, 0.08f, 0.09f)
    val steel = mat(0.05f, 0.05f, 0.055f, rough = 0.5f, metal = 0.6f)
    val red = glow(1f, 0.16f, 0.1f)
    val warm = glow(1f, 0.85f, 0.62f)
    val sky = glow(0.16f, 0.22f, 0.36f)
    val glass = glow(0.10f, 0.12f, 0.14f)
    val leather = mat(0.54f, 0.31f, 0.15f, rough = 0.55f)

    // ---- shell: floor, roof, walls
    // Floor and walls are tiled: the SDK lights each object with its 4 strongest/nearest lights only,
    // so one big floor box would only ever see 4 lamps.
    for (tx in 0 until 12) for (tz in 0 until 9)
      pb(tx * 2f, -0.1f, tz * 2f, tx * 2f + 2f, 0f, tz * 2f + 2f, concrete, walkable = true)
    pb(0f, h, 0f, 24f, h + 0.1f, 18f, steel)
    for (i in 0 until 6) {
      pb(-0.2f, 0f, i * 3f, 0f, h, i * 3f + 3f, timber)          // west
      pb(24f, 0f, i * 3f, 24.2f, h, i * 3f + 3f, timber)         // east
    }
    for (i in 0 until 8) {
      pb(i * 3f, 0f, -0.2f, i * 3f + 3f, h, 0f, panel)          // north
      pb(i * 3f, 0f, 18f, i * 3f + 3f, h, 18.2f, panel)         // south
    }
    // high steel-framed windows, west wall above 5 m
    for (i in 0 until 5) {
      val z0 = 0.6f + i * 3.4f
      pb(0.01f, 5.2f, z0, 0.04f, 8.4f, z0 + 3f, sky)
      pb(0.04f, 6.75f, z0, 0.1f, 6.85f, z0 + 3f, steel)         // transom
      pb(0.04f, 5.2f, z0 + 1.45f, 0.1f, 8.4f, z0 + 1.55f, steel) // mullion
    }
    // roof trusses (span west-east) and columns
    for (z in listOf(3f, 9f, 15f)) {
      pb(0f, 8.25f, z - 0.12f, 24f, 8.45f, z + 0.12f, steel)   // bottom chord
      pb(0f, 8.85f, z - 0.12f, 24f, 9f, z + 0.12f, steel)      // top chord
      for (x in 0..24 step 2) pb(x - 0.05f, 8.45f, z - 0.05f, x + 0.05f, 8.85f, z + 0.05f, steel)
    }
    for ((cx, cz) in listOf(8f to 5f, 16f to 5f, 19f to 5f, 19f to 11f)) pb(cx - 0.15f, 0f, cz - 0.15f, cx + 0.15f, h, cz + 0.15f, steel)

    // ---- mezzanine: north band + east band, slab top at 4.2 m, slatted timber underside, glass balustrade, red LED under the edge
    pb(0f, mz - 0.35f, 0f, 24f, mz, 5f, steel)
    pb(19f, mz - 0.35f, 5f, 24f, mz, 11f, steel)
    pb(0f, mz - 0.4f, 0f, 24f, mz - 0.35f, 5f, timber)
    pb(19f, mz - 0.4f, 5f, 24f, mz - 0.35f, 11f, timber)
    pb(0f, mz, 4.96f, 19f, mz + 1.1f, 5f, glass); pb(0f, mz + 1.08f, 4.94f, 19f, mz + 1.14f, 5.02f, steel)
    pb(18.96f, mz, 5f, 19f, mz + 1.1f, 11f, glass); pb(18.94f, mz + 1.08f, 5f, 19.02f, mz + 1.14f, 11f, steel)
    pb(19f, mz, 10.96f, 24f, mz + 1.1f, 11f, glass)
    pb(0f, mz - 0.44f, 4.97f, 19f, mz - 0.4f, 5f, red)
    pb(18.97f, mz - 0.44f, 5f, 19f, mz - 0.4f, 11f, red)
    pb(19f, mz - 0.44f, 10.97f, 24f, mz - 0.4f, 11f, red)
    // upstairs office backdrop: lit back wall, desks, chairs, framed prints
    pb(0.5f, mz, 0.02f, 23.5f, mz + 3f, 0.06f, mat(0.55f, 0.53f, 0.5f))
    for (x in listOf(3f, 8f, 15f, 20f)) { pb(x, mz, 1.2f, x + 1.8f, mz + 0.75f, 2f, timber); pb(x + 0.6f, mz, 2.2f, x + 1.2f, mz + 1.1f, 2.8f, panel) }
    for (x in listOf(2f, 6f, 12f, 17f)) pb(x, mz + 1.3f, 0.06f, x + 1.4f, mz + 2.3f, 0.1f, panel)
    for (x in listOf(1f, 5f, 9f, 13f, 17f, 21f)) pb(x, mz + 2.95f, 1f, x + 0.25f, mz + 2.97f, 1.25f, warm)

    // ---- stairs: x 9.5-13.7, z 5-6.2, rising to the west onto the mezzanine
    for (i in 0 until 14) {
      val x1 = 13.7f - 0.3f * i
      pb(x1 - 0.3f, 0.3f * (i + 1) - 0.06f, 5.05f, x1, 0.3f * (i + 1), 6.2f, steel)
    }
    pb(9.4f, 0f, 6.2f, 13.8f, 0.04f, 6.24f, steel)              // floor rail line (stringer stand-in)

    // ---- kitchenette / bar under the mezzanine
    pb(9f, 0f, 0.1f, 14.5f, 0.9f, 0.75f, panel)                 // back counter
    pb(9f, 0.9f, 0.1f, 14.5f, 0.94f, 0.75f, mat(0.6f, 0.6f, 0.62f, rough = 0.3f))
    pb(9f, 1.5f, 0.05f, 14.5f, 1.53f, 0.35f, warm)              // backlit shelf
    pb(9.5f, 0f, 1.8f, 14f, 1.05f, 2.4f, timber)                // island / bar

    // ---- lounge (west): TV wall, rug, sofa, armchair, coffee table, lamp
    pb(0f, 0f, 7f, 0.12f, 3.6f, 12f, panel)                     // dark feature panel
    pb(0f, 0f, 6.6f, 0.15f, 3.6f, 7f, timber); pb(0f, 0f, 12f, 0.15f, 3.6f, 12.4f, timber)
    pb(0.12f, 0f, 8.4f, 0.6f, 0.5f, 10.6f, panel)               // media cabinet
    pb(0.12f, 0.02f, 8.0f, 0.16f, 0.05f, 11f, red)              // LED under the wall panel
    pb(1.5f, 0f, 7f, 6.5f, 0.01f, 12f, mat(0.1f, 0.1f, 0.1f))   // rug
    // lounge soffit (timber, with downlights) under the west windows
    pb(0f, 4.0f, 5f, 7f, 4.4f, 14f, timber)
    for (z in listOf(6.5f, 9.5f, 12.5f)) for (x in listOf(2f, 5f)) pb(x - 0.08f, 3.98f, z - 0.08f, x + 0.08f, 4.0f, z + 0.08f, warm)
    // steering-wheel plaque (backlit carbon)
    pb(0f, 1.55f, 12.55f, 0.05f, 2.55f, 13.85f, warm)
    pb(0f, 1.6f, 12.6f, 0.08f, 2.5f, 13.8f, mat(0.12f, 0.12f, 0.13f, metal = 0.4f))

    // ---- north wall: posters, track maps, flags, trophy cabinets
    for (i in 0 until 4) { val x = 0.5f + i * 0.95f; pb(x, 1.3f, 0f, x + 0.75f, 2.35f, 0.04f, mat(0.7f, 0.62f, 0.5f)) }
    for (i in 0 until 4) { val x = 0.6f + i * 0.95f; pb(x, 2.55f, 0f, x + 0.55f, 3.1f, 0.03f, mat(0.85f, 0.85f, 0.83f)) }
    for (x in listOf(4.8f, 6.3f)) {
      pb(x, 0f, 0.2f, x + 1.2f, 0.15f, 0.8f, panel)
      pb(x, 0.15f, 0.2f, x + 1.2f, 2.2f, 0.8f, glass)
      for (y in listOf(0.7f, 1.2f, 1.7f)) pb(x + 0.05f, y, 0.25f, x + 1.15f, y + 0.02f, 0.75f, warm)
    }

    // ---- centrepiece: car on a lit plinth (x 9-15, z 8-11); car placeholder 4.9 m, nose to the west
    pb(9f, 0f, 8f, 15f, 0.25f, 11f, panel)
    pb(8.95f, 0f, 7.95f, 15.05f, 0.03f, 11.05f, warm)
    // Meshy car (multi-image to 3D, 60k tris). Model is 1.905 units long, nose towards -X, base at y = -0.285:
    // scale to 4.9 m and sit the tyres on the plinth top (0.25 m).
    prop("car", 12f, 9.5f, 0.25f, 1.495f, 0f)

    // ---- east: helmet wall (hex cells stand-in), race suit case, sim rig
    pb(23.7f, 0.8f, 6.1f, 24f, 3.6f, 9.9f, panel)
    for (r in 0 until 5) for (c in 0 until 5) {
      val z = 6.5f + c * 0.68f + (r % 2) * 0.34f
      val y = 1.15f + r * 0.55f
      pb(23.66f, y - 0.24f, z - 0.27f, 23.7f, y + 0.24f, z + 0.27f, warm)
      prop(HELMETS[(r * 5 + c) % HELMETS.size], 23.5f, z, y - 0.15f, 0.3f, face("west"))
    }
    pb(22.6f, 0f, 5.3f, 23.4f, 0.15f, 6.1f, panel)
    pb(22.6f, 0.15f, 5.3f, 23.4f, 2.2f, 6.1f, glass)
    prop("race-suit", 23f, 5.7f, 0.15f, 1.9f, face("west"))
    pb(20f, 0f, 11f, 23.5f, 0.2f, 13.6f, panel)
    pb(19.95f, 0f, 10.95f, 23.55f, 0.03f, 13.65f, warm)
    prop("sim-rig", 21.6f, 12.3f, 0.2f, 1.2f, 180f)            // modelled with the driver looking -X; turned to face the screens (east)
    pb(22.9f, 1.0f, 11.7f, 22.95f, 1.7f, 12.9f, glow(0.25f, 0.32f, 0.4f))  // triple screens
    pb(22.6f, 1.0f, 11.1f, 22.65f, 1.7f, 11.7f, glow(0.22f, 0.28f, 0.36f))
    pb(22.6f, 1.0f, 12.9f, 22.65f, 1.7f, 13.5f, glow(0.22f, 0.28f, 0.36f))

    // ---- red LED floor edges (west from the mezzanine edge, south, east from the mezzanine edge)
    pb(0f, 0f, 5f, 0.06f, 0.04f, 18f, red)
    pb(0f, 0f, 17.94f, 24f, 0.04f, 18f, red)
    pb(23.94f, 0f, 11f, 24f, 0.04f, 18f, red)
    // downlights under the mezzanine (warm pools until baked lighting)
    for (x in 1..23 step 3) pb(x - 0.08f, mz - 0.42f, 2.5f - 0.08f, x + 0.08f, mz - 0.4f, 2.5f + 0.08f, warm)
    for (z in listOf(6.5f, 9.5f)) pb(21.5f - 0.08f, mz - 0.42f, z - 0.08f, 21.5f + 0.08f, mz - 0.4f, z + 0.08f, warm)

    // ---- Meshy props (models in assets/models; sizes in metres, facing as in the plan)
    prop("sofa", 4.3f, 9.5f, 0f, 0.85f, face("west"))
    prop("armchair", 2.1f, 6.8f, 0f, 0.85f, face("south"))
    prop("coffee-table", 2.6f, 9.5f, 0f, 0.42f, face("east"))           // long side along the sofa
    prop("floor-lamp", 4.25f, 11.65f, 0f, 1.65f, face("west"))
    for (z in listOf(7.4f, 11.6f)) prop("speaker", 0.45f, z, 0f, 1.1f, face("east"))
    prop("steering-wheel", 0.13f, 13.2f, 2.05f - 0.135f, 0.27f, face("east"))   // on the backlit plaque
    for (x in listOf(10f, 11.2f, 12.4f, 13.6f)) prop("bar-stool", x, 2.8f, 0f, 0.95f, face("north"))
    for ((x, z) in listOf(0.6f to 14.6f, 8.6f to 6.9f, 18.4f to 12.3f)) prop("plant", x, z, 0f, 1.3f, face("south"))
    // trophies: two per level in each lit cabinet
    var t = 0
    for (cx in listOf(4.8f, 6.3f)) for (lvl in listOf(0.15f, 0.72f, 1.22f, 1.72f)) for (dx in listOf(0.3f, 0.9f)) {
      val kind = TROPHIES[t++ % TROPHIES.size]
      prop(kind.first, cx + dx, 0.5f, lvl, kind.second, face("south"))
    }
  }

  // ---------------------------------------------------------------- lighting
  private val lights = mutableListOf<Pair<Entity, Float>>()        // light entity, base intensity
  private val glows = mutableListOf<Pair<Entity, FloatArray>>()        // additive glow pool, base colour
  private var lightLevel = 1

  /** Real-time lamp at plan point (x, y, z). [dir] is a plan-space direction for spots (null = point light). */
  private fun lamp(x: Float, y: Float, z: Float, r: Float, g: Float, b: Float, intensity: Float, range: Float,
                   dir: Vector3? = null, outer: Float = 40f, inner: Float = 25f) {
    val k = LIGHT_LEVELS[lightLevel]
    val light = if (dir == null) Light(type = LightType.POINT, color = Vector3(r, g, b), intensity = intensity * k, range = range)
    else Light(type = LightType.SPOT, color = Vector3(r, g, b), intensity = intensity * k, range = range,
        direction = Vector3(dir.x, dir.y, -dir.z).normalize(), spotOuterAngle = outer, spotInnerAngle = inner)
    lights += Entity.create(listOf(light, Transform(Pose(p(x, y, z))))) to intensity
  }

  /** Fake light pool / halo: a thin additive box carrying a soft radial gradient, between two plan corners. */
  private fun pool(x0: Float, y0: Float, z0: Float, x1: Float, y1: Float, z1: Float, r: Float, g: Float, b: Float) {
    val a = p(x0, y0, z0); val c = p(x1, y1, z1); val k = minOf(LIGHT_LEVELS[lightLevel], 1.8f)
    val base = floatArrayOf(r, g, b)
    val m = Material(baseColor = Color4(r * k, g * k, b * k, 1f), unlit = true,
        alphaMode = AlphaMode.ADDITIVE.ordinal, baseTextureAndroidResourceId = R.drawable.glow_radial)
    glows += Entity.create(listOf(
        Mesh(Uri.parse("mesh://box")),
        Box(Vector3(minOf(a.x, c.x), minOf(a.y, c.y), minOf(a.z, c.z)), Vector3(maxOf(a.x, c.x), maxOf(a.y, c.y), maxOf(a.z, c.z))),
        m, Transform(Pose(Vector3(0f, 0f, 0f))),
    )) to base
  }
  private fun floorPool(x: Float, z: Float, rx: Float, rz: Float, r: Float, g: Float, b: Float, y: Float = 0.004f) =
      pool(x - rx, y, z - rz, x + rx, y + 0.002f, z + rz, r, g, b)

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
    // warm 2700K-ish, neutral 3500K-ish, LED red, screen blue
    val wr = 1f; val wg = 0.78f; val wb = 0.52f

    // ---- car: three tight theatre spots from the truss + a soft fill, and a warm pool round the plinth
    for (x in listOf(10.3f, 12f, 13.7f)) lamp(x, 8.2f, 9.5f, 1f, 0.92f, 0.8f, 14f, 12f, down, outer = 24f, inner = 12f)
    lamp(12f, 3.2f, 12.5f, 1f, 0.9f, 0.78f, 3f, 7f)
    floorPool(12f, 9.5f, 4.6f, 3.2f, 0.28f, 0.22f, 0.15f)
    floorPool(12f, 9.5f, 3.4f, 2.0f, 0.22f, 0.18f, 0.12f, y = 0.258f)        // hot spot on the plinth top

    // ---- lounge: six soffit downlights, TV wash, lamp, wheel plaque
    for (z in listOf(6.5f, 9.5f, 12.5f)) for (x in listOf(2f, 5f)) {
      lamp(x, 3.9f, z, wr, wg, wb, 6f, 7f, down, outer = 50f, inner = 30f)
      floorPool(x, z, 1.3f, 1.3f, 0.2f, 0.15f, 0.09f, y = 0.014f)
      pool(x - 0.35f, 3.955f, z - 0.35f, x + 0.35f, 3.97f, z + 0.35f, 0.9f, 0.7f, 0.45f)   // fixture halo
    }
    lamp(1.2f, 1.9f, 9.5f, 0.55f, 0.65f, 1f, 2.2f, 6f)                        // TV spill (cool)
    floorPool(1.4f, 9.5f, 1.4f, 2.2f, 0.05f, 0.07f, 0.12f, y = 0.014f)
    lamp(4.25f, 1.6f, 11.65f, 1f, 0.75f, 0.45f, 2.5f, 4f)                    // floor lamp
    floorPool(4.25f, 11.65f, 0.9f, 0.9f, 0.3f, 0.2f, 0.1f, y = 0.016f)
    lamp(0.5f, 2.05f, 13.2f, 1f, 0.8f, 0.55f, 1.6f, 3f)                      // wheel plaque backlight
    pool(0f, 1.2f, 12.2f, 0.06f, 2.9f, 14.2f, 0.45f, 0.33f, 0.2f)

    // ---- under the mezzanine: downlights over the bar and back wall, trophy cabinets, kitchen shelf
    for (x in 1..23 step 3) {
      lamp(x.toFloat(), 3.75f, 2.5f, wr, wg, wb, 5f, 6f, down, outer = 48f, inner = 28f)
      floorPool(x.toFloat(), 2.5f, 1.2f, 1.2f, 0.18f, 0.13f, 0.08f)
      pool(x - 0.3f, mz - 0.445f, 2.5f - 0.3f, x + 0.3f, mz - 0.43f, 2.5f + 0.3f, 0.9f, 0.7f, 0.45f)
    }
    for (z in listOf(6.5f, 9.5f)) {
      lamp(21.5f, 3.75f, z, wr, wg, wb, 5f, 6f, down, outer = 48f, inner = 28f)
      floorPool(21.5f, z, 1.2f, 1.2f, 0.18f, 0.13f, 0.08f)
    }
    for (x in listOf(5.4f, 6.9f)) lamp(x, 1.9f, 0.5f, 1f, 0.85f, 0.65f, 2.2f, 2.2f)   // inside each cabinet
    lamp(11.75f, 1.45f, 0.4f, 1f, 0.8f, 0.55f, 2f, 3.5f)                             // backlit shelf

    // ---- helmet wall + race-suit case: two wall-washers aimed from the ceiling line, plus the cell glow
    for (z in listOf(7.0f, 9.0f)) lamp(21.2f, 3.6f, z, 1f, 0.88f, 0.7f, 9f, 6f, Vector3(2.4f, -1.5f, 0f), outer = 42f, inner = 26f)
    pool(23.6f, 0.4f, 5.8f, 23.66f, 4.0f, 10.2f, 0.35f, 0.26f, 0.15f)
    lamp(22.4f, 2.6f, 5.7f, 1f, 0.9f, 0.75f, 2.5f, 3f, Vector3(1f, -1.2f, 0f), outer = 35f, inner = 20f)

    // ---- sim rig: cool screen light on the driver + a blue floor spill
    lamp(22.4f, 1.4f, 12.3f, 0.45f, 0.6f, 1f, 3f, 4f)
    floorPool(21.8f, 12.3f, 1.8f, 1.4f, 0.06f, 0.09f, 0.16f, y = 0.204f)

    // ---- red LED runs: floor washes + wall washes + a few red point lights so props pick up the red rim
    val (rr, rg, rb) = Triple(1f, 0.12f, 0.06f)
    pool(0f, 0.004f, 5f, 0.7f, 0.006f, 18f, 0.5f, 0.06f, 0.03f)                    // west floor wash
    pool(0f, 0.004f, 17.3f, 24f, 0.006f, 18f, 0.5f, 0.06f, 0.03f)                  // south
    pool(23.3f, 0.004f, 11f, 24f, 0.006f, 18f, 0.5f, 0.06f, 0.03f)                 // east
    pool(0.0f, -0.9f, 5f, 0.02f, 0.9f, 18f, 0.55f, 0.07f, 0.03f)                   // west wall glow up from the strip
    pool(0f, -0.9f, 17.98f, 24f, 0.9f, 18f, 0.55f, 0.07f, 0.03f)                   // south wall
    pool(23.98f, -0.9f, 11f, 24f, 0.9f, 18f, 0.55f, 0.07f, 0.03f)                  // east wall
    pool(0.12f, -0.4f, 7.6f, 0.17f, 0.5f, 11.4f, 0.6f, 0.08f, 0.04f)               // under the TV panel
    pool(0f, mz - 1.4f, 5.0f, 19f, mz - 0.43f, 5.02f, 0.4f, 0.05f, 0.02f)          // mezzanine edge, down-glow
    pool(19.0f, mz - 1.4f, 5f, 19.02f, mz - 0.43f, 11f, 0.4f, 0.05f, 0.02f)
    for (z in listOf(8f, 13f, 16.5f)) lamp(0.4f, 0.3f, z, rr, rg, rb, 1.6f, 3.5f)
    for (x in listOf(4f, 12f, 20f)) lamp(x, 0.3f, 17.6f, rr, rg, rb, 1.6f, 3.5f)
    lamp(23.6f, 0.3f, 15f, rr, rg, rb, 1.6f, 3.5f)
    for (x in listOf(4f, 11f, 17f)) lamp(x, 3.7f, 5.2f, rr, rg, rb, 1.4f, 3f)
    lamp(19.2f, 3.7f, 8f, rr, rg, rb, 1.4f, 3f)
    // plinth edge LED: warm floor ring
    pool(8.4f, 0.005f, 7.4f, 15.6f, 0.007f, 11.6f, 0.3f, 0.22f, 0.12f)

    // ---- upstairs office: warm spill over the balustrade
    for (x in listOf(4f, 12f, 20f)) lamp(x, 6.8f, 1.5f, 1f, 0.85f, 0.65f, 3f, 6f)
  }

  // Bounds (min y, max y) of each model as exported by Meshy (all are ~1.9 units on their longest side).
  private val modelY = mapOf(
      "car" to (-0.285f to 0.297f), "sofa" to (-0.368f to 0.367f), "armchair" to (-0.8f to 0.799f),
      "coffee-table" to (-0.309f to 0.304f), "floor-lamp" to (-0.951f to 0.951f), "speaker" to (-0.952f to 0.952f),
      "steering-wheel" to (-0.606f to 0.603f), "bar-stool" to (-0.951f to 0.952f), "plant" to (-0.95f to 0.951f),
      "race-suit" to (-0.952f to 0.952f), "sim-rig" to (-0.736f to 0.725f),
      "trophy-cup" to (-0.952f to 0.952f), "trophy-plate" to (-0.947f to 0.952f), "trophy-figure" to (-0.952f to 0.951f),
  )

  /**
   * Facing directions in the plan. On the headset a Meshy model's front (glTF +Z) lands on scene +Z, i.e. the
   * opposite of a panel's front (-Z), so models get an extra half turn compared with panels (v0.10 fix).
   */
  private fun face(dir: String) = 180f + when (dir) { "south" -> 0f; "north" -> 180f; "east" -> eastYaw; else -> -eastYaw }

  /** Place a model with its base at plan height [floorY], scaled to [height] metres, turned [yaw] degrees. */
  private fun prop(name: String, x: Float, z: Float, floorY: Float, height: Float, yaw: Float) {
    val (lo, hi) = modelY[name] ?: modelY.getValue("trophy-cup").let { if (name.startsWith("helmet")) (-0.812f to 0.809f) else it }
    val k = height / (hi - lo)
    Entity.create(listOf(
        Mesh(Uri.parse("apk:///models/$name.glb")),
        Scale(Vector3(k, k, k)),
        Transform(Pose(p(x, floorY - lo * k, z), Quaternion(0f, yaw + MODEL_YAW_FIX, 0f))),
    ))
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
    const val MODEL_YAW_FIX = 0f
    val LIGHT_LEVELS = floatArrayOf(0.5f, 1f, 1.8f, 3f)   // A button cycles these
    val HELMETS = listOf("helmet") + (1..8).map { "helmet-livery-$it" }
    val TROPHIES = listOf("trophy-cup" to 0.36f, "trophy-plate" to 0.28f, "trophy-figure" to 0.4f)
    const val KAYO = "https://kayosports.com.au/"
  }
}
