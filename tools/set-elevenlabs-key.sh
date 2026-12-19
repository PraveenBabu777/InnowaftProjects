#!/bin/zsh
# Saves the ElevenLabs API key into .env.local without showing it on screen.
# The key is typed (pasted) into this terminal only: it is never printed or logged.
cd "${0:A:h}/.." || exit 1
print -n "Paste your ElevenLabs API key, then press Enter (it stays hidden): "
read -rs key
print
key="${key//[[:space:]]/}"
if [[ -z "$key" ]]; then
  print "Nothing pasted - nothing saved. Run it again to retry."
  exit 1
fi
# ElevenLabs keys look like sk_ followed by letters/numbers; anything else was the wrong clipboard
if [[ "$key" != sk_[A-Za-z0-9]* || ${#key} -gt 120 ]]; then
  print "That doesn't look like an ElevenLabs API key (they start with sk_). Nothing saved."
  print "In ElevenLabs click Copy next to the new key, then run this again: zsh tools/set-elevenlabs-key.sh"
  exit 1
fi
if grep -q '^ELEVENLABS_API_KEY=' .env.local 2>/dev/null; then
  tmp="$(mktemp)"
  awk -v k="$key" '/^ELEVENLABS_API_KEY=/{print "ELEVENLABS_API_KEY=" k; next} {print}' .env.local > "$tmp" && mv "$tmp" .env.local
else
  print "ELEVENLABS_API_KEY=$key" >> .env.local
fi
chmod 600 .env.local
unset key
print "Saved. You can close this tab and tell Claude 'done'."
