const crypto = require('crypto');

exports.main = async (event, context) => {
  const { text, voice_name = 'x4_xiaoyan' } = event;
  
  if (!text) {
    return { code: -1, message: '文本不能为空' };
  }

  const appId = "338c84f1";
  const apiKey = "4f442d7b19d55072097307a5c9b9ea86";
  
  // 构建参数
  const params = {
    aue: "lame",
    auf: "audio/L16;rate=16000",
    voice_name: voice_name,
    speed: 50,
    volume: 50,
    pitch: 50,
    engine_type: "sms16k"
  };
  
  const ts = Date.now().toString();
  const paramStr = JSON.stringify(params);
  const base64Param = Buffer.from(paramStr).toString('base64');
  const checkSum = crypto.createHash('md5').update(apiKey + ts + base64Param).digest('hex');
  
  try {
    const response = await new Promise((resolve, reject) => {
      const https = require('https');
      const querystring = require('querystring');
      
      const postData = querystring.stringify({ text });
      
      const options = {
        hostname: 'api.xfyun.cn',
        path: '/v2/tts',
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'X-Appid': appId,
          'X-CurTime': ts,
          'X-Param': base64Param,
          'X-CheckSum': checkSum,
          'Content-Length': Buffer.byteLength(postData)
        }
      };
      
      const req = https.request(options, (res) => {
        let chunks = [];
        
        res.on('data', (chunk) => {
          chunks.push(chunk);
        });
        
        res.on('end', () => {
          const buffer = Buffer.concat(chunks);
          
          // 检查是否是错误信息（JSON格式）
          const firstByte = buffer[0];
          if (firstByte === 123 || firstByte === 40) { // '{' 或 '('
            try {
              const text = buffer.toString('utf8');
              const json = JSON.parse(text);
              reject({ code: json.code || -1, message: json.message || '合成失败' });
              return;
            } catch (e) {}
          }
          
          // 返回base64编码的音频数据
          resolve({
            code: 0,
            data: buffer.toString('base64'),
            format: 'mp3'
          });
        });
      });
      
      req.on('error', (err) => {
        reject({ code: -1, message: err.message });
      });
      
      req.write(postData);
      req.end();
    });
    
    return response;
    
  } catch (err) {
    return { code: err.code || -1, message: err.message || '请求失败' };
  }
};
