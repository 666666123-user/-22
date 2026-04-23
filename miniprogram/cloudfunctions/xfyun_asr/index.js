/**
 * 讯飞语音识别云函数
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

// 讯飞语音听写接口地址
const ASR_HOST = 'api.xf-yun.com';
const ASR_PATH = '/v1/private/338c84f1/iat';

// 构建讯飞鉴权签名
function buildAuthUrl() {
  const now = new Date();
  const date = now.toUTCString();

  // 拼接签名原文
  const signatureOrigin = `host: ${ASR_HOST}\ndate: ${date}\nPOST ${ASR_PATH} HTTP/1.1`;

  // 使用 HMAC-SHA1 签名
  const signatureSha = crypto.createHmac('sha1', config.APISecret).update(signatureOrigin).digest('base64');

  // 拼接 Authorization
  const authorization = Buffer.from(`api_key="${config.APIKey}", algorithm="hmac-sha1", headers="host date request-line", signature="${signatureSha}"`).toString('base64');

  // 拼接最终 URL
  return `${ASR_PATH}?authorization=${encodeURIComponent(authorization)}&date=${encodeURIComponent(date)}&host=${ASR_HOST}`;
}

// 发送 HTTPS 请求
function request(options, postData) {
  return new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          resolve(data);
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
  const { audioBase64, dialect } = event;

  if (!audioBase64) {
    return { success: false, error: '缺少音频数据' };
  }

  // 方言映射
  const dialectMap = {
    sichuan: 'sic',
    cantonese: 'cte',
    henan: 'henan',
    mandarin: 'mandarin'
  };

  // 构造讯飞语音听写请求体
  const requestBody = {
    common: {
      app_id: config.APPID
    },
    business: {
      aue: 'raw',
      sample: 16000,
      lang: dialectMap[dialect] || 'mandarin',
      acc_pe: 0,
      grouping: 'appid',
      nb: 0,
      vad_eos: 3000,
      dwa: 'wpgs'
    },
    data: {
      status: 2,
      format: 'audio/wav',
      encoding: 'raw',
      audio: audioBase64
    }
  };

  try {
    const authPath = buildAuthUrl();

    const response = await request({
      hostname: ASR_HOST,
      path: authPath,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      }
    }, JSON.stringify(requestBody));

    // 解析讯飞返回结果
    if (response && response.payload && response.payload.result) {
      const resultText = response.payload.result.text;
      // 移除结果中的空格
      const text = resultText.replace(/\s/g, '');
      return { success: true, text };
    }

    return { success: false, error: '识别失败，未返回有效结果' };

  } catch (error) {
    console.error('语音识别请求失败:', error);
    return { success: false, error: error.message || '请求失败' };
  }
};
