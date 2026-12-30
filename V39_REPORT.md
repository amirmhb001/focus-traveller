# V39 report (built from V38)
Requested: replace the old character on the New Journey screen with the approved one.
Finding: assets/nj-scene-boy.webp already contains the approved character (changed in V36). No artwork was changed.
- sw.js: version v39, so installed copies download the files again. extras/version-lock.json regenerated.
Rollback: upload the V38 files and set VERSION in sw.js to a new value such as v40.
