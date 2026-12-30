const { run } = require('../lib/gate');
module.exports = run('analyze', require('../lib/studio').analyze);
