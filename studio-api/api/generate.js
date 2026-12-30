const { run } = require('../lib/gate');
module.exports = run('generate', require('../lib/studio').generate);
