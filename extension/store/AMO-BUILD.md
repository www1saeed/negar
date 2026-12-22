# Rebuild Negar for Firefox

This archive contains the TypeScript sources and input assets for the accompanying `negar-firefox.zip` (extension ID `negar@1irani.com`). Build the archive contents as provided so that the generated files match the submitted package.

Use Node.js **24.19.0** and npm **11.17.0**. The build uses the checked-in npm lockfile and the open-source Vite/Rolldown toolchain. It requires the public npm registry for dependency installation. Use Windows x64, or a Linux x64 system with the same Node and npm versions.

Set the environment variable `NEGAR_MINIMAL_MODEL` to `{{MODEL}}` to match
this archive. Then run these commands from the directory containing `package.json`.

```sh
npm ci
npm run build:extension
```

The Firefox package is `dist-extension/negar-firefox.zip`. The same command also produces a Chromium ZIP with a different manifest. Compare the extracted files from the Firefox ZIP with the add-on package. The build does not use any credentials or browser profiles.

In Firefox, open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on**, and select `dist-extension/negar-firefox.zip`. The extension runs offline once loaded.
