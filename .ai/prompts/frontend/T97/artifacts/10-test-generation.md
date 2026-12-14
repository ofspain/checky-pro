<!-- MODEL: Claude Opus 5.5 — Phase 10 (Test Generation). -->

# frontend · T97 · Phase 10 — Test Generation

## 1 · Vacuity hunted

| Suspicion | Verdict |
|---|---|
| "No size or sort" passes on an empty request list | it asserts **3** reads first; rows 5 and 6 killed |
| The query assertions read a URL the client rewrites | they read `Request.url`'s search, as sent; rows 4, 7, 26 killed |
| "Not focused on arrival" passes because nothing is ever focused | the same helper asserts focus INSIDE the region after Older; rows 12 and 13 each killed |
| The flags case passes because the counts agree | `first: false, last: false` on page 1 of 1; row 24 (counts) killed |
| The fields case passes on whatever order the labels came | it pins the label ORDER and the absence of ip/hash/trace |
| The routed suites stop measuring their own calls | the route answers only `GET /admin/audit`; everything else still reaches `mockFetch` |
| The moved body spies stop measuring the action's 200 | they start before the action is pressed and still assert never called |

**No suite change.**

## 2 · Totals

| | |
|---|---|
| Rows | 43: 1 canary, 41 killable, 1 equivalent (9) |
| Result | **41 / 41 killed own**; canary live; 0 broken; 0 disagreements |
| Per-case | **44 / 47** |
| Named / whole | **47 / 47**; **3269 / 3269** |
