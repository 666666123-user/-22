import random

class DialectAgent:
    def __init__(self):
        self.dialect_phrases = {
            'yue': [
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
            ],
            'sichuan': [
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
            ],
            'dongbei': [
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
            ],
            'henan': [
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
            ],
            'hunan': [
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
        }
        
        self.dialect_names = {
            'yue': '粤语',
            'sichuan': '四川话',
            'dongbei': '东北话',
            'henan': '河南话',
            'hunan': '湖南话',
            'mandarin': '普通话'
        }
    
    def get_random_phrase(self, dialect):
        phrases = self.dialect_phrases.get(dialect, self.dialect_phrases['yue'])
        return random.choice(phrases)
    
    def get_all_phrases(self, dialect):
        return self.dialect_phrases.get(dialect, [])
    
    def translate_to_dialect(self, text, dialect):
        translations = {
            'yue': {
                '你好': '你好',
                '谢谢': '多謝/唔該',
                '对不起': '對唔住',
                '再见': '拜拜',
                '吃饭': '食飯',
                '喝水': '飲水',
                '多少钱': '幾多錢',
                '早上好': '早晨',
                '晚上好': '晚上好',
                '我爱你': '我愛你'
            },
            'sichuan': {
                '你好': '你好',
                '谢谢': '谢谢',
                '对不起': '对不起',
                '再见': '拜拜',
                '吃饭': '吃饭',
                '喝水': '喝水',
                '多少钱': '好多钱',
                '早上好': '早上好',
                '晚上好': '晚上好',
                '我爱你': '我爱你'
            },
            'dongbei': {
                '你好': '你好啊',
                '谢谢': '谢谢嗷',
                '对不起': '对不起了',
                '再见': '拜拜了您嘞',
                '吃饭': '吃饭',
                '喝水': '喝水',
                '多少钱': '多少钱呢',
                '早上好': '早上好',
                '晚上好': '晚上好',
                '我爱你': '我爱你'
            },
            'henan': {
                '你好': '恁好',
                '谢谢': '谢谢',
                '对不起': '对不起',
                '再见': '再见',
                '吃饭': '吃饭',
                '喝水': '喝水',
                '多少钱': '多少钱',
                '早上好': '早上好',
                '晚上好': '晚上好',
                '我爱你': '我爱你'
            },
            'hunan': {
                '你好': '你好',
                '谢谢': '谢谢',
                '对不起': '对不起',
                '再见': '拜拜',
                '吃饭': '恰饭',
                '喝水': '喝水',
                '多少钱': '好多钱',
                '早上好': '早上好',
                '晚上好': '晚上好',
                '我爱你': '我爱你'
            }
        }
        
        trans_dict = translations.get(dialect, {})
        if text in trans_dict:
            return trans_dict[text]
        
        phrase = self.get_random_phrase(dialect)
        return f"在{self.dialect_names[dialect]}中，「{phrase[0]}」表示「{phrase[1]}」"
    
    def chat(self, message, dialect):
        msg_lower = message.lower().strip()
        dialect_name = self.dialect_names.get(dialect, dialect)
        
        if '教我' in message or '学' in message or '一句' in message:
            phrase = self.get_random_phrase(dialect)
            return f'好呀！{dialect_name}里「{phrase[0]}」是「{phrase[1]}」的意思，发音：{phrase[2]}'
        
        elif '你好' in message or 'hello' in msg_lower or 'hi' in msg_lower:
            greetings = {
                'yue': '你好喲！係咪想學粵語呢？😊',
                'sichuan': '你好噻！想学四川话不？🍲',
                'dongbei': '哎呀妈呀你好啊！搁这儿整啥呢？🤗',
                'henan': '恁好啊！弄啥类？😄',
                'hunan': '你好噻！想学湖南话不？😊'
            }
            return greetings.get(dialect, greetings['yue'])
        
        elif '谢谢' in message or 'thank' in msg_lower:
            thanks = {
                'yue': '唔使客氣！有咩幫到你？❤️',
                'sichuan': '不存在的！有啥子事你港嘛😉',
                'dongbei': '谢啥玩意儿！咱这关系🤝',
                'henan': '谢啥类！都是自家儿人🤗',
                'hunan': '冒事类！有么子帮你？😊'
            }
            return thanks.get(dialect, thanks['yue'])
        
        elif '爱' in message:
            loves = {
                'yue': '我愛你喲！❤️',
                'sichuan': '我爱你哟！巴适得板！😘',
                'dongbei': '哎呀妈呀我也爱你！😘',
                'henan': '俺也爱你！❤️',
                'hunan': '我也爱你噻！😘'
            }
            return loves.get(dialect, loves['yue'])
        
        elif '吃饭' in message or '饭' in message:
            meals = {
                'yue': '食咗飯未呀？🍚',
                'sichuan': '吃了莫得？没吃整两哈🥘',
                'dongbei': '吃没吃饭呢？整点硬菜呗🍖',
                'henan': '吃了木？木吃回家喝汤🥣',
                'hunan': '恰饭冇？冒恰就整两口🍚'
            }
            return meals.get(dialect, meals['yue'])
        
        elif '多少钱' in message or '价格' in message or '贵' in message:
            prices = {
                'yue': '幾多錢呀？💰',
                'sichuan': '好多钱嘛？💰',
                'dongbei': '多少钱呢？整点便宜的呗💰',
                'henan': '多少钱类？💰',
                'hunan': '好多钱噻？💰'
            }
            return prices.get(dialect, prices['yue'])
        
        elif '再见' in message or 'bye' in msg_lower:
            byes = {
                'yue': '拜拜！下次見！👋',
                'sichuan': '拜拜噻！下次摆龙门阵！👋',
                'dongbei': '拜拜了您嘞！下次再唠！👋',
                'henan': '再见啊！有空来耍！👋',
                'hunan': '拜拜！下次再策！👋'
            }
            return byes.get(dialect, byes['yue'])
        
        elif '名字' in message or '叫什么' in message:
            names = {
                'yue': '我係你嘅方言導師哈魯！🌸',
                'sichuan': '我是你的方言导师哈鲁！🌸',
                'dongbei': '我是你那疙瘩的方言导师哈鲁！🌸',
                'henan': '俺是恁的方言导师哈鲁！🌸',
                'hunan': '我是你的方言导师哈鲁噻！🌸'
            }
            return names.get(dialect, names['yue'])
        
        else:
            phrase = self.get_random_phrase(dialect)
            return f'在{dialect_name}中，「{phrase[0]}」表示「{phrase[1]}」，发音：{phrase[2]}。还有什么想了解的吗？😊'
