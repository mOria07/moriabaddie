import os
from dotenv import load_dotenv
from huggingface_hub import InferenceClient

load_dotenv()

# Hugging Face API initialization
# Get your free API key from: https://huggingface.co/settings/tokens
client = InferenceClient(token=os.environ.get("HUGGINGFACE_API_KEY"))

# Model to use - Zephyr is fast and good for instruction-following
MODEL_ID = "HuggingFaceH4/zephyr-7b-beta"

# Headers for the frontend to display if the LLM fails and it falls back to local data
GENERIC_GEMINI_SNAPSHOT_HEADER = "Snapshot Mode (LLM Unreachable)\n\n"
RATE_LIMIT_SNAPSHOT_HEADER = "Snapshot Mode (Rate Limited)\n\n"

def is_quota_or_rate_limit(exc: BaseException) -> bool:
    """Helper to detect rate limit errors so the router can failover cleanly."""
    msg = str(exc).lower()
    return "429" in msg or "rate" in msg or "quota" in msg or "limit" in msg or "too many" in msg

def stream_sentinel_reply(context_data: dict, user_message: str):
    """
    Streams a response from Hugging Face Inference API.
    Yields text chunks as they are generated.
    """
    system_prompt = """You are Sentinel AI, the cybersecurity assistant for Defendra.
Use the following live system context to answer the user's query.
Keep your answers concise, technical, and directly actionable.
If you don't have enough information in the context, say so clearly."""

    context_str = str(context_data) if context_data else "No system data available."
    
    messages = [
        {
            "role": "system",
            "content": f"{system_prompt}\n\nSYSTEM CONTEXT (Live Firestore Snapshot):\n{context_str}"
        },
        {
            "role": "user", 
            "content": user_message
        }
    ]
    
    # Stream the response from Hugging Face
    stream = client.chat.completions.create(
        model=MODEL_ID,
        messages=messages,
        max_tokens=1024,
        temperature=0.2,
        stream=True
    )
    
    for chunk in stream:
        if chunk.choices and chunk.choices[0].delta.content:
            yield chunk.choices[0].delta.content
