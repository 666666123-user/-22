/**
 * 讯飞语音合成云函数
 * 使用 Node.js 内置 https 模块，无需额外依赖
 */
const https = require('https');
const crypto = require('crypto');

// 讯飞认证信息
const config = {
  APPID: '338c84f1',
  APISecret: 'ZGi2NDZiYjIYzZiN2RmZjFiNGNhYjRh',
  APIKey: '4f442d7b19d55072097307a5c9b9ea86'
};

// 讯飞语音合成接口地址
const TTS_HOST = 'tts-api.xf-yun.com';
const TTS_PATH = '/v2/tts';

// 方言对应的语音类型
const voiceMap = {
  sichuan: 'xixia',
  cantonese: 'xiaoyan',
  henan: 'henan_erbin',
  mandarin: 'xiaoyan'
};

// 发送 HTTPS 请求
function request(options, postData) {
  return new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      const chunks = [];
      res.on('data', (chunk) => { chunks.push(chunk); });
      res.on('end', () => {
        const data = Buffer.concat(chunks);
        const contentType = res.headers['content-type'] || '';

        if (contentType.includes('audio')) {
          // 返回音频数据
          resolve({ isAudio: true, data: data.toString('base64') });
        } else {
          // 返回 JSON 错误信息
          try {
            resolve(JSON.parse(data.toString()));
          } catch (e) {
            resolve(data.toString());
          }
        }
      });
    });
    req.on('error', reject);
    if (postData) {
      req.write(postData);
    }
    req.end();
  });
}

// 云函数入口
exports.main = async (event, context) => {
  const { text, dialect } = event;

  if (!text) {
    return { success: false, error: '缺少文本内容' };
  }

  try {
    const now = new Date();
    const date = now.toUTCString();
    const curTime = Math.round(now.getTime() / 1000).toString();

    // 构造讯飞语音合成请求头参数
    const businessParams = {
      aue: 'lame',
      auf: 'audio/L16;rate=16000',
      vcn: voiceMap[dialect] || 'xiaoyan',
      speed: 50,
      volume: 50,
      pitch: 50,
      tte: 'UTF8'
    };

    const XParam = Buffer.from(JSON.stringify(businessParams)).toString('base64');
    const XAppid = config.APPID;

    // 生成鉴权签名
    const signatureOrigin = `host: ${TTS_HOST}\ndate: ${date}\nPOST ${TTS_PATH} HTTP/1.1`;
    const signatureSha = crypto.createHmac('sha256', config.APISecret).update(signatureOrigin).digest('base64');
    const authorization = Buffer.from(`api_key="${config.APIKey}", algorithm="hmac-sha256", headers="host date request-line", signature="${signatureSha}"`).toString('base64');

    // 请求体
    const requestBody = {
      common: { app_id: XAppid },
      business: businessParams,
      data: {
        status: 2,
        text: Buffer.from(text).toString('base64')
      }
    };

    const response = await request({
      hostname: TTS_HOST,
      path: TTS_PATH,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': authorization,
        'X-Appid': XAppid,
        'X-CurTime': curTime,
        'X-Param': XParam
      }
    }, JSON.stringify(requestBody));

    // 检查返回结果
    if (response.isAudio && response.data) {
      return { success: true, audioBase64: response.data };
    }

    // 返回错误信息
    const errorMsg = response.message || response.desc || '合成失败';
    return { success: false, error: errorMsg };

  } catch (error) {
    console.error('语音合成请求失败:', error);
    return { success: false, error: error.message || '请求失败' };
  }
};
