#!/bin/bash
# Setup script for Android Studio path with Capacitor

export CAPACITOR_ANDROID_STUDIO_PATH="/Applications/Android Studio.app/Contents/MacOS/studio"

echo "Android Studio path set to: $CAPACITOR_ANDROID_STUDIO_PATH"

# Add to .zshrc if it doesn't already exist
if ! grep -q "CAPACITOR_ANDROID_STUDIO_PATH" ~/.zshrc 2>/dev/null; then
    echo "" >> ~/.zshrc
    echo "# Capacitor Android Studio Path" >> ~/.zshrc
    echo 'export CAPACITOR_ANDROID_STUDIO_PATH="/Applications/Android Studio.app/Contents/MacOS/studio"' >> ~/.zshrc
    echo "Added to ~/.zshrc"
else
    echo "Already exists in ~/.zshrc"
fi

