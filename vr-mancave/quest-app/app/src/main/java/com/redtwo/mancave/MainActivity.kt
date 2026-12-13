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
import com.meta.spatial.toolkit.SupportsLocomotion
import com.meta.spatial.toolkit.Transform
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
      listOf(VRFeature(this, LocomotionControls.LeftAndRight))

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
    scene.setLightingEnvironment(
        ambientColor = Vector3(0.30f, 0.26f, 0.23f),
        sunColor = Vector3(0.55f, 0.45f, 0.35f),
        sunDirection = Vector3(-0.3f, -1f, 0.25f),
        environmentIntensity = 0.35f,
    )
    buildRoom()
    // TV on the front wall, lounge in front of it.
    Entity.create(listOf(Panel(R.id.tv_panel), Transform(Pose(Vector3(-6f, 2.25f, d / 2 - 0.2f)))))
    // Keyboard floats in front of the sofa, at lap/desk height.
    Entity.create(listOf(Panel(R.id.keyboard_panel), Transform(Pose(Vector3(-6f, 0.95f, 4.25f)))))
    // Start on the sofa, facing the TV.
    scene.setViewOrigin(-6f, 0f, 3.4f)
  }

  // ---------------------------------------------------------------- room blockout

  private fun box(x0: Float, y0: Float, z0: Float, x1: Float, y1: Float, z1: Float, m: Material, walkable: Boolean = false) {
    val parts = mutableListOf(
        Mesh(Uri.parse("mesh://box")),
        Box(Vector3(x0, y0, z0), Vector3(x1, y1, z1)),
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
    val hw = w / 2
    val hd = d / 2
    val concrete = mat(0.16f, 0.16f, 0.17f, rough = 0.2f, metal = 0.1f)
    val timber = mat(0.48f, 0.29f, 0.16f, rough = 0.7f)
    val panel = mat(0.08f, 0.08f, 0.09f)
    val steel = mat(0.05f, 0.05f, 0.055f, rough = 0.5f, metal = 0.6f)
    val red = glow(1f, 0.16f, 0.1f)
    val warm = glow(1f, 0.85f, 0.62f)
    val glass = glow(0.12f, 0.17f, 0.27f)

    // shell
    box(-hw, -0.1f, -hd, hw, 0f, hd, concrete, walkable = true)        // floor (teleport target)
    box(-hw, h, -hd, hw, h + 0.1f, hd, steel)                            // roof
    box(-hw - 0.2f, 0f, -hd, -hw, h, hd, timber)                         // left wall
    box(hw, 0f, -hd, hw + 0.2f, h, hd, timber)                           // right wall
    box(-hw, 0f, -hd - 0.2f, hw, h, -hd, panel)                          // back wall
    box(-hw, 0f, hd, hw, h, hd + 0.2f, panel)                            // front wall (TV wall)
    // high windows on the left wall
    for (i in 0 until 5) { val z = -7f + i * 3.5f; box(-hw + 0.01f, 5.3f, z - 1.4f, -hw + 0.05f, 8.3f, z + 1.4f, glass) }
    // trusses + columns
    for (z in listOf(-6f, 0f, 6f)) {
      box(-hw, h - 0.75f, z - 0.12f, hw, h - 0.5f, z + 0.12f, steel)
      for (x in listOf(-4f, 6f)) box(x - 0.15f, 0f, z - 0.15f, x + 0.15f, h, z + 0.15f, steel)
    }
    // mezzanine across the back and right, with red LED under the edge
    box(-hw, mz - 0.35f, -hd, hw, mz, -hd + 5f, steel)
    box(hw - 5f, mz - 0.35f, -hd, hw, mz, hd - 4f, steel)
    box(-hw, mz - 0.4f, -hd + 4.98f, hw - 5f, mz - 0.36f, -hd + 5.02f, red)
    box(hw - 5.02f, mz - 0.4f, -hd + 5f, hw - 4.98f, mz - 0.36f, hd - 4f, red)
    box(-hw, mz, -hd + 4.98f, hw - 5f, mz + 1.1f, -hd + 5.0f, glass)     // balustrade
    // staircase up to the mezzanine
    for (i in 0 until 14) { val z = -hd + 9.2f - 0.3f * i; box(0.9f, 0.3f * i + 0.22f, z - 0.15f, 2.1f, 0.3f * i + 0.3f, z + 0.15f, steel) }
    // floor-edge red LED
    box(-hw, 0f, hd - 0.06f, hw, 0.04f, hd, red)
    box(-hw, 0f, -hd + 5f, -hw + 0.06f, 0.04f, hd, red)
    box(hw - 0.06f, 0f, -hd, hw, 0.04f, hd, red)

    // lounge
    box(-9.5f, 0f, hd - 0.1f, -2.5f, 4.2f, hd, panel)                    // dark feature panel behind TV
    box(-8f, 0f, hd - 0.6f, -4f, 0.5f, hd - 0.1f, panel)                 // media cabinet
    box(-9f, 0f, 5.6f, -3f, 0.01f, 8f, mat(0.1f, 0.1f, 0.1f))           // rug
    box(-7f, 0f, 6.2f, -5f, 0.4f, 7.2f, timber)                          // coffee table
    val leather = mat(0.54f, 0.31f, 0.15f, rough = 0.55f)
    box(-7.6f, 0f, 3.9f, -4.4f, 0.45f, 4.9f, leather)                    // sofa seat
    box(-7.6f, 0.45f, 3.6f, -4.4f, 0.95f, 3.9f, leather)                 // sofa back
    box(-3.8f, 0f, 5.2f, -2.8f, 0.45f, 6.2f, leather)                    // armchair
    box(-11.95f, 1.8f, 4.3f, -11.9f, 2.8f, 5.7f, mat(0.13f, 0.13f, 0.14f, metal = 0.4f)) // wheel plaque

    // centrepiece car on lit plinth (placeholder volumes)
    box(-1.8f, 0f, -1.4f, 3.8f, 0.25f, 1.4f, panel)
    box(-1.85f, 0f, -1.45f, 3.85f, 0.03f, 1.45f, warm)
    box(-1.4f, 0.25f, -0.95f, 3.4f, 0.95f, 0.95f, mat(0.07f, 0.07f, 0.07f, rough = 0.3f, metal = 0.5f))
    box(-0.4f, 0.95f, -0.85f, 2.2f, 1.5f, 0.85f, mat(0.05f, 0.05f, 0.06f, rough = 0.2f))
    box(1.8f, 0.6f, -0.96f, 3.0f, 0.75f, 0.96f, glow(0.78f, 0.13f, 0.1f))  // livery stripe

    // helmet wall (right wall, under mezzanine) + sim rig
    for (r in 0 until 5) for (c in 0 until 5) {
      val z = -2f + c * 0.66f + (r % 2) * 0.33f
      val y = 1f + r * 0.6f
      box(hw - 0.08f, y - 0.26f, z - 0.26f, hw, y + 0.26f, z + 0.26f, warm)
    }
    box(hw - 3.8f, 0f, 2.3f, hw - 2.2f, 0.2f, 4.7f, panel)
    box(hw - 3.85f, 0f, 2.25f, hw - 2.15f, 0.03f, 4.75f, warm)
    box(hw - 3.5f, 0.2f, 3.2f, hw - 2.9f, 1.2f, 3.8f, steel)
    box(hw - 2.0f, 0.9f, 2.4f, hw - 1.95f, 1.6f, 4.6f, glow(0.2f, 0.27f, 0.33f))

    // trophy cabinets (back wall, ground floor)
    for (x in listOf(-7f, -5f)) {
      box(x - 0.6f, 0f, -hd + 0.2f, x + 0.6f, 2.2f, -hd + 0.8f, glass)
      box(x - 0.55f, 2.08f, -hd + 0.25f, x + 0.55f, 2.1f, -hd + 0.75f, warm)
    }

    // warm downlight "pools" (cheap stand-in until baked lighting)
    for ((x, z) in listOf(-6f to 6f, 1f to 0f, 8f to 3f, -3f to -5f, 5f to -5f))
      box(x - 0.08f, mz - 0.37f, z - 0.08f, x + 0.08f, mz - 0.36f, z + 0.08f, warm)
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
    const val TV_W = 3.2f
    const val TV_H = 1.9f
    const val KAYO = "https://kayosports.com.au/"
  }
}
