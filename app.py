from flask import Flask, render_template, jsonify, request, send_file, session, redirect, url_for
from flask_cors import CORS
import os
import base64
import hmac
import hashlib
import json
from datetime import datetime
from dotenv import load_dotenv
import sqlite3
from werkzeug.security import generate_password_hash, check_password_hash

load_dotenv()

app = Flask(__name__)
app.secret_key = os.getenv('SECRET_KEY', 'dev_secret_key_for_xunfei_connect')
CORS(app)

APP_ID = os.getenv('XF_APP_ID', '')
API_KEY = os.getenv('XF_API_KEY', '')
API_SECRET = os.getenv('XF_API_SECRET', '')

DB_PATH = 'corpus.db'

def init_db():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS corpus (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            dialect TEXT NOT NULL,
            tag TEXT,
            text TEXT NOT NULL,
            translation TEXT NOT NULL,
            votes INTEGER DEFAULT 0,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS tutor_chat (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            dialect TEXT NOT NULL,
            user_message TEXT NOT NULL,
            assistant_message TEXT NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL UNIQUE,
            password TEXT NOT NULL,
            email TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    conn.commit()
    conn.close()

init_db()

def build_auth_url(host, path):
    date = datetime.utcnow().strftime('%a, %d %b %Y %H:%M:%S GMT')
    req_line = f'GET {path} HTTP/1.1'
    sig_ori = f'host: {host}\ndate: {date}\n{req_line}'
    
    signature = base64.b64encode(hmac.new(
        API_SECRET.encode(),
        sig_ori.encode(),
        hashlib.sha256
    ).digest()).decode()
    
    auth_ori = f'api_key="{API_KEY}", algorithm="hmac-sha256", headers="host date request-line", signature="{signature}"'
    auth_b64 = base64.b64encode(auth_ori.encode()).decode()
    
    return f'wss://{host}{path}?host={host}&date={date}&authorization={auth_b64}'

@app.route('/')
def index():
    if 'user_id' not in session:
        return redirect('/login')
    return render_template('index.html', 
                           app_id=APP_ID,
                           api_key=API_KEY,
                           api_secret=API_SECRET)

@app.route('/digital-human')
def digital_human():
    if 'user_id' not in session:
        return redirect('/login')
    return render_template('digital_human.html',
                           app_id=APP_ID,
                           api_key=API_KEY,
                           api_secret=API_SECRET)

@app.route('/api/config', methods=['GET'])
def get_config():
    return jsonify({
        'appId': APP_ID,
        'apiKey': API_KEY,
        'apiSecret': API_SECRET
    })

@app.route('/api/tts/auth', methods=['GET'])
def tts_auth():
    try:
        url = build_auth_url('tts-api.xfyun.cn', '/v2/tts')
        return jsonify({'url': url})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/asr/auth', methods=['GET'])
def asr_auth():
    try:
        url = build_auth_url('iat-api.xfyun.cn', '/v2/iat')
        return jsonify({'url': url})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/corpus', methods=['GET'])
def get_corpus():
    dialect = request.args.get('dialect', 'all')
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    if dialect == 'all':
        cursor.execute('SELECT * FROM corpus ORDER BY created_at DESC')
    else:
        cursor.execute('SELECT * FROM corpus WHERE dialect = ? ORDER BY created_at DESC', (dialect,))
    
    results = cursor.fetchall()
    conn.close()
    
    corpus = []
    for row in results:
        corpus.append({
            'id': row[0],
            'dialect': row[1],
            'tag': row[2],
            'text': row[3],
            'translation': row[4],
            'votes': row[5],
            'created_at': row[6]
        })
    
    return jsonify(corpus)

@app.route('/api/corpus', methods=['POST'])
def add_corpus():
    data = request.get_json()
    dialect = data.get('dialect')
    tag = data.get('tag', '')
    text = data.get('text')
    translation = data.get('translation')
    
    if not dialect or not text or not translation:
        return jsonify({'error': '缺少必要字段'}), 400
    
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO corpus (dialect, tag, text, translation)
        VALUES (?, ?, ?, ?)
    ''', (dialect, tag, text, translation))
    conn.commit()
    conn.close()
    
    return jsonify({'success': True})

@app.route('/api/corpus/<int:corpus_id>/vote', methods=['POST'])
def vote_corpus(corpus_id):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute('UPDATE corpus SET votes = votes + 1 WHERE id = ?', (corpus_id,))
    conn.commit()
    
    cursor.execute('SELECT votes FROM corpus WHERE id = ?', (corpus_id,))
    result = cursor.fetchone()
    conn.close()
    
    if result:
        return jsonify({'success': True, 'votes': result[0]})
    return jsonify({'error': '语料不存在'}), 404

@app.route('/api/corpus/<int:corpus_id>', methods=['DELETE'])
def delete_corpus(corpus_id):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute('DELETE FROM corpus WHERE id = ?', (corpus_id,))
    conn.commit()
    conn.close()
    
    return jsonify({'success': True})

@app.route('/api/corpus/stats', methods=['GET'])
def get_corpus_stats():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    stats = {}
    
    cursor.execute('SELECT COUNT(*) FROM corpus')
    stats['total'] = cursor.fetchone()[0]
    
    dialects = ['yue', 'sichuan', 'dongbei', 'henan', 'hunan']
    for d in dialects:
        cursor.execute('SELECT COUNT(*) FROM corpus WHERE dialect = ?', (d,))
        stats[d] = cursor.fetchone()[0]
    
    conn.close()
    
    return jsonify(stats)

@app.route('/api/corpus/export', methods=['GET'])
def export_corpus():
    dialect = request.args.get('dialect', 'all')
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    if dialect == 'all':
        cursor.execute('SELECT * FROM corpus')
    else:
        cursor.execute('SELECT * FROM corpus WHERE dialect = ?', (dialect,))
    
    results = cursor.fetchall()
    conn.close()
    
    data = []
    for row in results:
        data.append({
            'id': row[0],
            'dialect': row[1],
            'tag': row[2],
            'text': row[3],
            'translation': row[4],
            'votes': row[5],
            'created_at': row[6]
        })
    
    import io
    output = io.StringIO()
    output.write(json.dumps(data, ensure_ascii=False, indent=2))
    output.seek(0)
    
    return send_file(
        io.BytesIO(output.getvalue().encode('utf-8')),
        mimetype='application/json',
        as_attachment=True,
        download_name=f'corpus_{dialect}.json'
    )

@app.route('/api/tutor', methods=['POST'])
def tutor_chat():
    data = request.get_json()
    dialect = data.get('dialect')
    message = data.get('message')
    
    if not dialect or not message:
        return jsonify({'error': '缺少必要字段'}), 400
    
    dialect_names = {
        'yue': '粤语',
        'sichuan': '四川话',
        'dongbei': '东北话',
        'henan': '河南话',
        'hunan': '湖南话'
    }
    
    yue_phrases = [
        ('早晨', '早上好', 'zǎo chén'),
        ('唔該', '谢谢/麻烦你', 'én gāi'),
        ('對唔住', '对不起', 'deoi3 m4 zyu6'),
        ('多謝', '谢谢', 'do1 ze6'),
        ('係', '是', 'hai6'),
        ('唔係', '不是', 'm4 hai6'),
        ('食飯', '吃饭', 'sik6 faan6'),
        ('飲茶', '喝茶', 'jam2 caa4'),
        ('返工', '上班', 'faan1 gung1'),
        ('返學', '上学', 'faan1 hok6'),
        ('幾多錢', '多少钱', 'gei1 do1 cin4'),
        ('唔該借過', '麻烦让一让', 'm4 goi1 ze3 gwo3'),
        ('靓女', '美女', 'leng3 neoi5'),
        ('靓仔', '帅哥', 'leng3 zai2'),
        ('得閒飲茶', '有空喝茶', 'dak1 haan4 jam2 caa4')
    ]
    
    sichuan_phrases = [
        ('巴适', '舒服、好', 'bā shì'),
        ('安逸', '舒服', 'ān yì'),
        ('恼火', '麻烦、困难', 'nǎo huǒ'),
        ('晓得', '知道', 'xiǎo de'),
        ('不晓得', '不知道', 'bù xiǎo de'),
        ('啥子', '什么', 'shá zi'),
        ('咋个', '怎么', 'zǎ gè'),
        ('要得', '好的、可以', 'yào dé'),
        ('要不得', '不行', 'yào bu dé'),
        ('硬是', '确实', 'yìng shì'),
        ('雄起', '加油', 'xióng qǐ'),
        ('摆龙门阵', '聊天', 'bǎi lóng mén zhèn'),
        ('扯把子', '吹牛', 'chě bà zi'),
        ('吃火锅', '吃火锅', 'chī huǒ guō'),
        ('安逸惨了', '非常舒服', 'ān yì cǎn le')
    ]
    
    dongbei_phrases = [
        ('整', '做、干、搞', 'zhěng'),
        ('咋整', '怎么办', 'zǎ zhěng'),
        ('唠嗑', '聊天', 'lào kē'),
        ('忽悠', '欺骗', 'hū yōu'),
        ('得瑟', '炫耀', 'de se'),
        ('埋汰', '脏、恶心', 'mái tài'),
        ('墨迹', '啰嗦', 'mò ji'),
        ('彪', '傻', 'biāo'),
        ('虎', '鲁莽', 'hǔ'),
        ('杠杠的', '非常好', 'gàng gàng de'),
        ('必须地', '必须的', 'bì xū de'),
        ('那嘎达', '那个地方', 'nà gā dá'),
        ('哎呀妈呀', '感叹词', 'āi ya mā ya'),
        ('稀罕', '喜欢', 'xī han'),
        ('贼拉好', '非常好', 'zéi lā hǎo')
    ]
    
    henan_phrases = [
        ('中', '好、行', 'zhōng'),
        ('不中', '不行', 'bù zhōng'),
        ('弄啥类', '干什么', 'nòng shá lèi'),
        ('啥子', '什么', 'shá zi'),
        ('咋着', '怎么', 'zǎ zhe'),
        ('恁', '你', 'nèn'),
        ('俺', '我', 'ǎn'),
        ('啥时候', '什么时候', 'shá shí hou'),
        ('得劲', '舒服、好', 'dé jìn'),
        ('排场', '漂亮、体面', 'pái chǎng'),
        ('可美', '很好', 'kě měi'),
        ('妥了', '好了、搞定', 'tuǒ le'),
        ('去球', '算了', 'qù qiú'),
        ('木事', '没事', 'mù shì'),
        ('喝汤', '吃晚饭', 'hē tāng')
    ]
    
    hunan_phrases = [
        ('霸蛮', '厉害、倔强', 'bà mán'),
        ('韵味', '有意思、舒服', 'yùn wèi'),
        ('韵味咯', '很有意思', 'yùn wèi lo'),
        ('恰饭', '吃饭', 'qià fàn'),
        ('冇', '没有', 'mǎo'),
        ('搞么子', '干什么', 'gǎo me zi'),
        ('么子', '什么', 'me zi'),
        ('咯', '语气词', 'lo'),
        ('噻', '语气词', 'sai'),
        ('要得', '好的', 'yào dé'),
        ('不要得', '不好', 'bú yào dé'),
        ('嬲塞', '厉害、漂亮', 'niǎo sāi'),
        ('哈宝', '傻瓜', 'hā bǎo'),
        ('策', '开玩笑、调侃', 'cè'),
        ('神不隆通', '傻乎乎', 'shén bù lóng tōng')
    ]
    
    phrases_dict = {
        'yue': yue_phrases,
        'sichuan': sichuan_phrases,
        'dongbei': dongbei_phrases,
        'henan': henan_phrases,
        'hunan': hunan_phrases
    }
    
    msg_lower = message.lower().strip()
    
    if '教我' in message or '学' in message or '一句' in message:
        phrases = phrases_dict.get(dialect, yue_phrases)
        import random
        phrase = random.choice(phrases)
        dialect_name = dialect_names.get(dialect, dialect)
        response = f'好呀！{dialect_name}里「{phrase[0]}」是「{phrase[1]}」的意思，发音：{phrase[2]}'
    
    elif '你好' in message or 'hello' in msg_lower or 'hi' in msg_lower:
        greetings = {
            'yue': '你好喲！係咪想學粵語呢？😊',
            'sichuan': '你好噻！想吃火锅不？🍲',
            'dongbei': '哎呀妈呀你好啊！搁这儿整啥呢？🤗',
            'henan': '恁好啊！弄啥类？😄',
            'hunan': '你好噻！恰饭冇？🍚'
        }
        response = greetings.get(dialect, greetings['yue'])
    
    elif '谢谢' in message or 'thank' in msg_lower:
        thanks = {
            'yue': '唔使客氣！有咩幫到你？❤️',
            'sichuan': '不存在的！有啥子事你港嘛😉',
            'dongbei': '谢啥玩意儿！咱这关系🤝',
            'henan': '谢啥类！都是自家儿人🤗',
            'hunan': '冒事类！有么子帮你？😊'
        }
        response = thanks.get(dialect, thanks['yue'])
    
    elif '爱' in message:
        loves = {
            'yue': '我愛你喲！❤️',
            'sichuan': '我爱你哟！巴适得板！😘',
            'dongbei': '哎呀妈呀我也爱你！😘',
            'henan': '俺也爱你！❤️',
            'hunan': '我也爱你噻！😘'
        }
        response = loves.get(dialect, loves['yue'])
    
    elif '吃饭' in message or '饭' in message:
        meals = {
            'yue': '食咗飯未呀？🍚',
            'sichuan': '吃了莫得？没吃整两哈🥘',
            'dongbei': '吃没吃饭呢？整点硬菜呗🍖',
            'henan': '吃了木？木吃回家喝汤🥣',
            'hunan': '恰饭冇？冒恰就整两口🍚'
        }
        response = meals.get(dialect, meals['yue'])
    
    elif '多少钱' in message or '价格' in message or '贵' in message:
        prices = {
            'yue': '幾多錢呀？💰',
            'sichuan': '好多钱嘛？💰',
            'dongbei': '多少钱呢？整点便宜的呗💰',
            'henan': '多少钱类？💰',
            'hunan': '好多钱噻？💰'
        }
        response = prices.get(dialect, prices['yue'])
    
    elif '再见' in message or 'bye' in msg_lower:
        byes = {
            'yue': '拜拜！下次見！👋',
            'sichuan': '拜拜噻！下次摆龙门阵！👋',
            'dongbei': '拜拜了您嘞！下次再唠！👋',
            'henan': '再见啊！有空来耍！👋',
            'hunan': '拜拜！下次再策！👋'
        }
        response = byes.get(dialect, byes['yue'])
    
    elif '名字' in message or '叫什么' in message:
        names = {
            'yue': '我係你嘅方言導師哈魯！🌸',
            'sichuan': '我是你的方言导师哈鲁！🌸',
            'dongbei': '我是你那疙瘩的方言导师哈鲁！🌸',
            'henan': '俺是恁的方言导师哈鲁！🌸',
            'hunan': '我是你的方言导师哈鲁噻！🌸'
        }
        response = names.get(dialect, names['yue'])
    
    else:
        phrases = phrases_dict.get(dialect, yue_phrases)
        import random
        phrase = random.choice(phrases)
        dialect_name = dialect_names.get(dialect, dialect)
        response = f'在{dialect_name}中，「{phrase[0]}」表示「{phrase[1]}」，发音：{phrase[2]}。还有什么想了解的吗？😊'
    
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO tutor_chat (dialect, user_message, assistant_message)
        VALUES (?, ?, ?)
    ''', (dialect, message, response))
    conn.commit()
    conn.close()
    
    return jsonify({'response': response})

@app.route('/api/tutor/phrase', methods=['GET'])
def get_tutor_phrase():
    dialect = request.args.get('dialect', 'yue')
    
    yue_phrases = [
        ('早晨', '早上好', 'zǎo chén'),
        ('唔該', '谢谢/麻烦你', 'én gāi'),
        ('對唔住', '对不起', 'deoi3 m4 zyu6'),
        ('多謝', '谢谢', 'do1 ze6'),
        ('係', '是', 'hai6'),
        ('唔係', '不是', 'm4 hai6'),
        ('食飯', '吃饭', 'sik6 faan6'),
        ('飲茶', '喝茶', 'jam2 caa4'),
        ('返工', '上班', 'faan1 gung1'),
        ('返學', '上学', 'faan1 hok6'),
        ('幾多錢', '多少钱', 'gei1 do1 cin4'),
        ('唔該借過', '麻烦让一让', 'm4 goi1 ze3 gwo3'),
        ('靓女', '美女', 'leng3 neoi5'),
        ('靓仔', '帅哥', 'leng3 zai2'),
        ('得閒飲茶', '有空喝茶', 'dak1 haan4 jam2 caa4')
    ]
    
    sichuan_phrases = [
        ('巴适', '舒服、好', 'bā shì'),
        ('安逸', '舒服', 'ān yì'),
        ('恼火', '麻烦、困难', 'nǎo huǒ'),
        ('晓得', '知道', 'xiǎo de'),
        ('不晓得', '不知道', 'bù xiǎo de'),
        ('啥子', '什么', 'shá zi'),
        ('咋个', '怎么', 'zǎ gè'),
        ('要得', '好的、可以', 'yào dé'),
        ('要不得', '不行', 'yào bu dé'),
        ('硬是', '确实', 'yìng shì'),
        ('雄起', '加油', 'xióng qǐ'),
        ('摆龙门阵', '聊天', 'bǎi lóng mén zhèn'),
        ('扯把子', '吹牛', 'chě bà zi'),
        ('吃火锅', '吃火锅', 'chī huǒ guō'),
        ('安逸惨了', '非常舒服', 'ān yì cǎn le')
    ]
    
    dongbei_phrases = [
        ('整', '做、干、搞', 'zhěng'),
        ('咋整', '怎么办', 'zǎ zhěng'),
        ('唠嗑', '聊天', 'lào kē'),
        ('忽悠', '欺骗', 'hū yōu'),
        ('得瑟', '炫耀', 'de se'),
        ('埋汰', '脏、恶心', 'mái tài'),
        ('墨迹', '啰嗦', 'mò ji'),
        ('彪', '傻', 'biāo'),
        ('虎', '鲁莽', 'hǔ'),
        ('杠杠的', '非常好', 'gàng gàng de'),
        ('必须地', '必须的', 'bì xū de'),
        ('那嘎达', '那个地方', 'nà gā dá'),
        ('哎呀妈呀', '感叹词', 'āi ya mā ya'),
        ('稀罕', '喜欢', 'xī han'),
        ('贼拉好', '非常好', 'zéi lā hǎo')
    ]
    
    henan_phrases = [
        ('中', '好、行', 'zhōng'),
        ('不中', '不行', 'bù zhōng'),
        ('弄啥类', '干什么', 'nòng shá lèi'),
        ('啥子', '什么', 'shá zi'),
        ('咋着', '怎么', 'zǎ zhe'),
        ('恁', '你', 'nèn'),
        ('俺', '我', 'ǎn'),
        ('啥时候', '什么时候', 'shá shí hou'),
        ('得劲', '舒服、好', 'dé jìn'),
        ('排场', '漂亮、体面', 'pái chǎng'),
        ('可美', '很好', 'kě měi'),
        ('妥了', '好了、搞定', 'tuǒ le'),
        ('去球', '算了', 'qù qiú'),
        ('木事', '没事', 'mù shì'),
        ('喝汤', '吃晚饭', 'hē tāng')
    ]
    
    hunan_phrases = [
        ('霸蛮', '厉害、倔强', 'bà mán'),
        ('韵味', '有意思、舒服', 'yùn wèi'),
        ('韵味咯', '很有意思', 'yùn wèi lo'),
        ('恰饭', '吃饭', 'qià fàn'),
        ('冇', '没有', 'mǎo'),
        ('搞么子', '干什么', 'gǎo me zi'),
        ('么子', '什么', 'me zi'),
        ('咯', '语气词', 'lo'),
        ('噻', '语气词', 'sai'),
        ('要得', '好的', 'yào dé'),
        ('不要得', '不好', 'bú yào dé'),
        ('嬲塞', '厉害、漂亮', 'niǎo sāi'),
        ('哈宝', '傻瓜', 'hā bǎo'),
        ('策', '开玩笑、调侃', 'cè'),
        ('神不隆通', '傻乎乎', 'shén bù lóng tōng')
    ]
    
    phrases_dict = {
        'yue': yue_phrases,
        'sichuan': sichuan_phrases,
        'dongbei': dongbei_phrases,
        'henan': henan_phrases,
        'hunan': hunan_phrases
    }
    
    import random
    phrases = phrases_dict.get(dialect, yue_phrases)
    phrase = random.choice(phrases)
    
    return jsonify({
        'dialect': dialect,
        'dialect_name': {
            'yue': '粤语',
            'sichuan': '四川话',
            'dongbei': '东北话',
            'henan': '河南话',
            'hunan': '湖南话'
        }.get(dialect, dialect),
        'phrase': phrase[0],
        'meaning': phrase[1],
        'pronunciation': phrase[2]
    })

@app.route('/api/translate', methods=['POST'])
def translate():
    data = request.get_json()
    source = data.get('source')
    target = data.get('target')
    text = data.get('text')
    
    if not source or not target or not text:
        return jsonify({'error': '缺少必要字段'}), 400
    
    mock_translations = {
        'zh': {
            'yue': {'你好': '你好', '谢谢': '多謝', '吃饭了吗': '食咗飯未', '我爱你': '我愛你', '多少钱': '幾多錢', '明天见': '聽日見'},
            'sichuan': {'你好': '你好', '谢谢': '谢谢', '吃饭了吗': '吃了饭没有', '我爱你': '我爱你', '多少钱': '好多钱', '明天见': '明天见'},
            'dongbei': {'你好': '你好', '谢谢': '谢谢', '吃饭了吗': '吃没吃饭', '我爱你': '我爱你', '多少钱': '多钱', '明天见': '明天见'},
            'henan': {'你好': '恁好', '谢谢': '谢谢', '吃饭了吗': '吃了木', '我爱你': '俺爱你', '多少钱': '多钱', '明天见': '明儿见'},
            'hunan': {'你好': '你好', '谢谢': '谢谢', '吃饭了吗': '恰饭冇', '我爱你': '我爱你', '多少钱': '好多钱', '明天见': '明天见'}
        },
        'yue': {'zh': {'你好': '你好', '多謝': '谢谢', '食咗飯未': '吃饭了吗', '我愛你': '我爱你', '幾多錢': '多少钱', '聽日見': '明天见'}},
        'sichuan': {'zh': {'你好': '你好', '谢谢': '谢谢', '吃了饭没有': '吃饭了吗', '我爱你': '我爱你', '好多钱': '多少钱', '明天见': '明天见'}},
        'dongbei': {'zh': {'你好': '你好', '谢谢': '谢谢', '吃没吃饭': '吃饭了吗', '我爱你': '我爱你', '多钱': '多少钱', '明天见': '明天见'}},
        'henan': {'zh': {'恁好': '你好', '谢谢': '谢谢', '吃了木': '吃饭了吗', '俺爱你': '我爱你', '多钱': '多少钱', '明儿见': '明天见'}},
        'hunan': {'zh': {'你好': '你好', '谢谢': '谢谢', '恰饭冇': '吃饭了吗', '我爱你': '我爱你', '好多钱': '多少钱', '明天见': '明天见'}}
    }
    
    result = mock_translations.get(source, {}).get(target, {}).get(text, f'[{source} -> {target}] {text}')
    
    return jsonify({'result': result})

@app.route('/login')
def login_page():
    return render_template('login.html')

@app.route('/api/register', methods=['POST'])
def register():
    try:
        data = request.get_json()
        username = data.get('username')
        password = data.get('password')
        email = data.get('email', '')
        
        if not username or not password:
            return jsonify({'ok': 0, 'msg': '用户名和密码不能为空'}), 200
        
        if len(username) < 3 or len(username) > 20:
            return jsonify({'ok': 0, 'msg': '用户名长度必须在3-20个字符之间'}), 200
        
        if len(password) < 6:
            return jsonify({'ok': 0, 'msg': '密码长度至少6个字符'}), 200
        
        with sqlite3.connect(DB_PATH, timeout=10) as conn:
            cursor = conn.cursor()
            
            cursor.execute('SELECT id FROM users WHERE username = ?', (username,))
            if cursor.fetchone():
                return jsonify({'ok': 0, 'msg': '用户名已存在'}), 200
            
            hashed_password = generate_password_hash(password)
            cursor.execute('''
                INSERT INTO users (username, password, email)
                VALUES (?, ?, ?)
            ''', (username, hashed_password, email))
            conn.commit()
        
        return jsonify({'ok': 1, 'msg': '注册成功，请登录'})
    
    except sqlite3.OperationalError as e:
        if 'locked' in str(e):
            return jsonify({'ok': 0, 'msg': '数据库繁忙，请稍后重试'}), 503
        return jsonify({'ok': 0, 'msg': f'数据库错误: {str(e)}'}), 500
    except Exception as e:
        return jsonify({'ok': 0, 'msg': f'注册失败: {str(e)}'}), 500

@app.route('/api/login', methods=['POST'])
def login():
    try:
        data = request.get_json()
        username = data.get('username')
        password = data.get('password')
        
        if not username or not password:
            return jsonify({'ok': 0, 'msg': '用户名和密码不能为空'}), 200
        
        with sqlite3.connect(DB_PATH, timeout=10) as conn:
            cursor = conn.cursor()
            cursor.execute('SELECT id, username, password FROM users WHERE username = ?', (username,))
            user = cursor.fetchone()
        
        if not user:
            return jsonify({'ok': 0, 'msg': '用户名或密码错误'}), 200
        
        if not check_password_hash(user[2], password):
            return jsonify({'ok': 0, 'msg': '用户名或密码错误'}), 200
        
        session['user_id'] = user[0]
        session['username'] = user[1]
        
        return jsonify({'ok': 1, 'msg': '登录成功', 'user': {'id': user[0], 'username': user[1]}})
    
    except sqlite3.OperationalError as e:
        if 'locked' in str(e):
            return jsonify({'ok': 0, 'msg': '数据库繁忙，请稍后重试'}), 503
        return jsonify({'ok': 0, 'msg': f'数据库错误: {str(e)}'}), 500
    except Exception as e:
        return jsonify({'ok': 0, 'msg': f'登录失败: {str(e)}'}), 500

@app.route('/api/logout', methods=['POST'])
def logout():
    session.pop('user_id', None)
    session.pop('username', None)
    return jsonify({'ok': 1, 'msg': '登出成功'})

@app.route('/api/user', methods=['GET'])
def get_user():
    if 'user_id' in session:
        return jsonify({'ok': 1, 'user': {'id': session['user_id'], 'username': session['username']}})
    return jsonify({'ok': 0, 'msg': '未登录'})

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)