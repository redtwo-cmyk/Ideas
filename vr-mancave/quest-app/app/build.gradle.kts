plugins { id("com.android.application"); id("org.jetbrains.kotlin.android") }
android {
  namespace = "com.redtwo.mancave"
  compileSdk = 34
  defaultConfig { applicationId = "com.redtwo.mancave"; minSdk = 29; targetSdk = 32; versionCode = 15; versionName = "0.15-finished-room" }
  buildTypes { getByName("debug") { isMinifyEnabled = false } }
  compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
  kotlinOptions { jvmTarget = "17" }
  packaging { jniLibs { useLegacyPackaging = true } }
}
dependencies {
  val spatial = "0.15.0"
  implementation("com.meta.spatial:meta-spatial-sdk:$spatial")
  implementation("com.meta.spatial:meta-spatial-sdk-toolkit:$spatial")
  implementation("com.meta.spatial:meta-spatial-sdk-vr:$spatial")
  implementation("androidx.webkit:webkit:1.12.1")
}
