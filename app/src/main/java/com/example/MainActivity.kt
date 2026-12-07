package com.example

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.util.Base64
import android.view.ViewGroup
import android.webkit.ConsoleMessage
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color as ComposeColor
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.FileProvider
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.example.ui.theme.MyApplicationTheme
import java.io.ByteArrayInputStream
import java.io.File

class MainActivity : ComponentActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    enableEdgeToEdge()
    val controller = WindowCompat.getInsetsController(window, window.decorView)
    controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    controller.hide(WindowInsetsCompat.Type.systemBars())

    setContent {
      MyApplicationTheme {
        RailSurfHostScreen()
      }
    }
  }
}

private const val ASSET_HOST = "appassets.androidplatform.net"
private const val ENTRY_URL = "https://$ASSET_HOST/assets/game/index.html"

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun RailSurfHostScreen() {
  val context = LocalContext.current
  val layoutDirection = LocalLayoutDirection.current
  val insets = WindowInsets.safeDrawing.asPaddingValues()
  val topDp = insets.calculateTopPadding().value
  val bottomDp = insets.calculateBottomPadding().value
  val leftDp = insets.calculateLeftPadding(layoutDirection).value
  val rightDp = insets.calculateRightPadding(layoutDirection).value

  var webViewRef by remember { mutableStateOf<WebView?>(null) }
  var pendingZipBytes by remember { mutableStateOf<ByteArray?>(null) }

  val saveDocumentLauncher =
      rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/zip")) { uri: Uri? ->
        val bytes = pendingZipBytes
        pendingZipBytes = null
        if (uri != null && bytes != null) {
          try {
            context.contentResolver.openOutputStream(uri)?.use { out ->
              out.write(bytes)
              out.flush()
            }
            Toast.makeText(context, "APK Build Kit saved!", Toast.LENGTH_SHORT).show()
          } catch (e: Exception) {
            Toast.makeText(context, "Save failed: ${e.message}", Toast.LENGTH_SHORT).show()
          }
        }
      }

  BackHandler {
    webViewRef?.evaluateJavascript("window.gameHandleBack && window.gameHandleBack();", null)
  }

  DisposableEffect(Unit) {
    onDispose {
      webViewRef?.apply {
        stopLoading()
        destroy()
      }
    }
  }

  Box(
      modifier = Modifier
          .fillMaxSize()
          .background(ComposeColor(0xFF0B1016))
  ) {
    AndroidView(
        modifier = Modifier.fillMaxSize(),
        factory = { ctx ->
          WebView(ctx).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(Color.parseColor("#0B1016"))
            overScrollMode = WebView.OVER_SCROLL_NEVER
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false

            settings.apply {
              javaScriptEnabled = true
              domStorageEnabled = true
              mediaPlaybackRequiresUserGesture = false
              allowFileAccess = false
              allowContentAccess = false
              useWideViewPort = true
              loadWithOverviewMode = true
              setSupportZoom(false)
              builtInZoomControls = false
              displayZoomControls = false
              cacheMode = WebSettings.LOAD_DEFAULT
            }

            addJavascriptInterface(
                AndroidBridge(
                    context = ctx,
                    onExportZip = { bytes, filename ->
                      pendingZipBytes = bytes
                      try {
                        saveDocumentLauncher.launch(filename)
                      } catch (_: Exception) {
                        shareZipViaFileProvider(ctx, bytes, filename)
                      }
                    }
                ),
                "AndroidBridge"
            )

            webChromeClient = object : WebChromeClient() {
              override fun onConsoleMessage(consoleMessage: ConsoleMessage?): Boolean {
                return super.onConsoleMessage(consoleMessage)
              }
            }

            webViewClient = object : WebViewClient() {
              override fun shouldInterceptRequest(
                  view: WebView?,
                  request: WebResourceRequest?
              ): WebResourceResponse? {
                val url = request?.url ?: return null
                if (url.host == ASSET_HOST) {
                  val path = url.path?.removePrefix("/assets/") ?: return null
                  return serveAsset(ctx, path)
                }
                return super.shouldInterceptRequest(view, request)
              }

              override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                val js = """
                  if (window.setSafeInsets) {
                    window.setSafeInsets($topDp, $rightDp, $bottomDp, $leftDp);
                  }
                """.trimIndent()
                view?.evaluateJavascript(js, null)
              }
            }

            loadUrl(ENTRY_URL)
            webViewRef = this
          }
        },
        update = { view ->
          val js = """
            if (window.setSafeInsets) {
              window.setSafeInsets($topDp, $rightDp, $bottomDp, $leftDp);
            }
          """.trimIndent()
          view.evaluateJavascript(js, null)
        }
    )
  }
}

private fun serveAsset(context: Context, assetPath: String): WebResourceResponse {
  return try {
    val cleanPath = assetPath.trimStart('/')
    val stream = context.assets.open(cleanPath)
    val mimeType = when {
      cleanPath.endsWith(".html", ignoreCase = true) -> "text/html"
      cleanPath.endsWith(".js", ignoreCase = true) -> "application/javascript"
      cleanPath.endsWith(".css", ignoreCase = true) -> "text/css"
      cleanPath.endsWith(".json", ignoreCase = true) -> "application/json"
      cleanPath.endsWith(".svg", ignoreCase = true) -> "image/svg+xml"
      else -> "application/octet-stream"
    }
    WebResourceResponse(mimeType, "UTF-8", stream)
  } catch (_: Exception) {
    WebResourceResponse(
        "text/plain",
        "UTF-8",
        404,
        "Not Found",
        emptyMap(),
        ByteArrayInputStream(ByteArray(0))
    )
  }
}

private fun shareZipViaFileProvider(context: Context, bytes: ByteArray, filename: String) {
  try {
    val exportDir = File(context.cacheDir, "exports").apply { mkdirs() }
    val outFile = File(exportDir, filename)
    outFile.writeBytes(bytes)
    val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", outFile)
    val shareIntent = Intent(Intent.ACTION_SEND).apply {
      type = "application/zip"
      putExtra(Intent.EXTRA_STREAM, uri)
      addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }
    context.startActivity(Intent.createChooser(shareIntent, "Save or Share APK Build Kit"))
  } catch (e: Exception) {
    Toast.makeText(context, "Export failed: ${e.message}", Toast.LENGTH_SHORT).show()
  }
}

class AndroidBridge(
    private val context: Context,
    private val onExportZip: (ByteArray, String) -> Unit
) {
  @JavascriptInterface
  fun exportZip(base64Data: String, filename: String) {
    try {
      val cleanBase64 = base64Data.substringAfter(",")
      val bytes = Base64.decode(cleanBase64, Base64.DEFAULT)
      val safeName = filename.ifBlank { "RailSurf3D-APK-Build-Kit.zip" }
      (context as? ComponentActivity)?.runOnUiThread {
        onExportZip(bytes, safeName)
      }
    } catch (e: Exception) {
      (context as? ComponentActivity)?.runOnUiThread {
        Toast.makeText(context, "Export error: ${e.message}", Toast.LENGTH_SHORT).show()
      }
    }
  }

  @JavascriptInterface
  fun vibrate(durationMs: Long) {
    try {
      val clamped = durationMs.coerceIn(5L, 120L)
      val vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        val manager = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
        manager?.defaultVibrator
      } else {
        @Suppress("DEPRECATION")
        context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
      }
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        vibrator?.vibrate(VibrationEffect.createOneShot(clamped, VibrationEffect.DEFAULT_AMPLITUDE))
      } else {
        @Suppress("DEPRECATION")
        vibrator?.vibrate(clamped)
      }
    } catch (_: Exception) {
      // Ignore if vibrator unavailable
    }
  }
}
