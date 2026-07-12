import os
from dotenv import load_dotenv

load_dotenv()

class Config:
    APP_ID = os.getenv('XF_APP_ID', '')
    API_KEY = os.getenv('XF_API_KEY', '')
    API_SECRET = os.getenv('XF_API_SECRET', '')
    
    DIALECTS = {
        'yue': '粤语',
        'sichuan': '四川话',
        'dongbei': '东北话',
        'henan': '河南话',
        'hunan': '湖南话',
        'mandarin': '普通话'
    }
    
    VOICE_MAP = {
        'yue': 'xiaomei',
        'sichuan': 'xiaorong',
        'dongbei': 'xiaoqian',
        'henan': 'xiaokun',
        'hunan': 'xiaomei',
        'mandarin': 'xiaoyan'
    }
    
    ACCENT_MAP = {
        'yue': 'cantonese',
        'sichuan': 'lmz-sichuan',
        'dongbei': 'lmz-dongbei',
        'henan': 'lmz-henan',
        'hunan': 'lmz-hunan',
        'mandarin': 'mandarin'
    }
    
    @classmethod
    def is_configured(cls):
        return cls.APP_ID and cls.API_KEY and cls.API_SECRET
