// The same cases guard/src/yt.rs is tested with, so normal and strong mode can't drift apart.
import { expect, test } from "vitest";
import { isStudy, judgeSearch } from "./judge.js";
import cases from "./judge-cases.json";
import words from "./words.json";

test.each(cases.searches)("search: %s is %s", (q, want) => expect(judgeSearch(q, words)).toBe(want));
test.each(cases.videos)("video: $title", (v) => expect(isStudy(v, words)).toBe(v.study));
