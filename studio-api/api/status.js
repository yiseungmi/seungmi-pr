const { allow, send } = require('../lib/gate');
const { config } = require('../lib/studio');
module.exports = (req, res) => {
  if (!allow(req, res, 'GET')) return;
  const { key, youtubeKey } = config();
  send(res, 200, { gemini: !!key, youtube: !!(key && youtubeKey) }); // 키 자체는 절대 보내지 않는다
};
