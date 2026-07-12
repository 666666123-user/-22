import base64
import datetime
import hmac
import hashlib
import json
import urllib.parse
import websocket
import threading

class XFTTS:
    def __init__(self, app_id, api_key, api_secret):
        self.app_id = app_id
        self.api_key = api_key
        self.api_secret = api_secret
        self.host = 'tts-api.xfyun.cn'
        self.path = '/v2/tts'
        self.voice_map = {
            'yue': 'xiaomei',
            'sichuan': 'xiaorong',
            'dongbei': 'xiaoqian',
            'henan': 'xiaokun',
            'hunan': 'xiaomei',
            'mandarin': 'xiaoyan'
        }
    
    def build_auth_url(self):
        date = datetime.datetime.now(datetime.timezone.utc).strftime('%a, %d %b %Y %H:%M:%S GMT')
        signature_origin = f"host: {self.host}\ndate: {date}\nGET {self.path} HTTP/1.1"
        signature_sha = hmac.new(self.api_secret.encode('utf-8'), signature_origin.encode('utf-8'), digestmod=hashlib.sha256).digest()
        signature = base64.b64encode(signature_sha).decode(encoding='utf-8')
        authorization_origin = f'api_key="{self.api_key}", algorithm="hmac-sha256", headers="host date request-line", signature="{signature}"'
        authorization = base64.b64encode(authorization_origin.encode('utf-8')).decode(encoding='utf-8')
        url = f"wss://{self.host}{self.path}?host={self.host}&date={urllib.parse.quote(date)}&authorization={urllib.parse.quote(authorization)}"
        return url
    
    def synthesize(self, text, dialect='mandarin', callback=None):
        url = self.build_auth_url()
        audio_chunks = []
        
        def on_message(ws, message):
            try:
                data = json.loads(message)
                if data['code'] != 0:
                    ws.close()
                    if callback:
                        callback(None, data.get('message', 'TTS error'))
                    return
                if 'data' in data and 'audio' in data['data']:
                    audio_chunks.append(data['data']['audio'])
                if 'data' in data and data['data'].get('status') == 2:
                    ws.close()
                    full_audio = ''.join(audio_chunks)
                    audio_bytes = base64.b64decode(full_audio)
                    if callback:
                        callback(audio_bytes, None)
            except Exception as e:
                if callback:
                    callback(None, str(e))
        
        def on_error(ws, error):
            if callback:
                callback(None, str(error))
        
        def on_close(ws):
            pass
        
        def on_open(ws):
            voice_name = self.voice_map.get(dialect, 'xiaoyan')
            payload = {
                'common': {'app_id': self.app_id},
                'business': {
                    'aue': 'lame',
                    'vcn': voice_name,
                    'speed': 50,
                    'volume': 50,
                    'pitch': 50,
                    'tte': 'UTF8'
                },
                'data': {
                    'status': 2,
                    'text': base64.b64encode(text.encode('utf-8')).decode()
                }
            }
            ws.send(json.dumps(payload))
        
        ws = websocket.WebSocketApp(url,
                                    on_open=on_open,
                                    on_message=on_message,
                                    on_error=on_error,
                                    on_close=on_close)
        
        ws.run_forever()
    
    def synthesize_sync(self, text, dialect='mandarin'):
        result = []
        error = [None]
        
        def callback(audio_bytes, err):
            if audio_bytes:
                result.append(audio_bytes)
            else:
                error[0] = err
        
        self.synthesize(text, dialect, callback)
        
        if error[0]:
            raise Exception(error[0])
        
        return result[0] if result else None
