#!/usr/bin/env bash
# Generate the redesign's images, videos and 3D motion with the Higgsfield CLI.
#
#   tools/assets.sh cost            # price every asset first, generates nothing
#   tools/assets.sh all             # generate everything into media-raw/
#   tools/assets.sh hero-bg story-support   # just these
#   tools/assets.sh list            # names and where each one goes
#   tools/assets.sh prompts         # every prompt, to paste into a free tool (Google AI Studio for Nano Banana)
#   tools/assets.sh free            # free and local via mflux: Z-Image Turbo by default, FLUX.1 schnell optional (see below)
#
# Needs: `higgsfield` logged in with credits (`higgsfield auth login`), python3.
# Output: media-raw/<name>.<ext> (git-ignored). Tell Claude when they are saved; it compresses
# them (AVIF/WebP, H.264 + WebM, posters), wires them in under src/assets/media/ and keeps
# every one optional: the site must read in full without them.
#
# Art direction for every prompt (keep it if you edit one): real objects, studio light,
# ink-black #0A0A0B or paper #F2EDE4, exactly one signal-orange #FF4F1A element, no text or
# letters in the image, no glow, no robots, brains, holograms, neon or gradients.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=media-raw; mkdir -p "$OUT"
LOGO=brand/logo-echo-warm-reversed-square.png   # the logo, used as a reference for the 3D render
STYLE="Studio product photograph, real materials, hard raking key light, deep soft shadows, shallow depth of field, ink-black #0A0A0B background, exactly one signal-orange #FF4F1A element, everything else warm off-white #F2EDE4 and greys. No text, no letters, no logos, no glow, no neon, no gradients, no people."

# name | model | flags | prompt | where it goes
ASSETS=(
"hero-bg|nano_banana_pro|--aspect_ratio 21:9|Macro view of a stack of thin sheets of warm off-white paper fanned slightly apart like echoes of one sheet; one sheet near the back is signal orange and is sliding out of line with the others. Composition: the stack sits in the right third, the left two thirds is calm empty black for a headline. $STYLE|Hero background behind the headline (desktop), cropped on phones"
"problem|flux_3_image|--aspect_ratio 16:9|Extreme close-up of two vintage typewriter type bars striking the same small paper index card a moment apart; the second strike lands in signal-orange ink on top of the first, partly erasing it. Frozen motion, crisp. $STYLE|Section 'The bug nobody logs', beside the scroll scene"
"guard|nano_banana_pro|--aspect_ratio 4:3|A heavy steel rubber-stamp handle frozen one millimetre above a clean paper index card, held back by a thin signal-orange bar across its path; the card underneath is untouched. $STYLE|Section 'A check on every write' (protect mode)"
"story-support|nano_banana_pro|--aspect_ratio 4:5|Two rubber-stamp impressions overlapping on one paper support ticket, the top impression signal orange and slightly crooked, covering the first. Overhead flat lay. $STYLE|Story 01: support agents"
"story-coding|flux_3_image|--aspect_ratio 4:5|A paper task card pinned to a cork board: a neat graphite tick mark, struck through by a single signal-orange line drawn later. Overhead, macro. $STYLE|Story 02: coding agents"
"story-research|flux_3_image|--aspect_ratio 4:5|Open notebook page, one handwritten line crossed out in graphite with a correction above it, and a signal-orange sticky tab placed on the old crossed-out line by mistake. Abstract scribbles only, no readable words. $STYLE|Story 03: research agents"
"bg-next|nano_banana_pro|--aspect_ratio 21:9|Six thin brass-capped glass pneumatic tubes curving in from the edges and all ending in one shared shallow paper tray; a single signal-orange index card lies in the tray. Low-key, dark, a background plate for text: most of the frame is calm near-black shadow, the subject sits on the right third, nothing busy behind the left half. $STYLE|Section 'Next: smart reads' background (team working set)"
"bg-numbers|flux_3_image|--aspect_ratio 21:9|A long wall pegboard of hundreds of small blank paper tags on brass pegs, receding into darkness; most tags have fallen into a soft pile on the floor, a few are signal orange and still hanging. Low-key, dark, a background plate for text: most of the frame is calm near-black shadow, the subject sits on the right third, nothing busy behind the left half. $STYLE|Section 'Our demo, counted' background"
"bg-waitlist|nano_banana_pro|--aspect_ratio 21:9|One drawer of an old wooden library card catalog pulled half open, rows of blank cream index cards, one card raised with a signal-orange tab. Low-key, dark, a background plate for text: most of the frame is calm near-black shadow, the subject sits on the right third, nothing busy behind the left half. $STYLE|Waitlist section background"
"paper-tile|flux_3_image|--aspect_ratio 1:1|Seamless tileable texture: technical graph paper, fine ink grid on warm off-white #F2EDE4 paper, subtle paper fibre, perfectly even lighting, no shadows, no orange. Flat scan.|Light-theme background tile"
"mark-3d|nano_banana_pro|--aspect_ratio 1:1 --image $LOGO|Render this exact logo shape as a physical object: three identical extruded ribbons of matte warm off-white ceramic stacked with a small vertical offset like echoes, the back one in signal-orange ceramic. Three-quarter view from above, on ink black. $STYLE|Poster for the 3D mark and the no-WebGL fallback"
"mark-orbit|veo3_1|--aspect_ratio 16:9 --duration 8|Slow 8-second orbit around three stacked ceramic ribbons shaped like an S, warm off-white, one signal-orange ribbon at the back slides forward out of the stack and settles back into line. Studio, ink-black background, hard raking light, seamless loop: last frame matches the first. No text.|Hero loop video (muted, autoplay, paused when motion is reduced)"
"overwrite|flux_3_video|--aspect_ratio 16:9 --duration 5|Macro: two thin metal styluses take turns writing a single line on one strip of paper tape moving left to right; the second stylus traces over the first stroke in signal orange, covering it. Ink-black background, studio light, no text, seamless loop.|Problem section loop (optional, behind the scroll scene)"
"refuse|veo3_1|--aspect_ratio 16:9 --duration 6|Macro: a rubber stamp descends toward a clean paper card, a thin signal-orange bar slides across and stops it a millimetre above the paper, the stamp lifts away, the card stays clean. Studio, ink-black background, no text.|Protect-mode loop (optional)"
)

field() { echo "$1" | cut -d'|' -f"$2"; }

run() {
  local mode=$1 row=$2 name model flags prompt
  name=$(field "$row" 1); model=$(field "$row" 2); flags=$(field "$row" 3); prompt=$(field "$row" 4)
  if [ "$mode" = cost ]; then
    printf '%-15s %-16s ' "$name" "$model"; higgsfield generate cost "$model" --prompt "$prompt" $flags 2>&1 | tail -1; return
  fi
  echo "→ $name ($model)"
  local res url ext
  res=$(higgsfield generate create "$model" --prompt "$prompt" $flags --wait --json)
  url=$(printf '%s' "$res" | python3 -c 'import sys,re; m=re.findall(r"https://[^\"\s]+\.(?:png|jpe?g|webp|mp4|webm|mov|glb)", sys.stdin.read()); print(m[0] if m else "")')
  if [ -z "$url" ]; then echo "  no file URL in the result; raw result saved to $OUT/$name.json"; printf '%s' "$res" > "$OUT/$name.json"; FAILED=$((FAILED+1)); return; fi
  ext=${url##*.}; curl -fsSL "$url" -o "$OUT/$name.$ext"; printf '%s' "$res" > "$OUT/$name.json"
  echo "  saved $OUT/$name.$ext"
}

# Free, local, on Apple Silicon via mflux. Both models are Apache-2.0 (commercial use OK).
#   one-time: uv tool install --python 3.12 mflux     (the first run downloads the model weights)
#   tools/assets.sh free             every image asset (videos are skipped: render those with Claude)
#   tools/assets.sh free hero-bg     just one; FREE_SEED=7 for another take, FREE_STEPS to change steps
# FREE_MODEL=zimage (default): Z-Image Turbo (Tongyi-MAI), no account needed.
# FREE_MODEL=flux: FLUX.1 schnell. Hugging Face gates it: make a free account, accept the licence at
#   https://huggingface.co/black-forest-labs/FLUX.1-schnell, then run `hf auth login` once.
size() { case "$1" in *21:9*) echo "1680 720";; *16:9*) echo "1344 768";; *4:3*) echo "1152 864";; *4:5*) echo "896 1120";; *) echo "1024 1024";; esac; }
free() {
  local row=$1 name model flags prompt w h ref=()
  name=$(field "$row" 1); model=$(field "$row" 2); flags=$(field "$row" 3); prompt=$(field "$row" 4)
  case "$model" in veo*|*video*) echo "skip $name (video: ask Claude to render it from the site's 3D mark)"; return;; esac
  read -r w h < <(size "$flags")
  [[ "$flags" == *--image* ]] && ref=(--image-path "$LOGO" --image-strength 0.35)
  echo "→ $name (${FREE_MODEL:-zimage}, ${w}x${h})"
  local gen=(mflux-generate-z-image-turbo -q 4 --low-ram --vae-tiling --steps "${FREE_STEPS:-9}")  # low-RAM: fits a 16 GB Mac with other apps open; [ "${FREE_MODEL:-zimage}" = flux ] && gen=(mflux-generate --model schnell -q 4 --steps "${FREE_STEPS:-4}")
  "${gen[@]}" --seed "${FREE_SEED:-42}" --width "$w" --height "$h" ${ref[@]+"${ref[@]}"} --prompt "$prompt" --output "$OUT/$name.png" || FAILED=$((FAILED+1))
}

FAILED=0
cmd=${1:-list}; shift || true
case "$cmd" in
  list) for r in "${ASSETS[@]}"; do printf '%-15s %-16s %s\n' "$(field "$r" 1)" "$(field "$r" 2)" "$(field "$r" 5)"; done ;;
  prompts) for r in "${ASSETS[@]}"; do printf '\n## %s  (%s, %s)\n%s\n' "$(field "$r" 1)" "$(field "$r" 3)" "$(field "$r" 5)" "$(field "$r" 4)"; done ;;
  free) command -v mflux-generate-z-image-turbo >/dev/null || { echo "install first: uv tool install --python 3.12 mflux"; exit 1; }
        if [ $# -eq 0 ]; then for r in "${ASSETS[@]}"; do free "$r"; done
        else for want in "$@"; do hit=; for r in "${ASSETS[@]}"; do [ "$(field "$r" 1)" = "$want" ] && { free "$r"; hit=1; }; done; [ -n "$hit" ] || { echo "unknown asset: $want (see: tools/assets.sh list)"; FAILED=$((FAILED+1)); }; done; fi ;;
  cost) for r in "${ASSETS[@]}"; do run cost "$r"; done ;;
  all)  for r in "${ASSETS[@]}"; do run make "$r"; done ;;
  *)    for want in "$cmd" "$@"; do hit=; for r in "${ASSETS[@]}"; do [ "$(field "$r" 1)" = "$want" ] && { run make "$r"; hit=1; }; done; [ -n "$hit" ] || { echo "unknown asset: $want (see: tools/assets.sh list)"; FAILED=$((FAILED+1)); }; done ;;
esac
[ "$FAILED" -eq 0 ] || { echo "$FAILED asset(s) failed"; exit 1; }
