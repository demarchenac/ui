---
"@ui-sdk/core": patch
---

Calling `setCrop` and then `flip` before a controlled image cropper renders now flips the crop you just requested. Cancelling a command still returns `false` immediately.
