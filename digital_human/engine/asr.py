import base64
import datetime
import hmac
import hashlib
import json
import urllib.parse
import websocket
import threading

class XFASR:
    def __init__(self, app_id, api_key, api_secret):
        self.app_id = app_id
        self.api_key = api_key
        self.api_secret = api_secret
        self.host = 'iat-api.xfyun.cn'
        self.path = '/v2/iat'
        self.accent_map = {
            'yue': 'cantonese',
            'sichuan': 'lmz-sichuan',
            'dongbei': 'lmz-dongbei',
            'henan': 'lmz-henan',
            'hunan': 'lmz-hunan',
            'mandarin': 'mandarin'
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
    
    def recognize(self, audio_data, dialect='mandarin', callback=None):
        url = self.build_auth_url()
        final_result = ""
        
        def on_message(ws, message):
            nonlocal final_result
            try:
                data = json.loads(message)
                if data['code'] != 0:
                    ws.close()
                    if callback:
                        callback(None, data.get('message', 'ASR error'))
                    return
                if 'data' in data and 'result' in data['data']:
                    result = data['data']['result']
                    if 'ws' in result:
                        for w in result['ws']:
                            if 'cw' in w:
                                for c in w['cw']:
                                    final_result += c['w']
                if 'data' in data and data['data'].get('status') == 2:
                    ws.close()
                    if callback:
                        callback(final_result, None)
            except Exception as e:
                if callback:
                    callback(None, str(e))
        
        def on_error(ws, error):
            if callback:
                callback(None, str(error))
        
        def on_close(ws):
            pass
        
        def on_open(ws):
            accent = self.accent_map.get(dialect, 'mandarin')
            payload = {
                'common': {'app_id': self.app_id},
                'business': {
                    'language': 'zh_cn',
                    'domain': 'iat',
                    'accent': accent
                },
                'data': {
                    'status': 0,
                    'format': 'audio/L16;rate=16000',
                    'encoding': 'raw',
                    'audio': ''
                }
            }
            ws.send(json.dumps(payload))
            
            audio_base64 = base64.b64encode(audio_data).decode()
            payload_data = {
                'data': {
                    'status': 1,
                    'format': 'audio/L16;rate=16000',
                    'encoding': 'raw',
                    'audio': audio_base64
                }
            }
            ws.send(json.dumps(payload_data))
            
            payload_end = {
                'data': {
                    'status': 2,
                    'format': 'audio/L16;rate=16000',
                    'encoding': 'raw',
                    'audio': ''
                }
            }
            ws.send(json.dumps(payload_end))
        
        ws = websocket.WebSocketApp(url,
                                    on_open=on_open,
                                    on_message=on_message,
                                    on_error=on_error,
                                    on_close=on_close)
        
        ws.run_forever()
    
    def recognize_sync(self, audio_data, dialect='mandarin'):
        result = []
        error = [None]
        
        def callback(text, err):
            if text:
                result.append(text)
            else:
                error[0] = err
        
        self.recognize(audio_data, dialect, callback)
        
        if error[0]:
            raise Exception(error[0])
        
        return result[0] if result else None
