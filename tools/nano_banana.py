#!/usr/bin/env python3
"""Generate images with Google's Nano Banana models via the Gemini API.

Usage:
  python3 tools/nano_banana.py "a cosy tent on a mountain at dusk"
  python3 tools/nano_banana.py "paint this map as gouache" --ref map.png --aspect 16:9 --size 2K
  python3 tools/nano_banana.py "..." --ref a.png --ref b.jpg --name poster --model gemini-nano-banana-3

Images are saved as PNG files in ./outputs (or --out).

Authentication: in this cloud environment the network proxy adds the API key to
requests to generativelanguage.googleapis.com, so no key is needed here. Elsewhere,
set GEMINI_API_KEY in your shell for the command; it is sent as x-goog-api-key.
"""
import argparse, base64, io, json, mimetypes, os, re, sys, time, urllib.error, urllib.request

API = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
ASPECTS = {"1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9", "21:9"}
SIZES = {"1K", "2K", "4K"}


def load_ref(path):
    mime = mimetypes.guess_type(path)[0] or "image/png"
    if not mime.startswith("image/"):
        sys.exit(f"Not an image: {path}")
    with open(path, "rb") as f:
        return {"inline_data": {"mime_type": mime, "data": base64.b64encode(f.read()).decode()}}


def slug(text, n=40):
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return s[:n].rstrip("-") or "image"


def save_png(data, path):
    """Save image bytes as PNG, converting if the model returned another format."""
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        with open(path, "wb") as f:
            f.write(data)
        return
    try:
        from PIL import Image
    except ImportError:
        alt = os.path.splitext(path)[0] + ".jpg"
        with open(alt, "wb") as f:
            f.write(data)
        print(f"  (Pillow not installed, so saved the original format instead: {alt})")
        return
    Image.open(io.BytesIO(data)).save(path, "PNG")


def main():
    ap = argparse.ArgumentParser(description="Generate images with Nano Banana (Gemini API generateContent).")
    ap.add_argument("prompt", help="What to make")
    ap.add_argument("--ref", action="append", default=[], help="Reference image (repeatable)")
    ap.add_argument("--aspect", help="Aspect ratio, e.g. 16:9, 1:1, 9:16")
    ap.add_argument("--size", help="Image size: 1K, 2K or 4K")
    ap.add_argument("--model", default="gemini-nano-banana-3")
    ap.add_argument("--out", default="outputs", help="Folder to save into (default: outputs)")
    ap.add_argument("--name", help="File name prefix (default: from the prompt)")
    a = ap.parse_args()

    if a.aspect and a.aspect not in ASPECTS:
        print(f"Warning: {a.aspect} isn't a standard aspect ratio ({', '.join(sorted(ASPECTS))}); sending it anyway.")
    size = a.size.upper() if a.size else None
    if size and size not in SIZES:
        sys.exit(f"--size must be one of {', '.join(sorted(SIZES))}")

    parts = [{"text": a.prompt}] + [load_ref(p) for p in a.ref]
    image_config = {k: v for k, v in {"aspectRatio": a.aspect, "imageSize": size}.items() if v}
    body = {
        "contents": [{"role": "user", "parts": parts}],
        "generationConfig": {"responseModalities": ["TEXT", "IMAGE"], **({"imageConfig": image_config} if image_config else {})},
    }
    headers = {"Content-Type": "application/json"}
    if os.environ.get("GEMINI_API_KEY"):
        headers["x-goog-api-key"] = os.environ["GEMINI_API_KEY"]

    req = urllib.request.Request(API.format(model=a.model), data=json.dumps(body).encode(), headers=headers, method="POST")
    t0 = time.time()
    try:
        with urllib.request.urlopen(req, timeout=300) as r:
            resp = json.load(r)
    except urllib.error.HTTPError as e:
        try:
            err = json.load(e).get("error", {})
        except Exception:
            err = {}
        msg = err.get("message", e.reason)
        print(f"Gemini API error {e.code}: {msg}", file=sys.stderr)
        if e.code in (401, 403) and "OAuth" in msg:
            print("Hint: the key is being sent as 'Authorization: Bearer'. generateContent needs it in the "
                  "'x-goog-api-key' header: set that header on the network secret for this host.", file=sys.stderr)
        sys.exit(1)

    os.makedirs(a.out, exist_ok=True)
    prefix = a.name or slug(a.prompt)
    stamp = time.strftime("%Y%m%d-%H%M%S")
    saved = 0
    for cand in resp.get("candidates", []):
        for part in cand.get("content", {}).get("parts", []):
            blob = part.get("inlineData") or part.get("inline_data")
            if blob and blob.get("data"):
                saved += 1
                path = os.path.join(a.out, f"{prefix}-{stamp}-{saved}.png")
                save_png(base64.b64decode(blob["data"]), path)
                print(f"Saved {path}")
            elif part.get("text") and not part.get("thought"):
                print("Model says:", part["text"].strip())
        if cand.get("finishReason") not in (None, "STOP"):
            print("Finish reason:", cand.get("finishReason"))
    if not saved:
        fb = resp.get("promptFeedback")
        print("No image was returned." + (f" Prompt feedback: {fb}" if fb else ""), file=sys.stderr)
        sys.exit(1)
    print(f"Done in {time.time() - t0:.0f}s ({a.model}{', ' + a.aspect if a.aspect else ''}{', ' + size if size else ''}).")


if __name__ == "__main__":
    main()
