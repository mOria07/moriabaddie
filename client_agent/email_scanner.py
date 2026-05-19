import os
import time
import imaplib
import email
import re
import requests
from dotenv import load_dotenv
from utils.alert_sender import send_alert, log_threat
from utils.ai_analyzer import analyze_email_with_ai

load_dotenv()

EMAIL_ADDRESS = os.getenv("EMAIL_ADDRESS")
EMAIL_PASSWORD = os.getenv("EMAIL_PASSWORD")
VT_API_KEY = os.getenv("VIRUSTOTAL_API_KEY")

def check_virustotal(url):
    if not VT_API_KEY:
        return False
    import base64
    url_id = base64.urlsafe_b64encode(url.encode()).decode().strip("=")
    api_url = f"https://www.virustotal.com/api/v3/urls/{url_id}"
    
    try:
        headers = {"x-apikey": VT_API_KEY}
        response = requests.get(api_url, headers=headers, timeout=5)
        if response.status_code == 200:
            stats = response.json().get('data', {}).get('attributes', {}).get('last_analysis_stats', {})
            return stats.get('malicious', 0) > 0
    except Exception:
        pass
    return False

def scan_emails():
    try:
        mail = imaplib.IMAP4_SSL("imap.gmail.com")
        mail.login(EMAIL_ADDRESS, EMAIL_PASSWORD)
        mail.select("inbox")

        _, messages = mail.search(None, 'UNSEEN')
        for num in messages[0].split():
            _, msg_data = mail.fetch(num, '(RFC822)')
            msg = email.message_from_bytes(msg_data[0][1])
            
            subject = str(msg.get("Subject"))
            sender = str(msg.get("From"))
            
            body = ""
            if msg.is_multipart():
                for part in msg.walk():
                    if part.get_content_type() == "text/plain":
                        body += str(part.get_payload(decode=True))
            else:
                body = str(msg.get_payload(decode=True))

            # URL Scanning (VirusTotal)
            links = re.findall(r'(https?://[^\s]+)', body)
            malicious_link_found = any(check_virustotal(link) for link in links)
            
            # AI Context Scanning (Gemini)
            ai_result = analyze_email_with_ai(subject, body)
            is_phish = ai_result.get("is_phishing", False)
            ai_reason = ai_result.get("reason", "No reason provided")
            
            if malicious_link_found or is_phish:
                if malicious_link_found:
                    details = "Malicious link detected by VirusTotal."
                else:
                    details = f"AI detected phishing ({ai_result.get('confidence')}% confidence): {ai_reason}"
                
                log_threat(f"Suspicious Email from {sender}: {details}")
                send_alert("email_threat", "high", details)
                
                try:
                    mail.copy(num, 'Quarantine')
                    mail.store(num, '+FLAGS', '\\Deleted')
                    mail.expunge()
                    log_threat(f"Moved email from {sender} to Quarantine.")
                except Exception as e:
                    log_threat(f"Could not move email to Quarantine: {e}")

        mail.close()
        mail.logout()
    except Exception as e:
        print(f"Email Scanner Error: {e}")

def run_email_scanner():
    print("Starting AI-Powered Email Scanner...")
    while True:
        scan_emails()
        time.sleep(60)

if __name__ == "__main__":
    run_email_scanner()