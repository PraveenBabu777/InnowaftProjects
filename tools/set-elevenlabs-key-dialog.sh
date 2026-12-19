#!/bin/zsh
# Asks for the ElevenLabs API key in a standard macOS dialog (hidden field) and saves it into
# .env.local. The key is never printed: this script only reports "saved" or what went wrong.
cd "${0:A:h}/.." || exit 1
key="$(osascript -e 'text returned of (display dialog "Paste your new ElevenLabs API key (starts with sk_), then click Save." default answer "" with hidden answer with title "Innowaft guided tour" buttons {"Cancel", "Save"} default button "Save" giving up after 280)' 2>/dev/null)"
key="${key//[[:space:]]/}"
if [[ -z "$key" ]]; then print "cancelled or empty: nothing saved"; exit 1; fi
if [[ "$key" != sk_[A-Za-z0-9]* || ${#key} -gt 120 ]]; then print "not an ElevenLabs key (must start with sk_): nothing saved"; exit 1; fi
tmp="$(mktemp)"
awk -v k="$key" '/^ELEVENLABS_API_KEY=/{print "ELEVENLABS_API_KEY=" k; next} {print}' .env.local > "$tmp" && mv "$tmp" .env.local
chmod 600 .env.local
unset key
print "saved"
