---
"@ui-sdk/core": patch
---

A slider now finishes its drag even when a parent stops the release event. Moving a pen after lifting it no longer changes the value, and the next touch can move the thumb.
