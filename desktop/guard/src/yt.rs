//! Study-only YouTube: decides which searches and videos are for learning.
//!
//! Searches are judged by their words. A video is judged by the category its uploader filed it
//! under when YouTube says (Education, Science & Technology), and otherwise by its title,
//! description and tags: it has to read like it teaches something and not like entertainment.

/// The word lists, shared with the browser add-on so both modes judge the same way.
#[derive(serde::Deserialize)]
struct Words {
    allowed: Vec<String>,
    /// Categories that are almost never study unless the title says so.
    leisure: Vec<String>,
    study: Vec<String>,
    fun: Vec<String>,
    /// YouTube's own category names; pages have other "category" keys that aren't these.
    categories: Vec<String>,
}

fn words() -> &'static Words {
    static W: std::sync::OnceLock<Words> = std::sync::OnceLock::new();
    W.get_or_init(|| serde_json::from_str(include_str!("../../extension/words.json")).expect("words.json"))
}

fn listed(list: &[String], s: &str) -> bool {
    list.iter().any(|x| x == s)
}

fn words_of(q: &str) -> String {
    format!(
        " {} ",
        q.to_lowercase().chars().map(|c| if c.is_alphanumeric() || c == '\'' { c } else { ' ' }).collect::<String>().split_whitespace().collect::<Vec<_>>().join(" ")
    )
}

fn has_any(q: &str, words: &[String]) -> bool {
    hits(q, words) > 0
}

/// How many different words from `words` appear in `q` (whole words only).
fn hits(q: &str, words: &[String]) -> usize {
    let padded = words_of(q);
    words.iter().filter(|w| padded.contains(&format!(" {w} "))).count()
}

/// "study", "fun", or "unsure" from the words of the search alone.
pub fn judge_query(q: &str) -> &'static str {
    if has_any(q, &words().study) {
        "study"
    } else if has_any(q, &words().fun) {
        "fun"
    } else {
        "unsure"
    }
}

/// Whether a video teaches something, from what YouTube says about it.
pub fn is_study(title: &str, description: &str, keywords: &str, category: &str) -> bool {
    if listed(&words().allowed, category) {
        return true;
    }
    if has_any(title, &words().fun) {
        return false;
    }
    let in_title = hits(title, &words().study);
    if listed(&words().leisure, category) && in_title == 0 {
        return false;
    }
    in_title * 2 + hits(&format!("{description} {keywords}"), &words().study) >= 2
}

pub fn parse_category(html: &str) -> String {
    for key in ["\"category\":\"", "itemprop=\"genre\" content=\""] {
        let mut from = 0;
        while let Some(i) = html[from..].find(key) {
            let start = from + i + key.len();
            let rest = &html[start..];
            let value = rest[..rest.find('"').unwrap_or(0)].replace("\\u0026", "&").replace("&amp;", "&");
            if listed(&words().categories, &value) {
                return value;
            }
            from = start;
        }
    }
    String::new()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn judges_the_shared_cases() {
        let c: serde_json::Value = serde_json::from_str(include_str!("../../extension/judge-cases.json")).unwrap();
        for s in c["searches"].as_array().unwrap() {
            assert_eq!(judge_query(s[0].as_str().unwrap()), s[1].as_str().unwrap(), "{s}");
        }
        for v in c["videos"].as_array().unwrap() {
            let f = |k: &str| v[k].as_str().unwrap_or("").to_string();
            assert_eq!(is_study(&f("title"), &f("description"), &f("keywords"), &f("category")), v["study"].as_bool().unwrap(), "{v}");
        }
    }

    #[test]
    fn reads_the_category() {
        assert_eq!(parse_category(r#"..."category":"VIDEO","category":"Science \u0026 Technology",..."#), "Science & Technology");
    }
}
