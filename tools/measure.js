// One line for each measure a check holds to a limit, for the margins ledger (tools/mine_margins.py, docs/CHECKS.md
// "Margins"): a check that passes at 111 of 110 one run and 109 the next is a flake waiting, and a ledger of passes and
// failures sees it only when it crosses. MEASURE <name> <value> <limit> <max|min>: max, the value must stay at or under its
// limit; min, at or over it. tools/check.sh copies these lines from a target's logs into its own output, with the target.
//   const { measure } = require('./measure'); measure('title.s', T, 60, 'max');
function measure(name, value, limit, dir = 'max') {
  if (!Number.isFinite(+value) || !Number.isFinite(+limit)) return;
  console.log(`MEASURE ${String(name).replace(/\s+/g, '_')} ${+(+value).toFixed(4)} ${+limit} ${dir === 'min' ? 'min' : 'max'}`);
}
module.exports = { measure };
