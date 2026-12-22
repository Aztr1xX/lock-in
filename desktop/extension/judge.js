// Decides which searches and videos are for learning. The same rules as guard/src/yt.rs, which
// filters YouTube in strong mode: the word lists are shared (words.json) and both are tested
// against judge-cases.json.

/** Lower case, punctuation out, one space between words and around the ends. */
const wordsOf = (s) => ` ${s.toLowerCase().replace(/[^\p{Alphabetic}\p{N}']+/gu, " ").trim().split(/\s+/).join(" ")} `;

/** How many different entries of `list` appear in `s`, as whole words. */
function hits(s, list) {
  const padded = wordsOf(s);
  return list.filter((w) => padded.includes(` ${w} `)).length;
}

/** "study", "fun" or "unsure", from the words of a search alone. */
export function judgeSearch(q, words) {
  if (hits(q, words.study)) return "study";
  return hits(q, words.fun) ? "fun" : "unsure";
}

/** Whether a video teaches something, from what YouTube says about it. */
export function isStudy({ title = "", description = "", keywords = "", category = "" }, words) {
  if (words.allowed.includes(category)) return true;
  if (hits(title, words.fun)) return false;
  const inTitle = hits(title, words.study);
  if (words.leisure.includes(category) && !inTitle) return false;
  return inTitle * 2 + hits(`${description} ${keywords}`, words.study) >= 2;
}
