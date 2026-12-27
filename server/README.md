# Chronos cloud extraction

Optional server-side Groq proxy for the Chronos Android app; not deployed by the APK build.
The primary model is Qwen3.8 27B, with GPT-OSS 20B as an API-error fallback. No LLM weights are installed on the phone.

Deploy the Python handler as an AWS Lambda with its dependencies from requirements.txt, using handler.lambda_handler, a timeout of at least 25 seconds, and GROQ_API_KEY as a server-only environment variable (prefer AWS Secrets Manager for production). Put it behind API Gateway POST /extract with appropriate authentication, throttling and quotas before making it public. The current mobile client does not yet implement account authentication; do not expose an unprotected endpoint to arbitrary users.

Set repository variable CHRONOS_API_URL to the HTTPS endpoint to configure subsequent APK builds. It is public configuration, not a secret. Never put the Groq API key in EXPO_PUBLIC variables or the mobile app. In a build with no endpoint, only the existing limited offline text parser/category helper is used; manual entry remains usable. A cloud-configured build sends only the entered text/transcript, selected date and category labels; it does not upload audio or store entries remotely. Groq provider data handling is governed by the provider's terms.

Complex dates/cross-midnight natural-language ranges require clarification in this version. The manual time wheels support cross-midnight splitting into existing past dates.
