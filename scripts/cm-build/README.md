# CodeMirror bundle provenance

`public/vendor/codemirror-6.bundle.js` is built from the packages in
`package.json` here, locked by `bun.lock` (copied from the build
directory 2027-01-01, audit finding: the bundle was previously
un-auditable — no versions committed anywhere).

Rebuild: install from this manifest, bundle `scripts/cm-entry.js`
(see `scripts/build_codemirror.sh`), replace the vendored file, and
update this manifest in the same commit whenever dependencies change.
