//! The time in a web server's answer ("Fri, 25 Dec 2026 07:23:54 GMT"), as seconds since 1970.

pub fn parse(text: &str) -> Option<i64> {
    let rest = text.trim().split_once(", ")?.1;
    let v: Vec<&str> = rest.split([' ', ':']).collect();
    let [day, month, year, h, m, s, "GMT"] = v[..] else { return None };
    let month = 1 + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].iter().position(|x| *x == month)? as i64;
    let n = |x: &str, lo: i64, hi: i64| x.parse::<i64>().ok().filter(|n| (lo..=hi).contains(n));
    let (day, year, h, m, s) = (n(day, 1, 31)?, n(year, 1970, 9999)?, n(h, 0, 23)?, n(m, 0, 59)?, n(s, 0, 60)?);
    // days since 1970, counting years from March so that a leap day comes last
    let (y, mo) = if month > 2 { (year, month - 3) } else { (year - 1, month + 9) };
    let days = 365 * y + y / 4 - y / 100 + y / 400 + (153 * mo + 2) / 5 + day - 1 - 719_468;
    Some(((days * 24 + h) * 60 + m) * 60 + s)
}

#[cfg(test)]
mod tests {
    use super::parse;
    #[test]
    fn reads_server_dates() {
        assert_eq!(parse("Thu, 01 Jan 1970 00:00:00 GMT"), Some(0));
        assert_eq!(parse("Fri, 25 Dec 2026 07:23:54 GMT"), Some(1_798_183_434));
        assert_eq!(parse("Tue, 29 Feb 2028 23:59:59 GMT"), Some(1_835_481_599));
        assert_eq!(parse("Wed, 01 Mar 2028 00:00:00 GMT"), Some(1_835_481_600));
        for bad in ["", "today", "Fri, 25 Dec 2026", "Fri, 25 Foo 2026 07:23:54 GMT", "Fri, 99 Dec 2026 07:23:54 GMT", "Fri, 25 Dec 2026 07:23:54 PST"] {
            assert_eq!(parse(bad), None, "{bad}");
        }
    }
}
