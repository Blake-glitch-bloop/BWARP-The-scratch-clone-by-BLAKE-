# Bwarp

Bwarp is an independent, Scratch-style block editor with a light blue header, a stage and an integrated paint editor.

## Windows desktop

Download [Bwarp.exe](./Bwarp.exe) for 64-bit Windows. This unsigned desktop build runs locally with the Microsoft Edge WebView2 Runtime. It includes the editor, drawing tools and file support. Accounts, sharing and Explore are web-only. Drafts are stored separately from the website. Use File to transfer projects.

To rebuild, run `./desktop/build.ps1` in PowerShell on x64 Windows with .NET Framework 4.8. The script retrieves a pinned WebView2 SDK from NuGet, checks its hash, converts the approved icon into Windows icon sizes and embeds the offline editor in the executable.

## Run locally

Use Node.js 24.2 or newer. The browser dependencies and licenses are included in `public/`.

```sh
node server.js
```

Open [Bwarp](http://localhost:3000/). The default server listens only on this computer. Set `HOST` and `PORT` to change the address. Local links work on this machine only. A public deployment needs a persistent SQLite volume, HTTPS and `SECURE_COOKIE=1`.

## Create and share

The [homepage](http://localhost:3000/) includes starter projects, community projects, search and a Windows download. Choose Create to resume your [editor](http://localhost:3000/editor) draft or select File → New project for a blank stage.

- Start with the green flag. Press Space to try **Looks → Turn color into**. Click its color swatch to change the color.
- Drag **Events → when stop sign clicked** into a script. The red stop button cancels active scripts before running these handlers once. A stop-all block does not dispatch another click.
- Open **Costumes → Edit costume** or **Stage → Edit backdrop** to paint and rename artwork. Select a vector shape to move or recolor it. Drag the lower-right handle to resize it. Bitmap conversion flattens shapes. Switching back places pixels in one image layer. Use Duplicate to keep the original.
- In Vector mode, Shift-click to select multiple shapes. Copy and paste them between costumes and backdrops with Ctrl+C and Ctrl+V in the same editor session. Use Reshape to move individual points and Bézier handles. Click an edge to insert a point. Select a point and choose Curve / line or Delete point.
- For sprites imported before gradient support, use **Costumes → Ungroup from .sprite3** and choose the original file to restore the vector paths of matching unchanged costumes.
- The sprite and landscape buttons open the libraries and let you paint new artwork. Change the sprite name in the inspector below the stage.
- Guest drafts and saved copies stay in that browser profile and origin, subject to available browser storage. Use File to download a backup before changing computers or opening large projects.
- Sign in to publish a snapshot to Explore. The server stores accounts, sessions and published projects in `bwarp.sqlite`. Anyone with server access can view shared projects. Owners can unshare them from their account menu. The database is excluded from Git.

## File compatibility

Use **File → Import sprite (.sprite3)** to add one sprite. **Import project (.sb3)** opens a whole project. Both export options are in File. The native `.bwarp` file saves the editable Bwarp project.

The importer reads [Scratch 3 archives](https://github.com/scratchfoundation/scratch-vm/blob/develop/src/virtual-machine.js) and converts [standard block records](https://github.com/scratchfoundation/scratch-vm/blob/develop/src/serialization/sb3.js) for supported motion, looks, event, control and sound blocks. Imported PNG and JPEG artwork opens in bitmap mode. Basic SVG shapes and paths open as editable vectors. Complex effects may be flattened. Imported sprite WAV and MP3 sounds are supported.

Compatibility is partial. Stage scripts, extensions, arbitrary reporter expressions, lists and some other Scratch blocks are unsupported. Inspect import warnings and retain your source file. The Scratch manifest includes supported scripts and artwork. A separate Bwarp entry in the archive restores Bwarp-specific behavior, including both extra blocks, when reopened directly in Bwarp. Standard Scratch cannot run the extra blocks. Built-in synthesized sounds are local to Bwarp.

## Checks

Run `node --test` for script behavior, format conversion, validation and sharing authorization. Run `node browser-checks.js` and open [the browser checks](http://127.0.0.1:3199/checks) to exercise drawing and archive round trips.

## Included libraries

- [fflate](https://github.com/101arrowz/fflate) handles ZIP archives. See [its license](public/zip-LICENSE.txt).
- [js-md5](https://github.com/emn178/js-md5) provides Scratch asset filenames. See [its license](public/hash-LICENSE.txt).
- [Nunito](https://fontsource.org/fonts/nunito) is used for the wordmark under the [SIL Open Font License](public/Nunito-LICENSE.txt).
- [SVG path data polyfill](https://github.com/jarek-foksa/path-data-polyfill) normalizes curves for the point editor under the [MIT license](public/path-LICENSE.txt).
