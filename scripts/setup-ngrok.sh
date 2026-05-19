#!/bin/bash

# Setup ngrok for GitHub webhook development

echo "🚀 Setting up ngrok for GitHub webhooks..."

# Check if ngrok is installed
if ! command -v ngrok &> /dev/null
then
    echo "❌ ngrok is not installed. Please install it first:"
    echo ""
    echo "  macOS:    brew install ngrok/ngrok/ngrok"
    echo "  Linux:    snap install ngrok"
    echo "  Windows:  choco install ngrok"
    echo ""
    echo "Or download from: https://ngrok.com/download"
    exit 1
fi

# Check if user is authenticated
if ! ngrok config check &> /dev/null
then
    echo "⚠️  ngrok is not authenticated. Please run:"
    echo "  ngrok config add-authtoken YOUR_AUTH_TOKEN"
    echo ""
    echo "Get your auth token from: https://dashboard.ngrok.com/get-started/your-authtoken"
    exit 1
fi

# Start ngrok on port 3000
echo "📡 Starting ngrok tunnel on port 3000..."
echo ""
echo "After ngrok starts:"
echo "1. Copy the HTTPS URL (e.g., https://abc123.ngrok.io)"
echo "2. Go to your GitHub App settings: https://github.com/settings/apps/YOUR_APP_NAME"
echo "3. Update the Webhook URL to: https://YOUR_NGROK_URL.ngrok.io/api/github/webhook"
echo "4. Save the changes"
echo ""
echo "Press Ctrl+C to stop ngrok when done."
echo ""

ngrok http 3000