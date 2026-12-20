# Bwarp

Bwarp is an independent, Scratch-style block editor with a light blue header, a stage and an in-browser paint editor.

## Run locally

Use Node.js 24.2 or newer. The browser dependencies and licenses are included in `public/`.

```sh
node server.js
```

Open [Bwarp](http://localhost:3000/). The default server listens only on this computer. Set `HOST` and `PORT` to change the address. Local links work on this machine only. A public deployment needs a persistent SQLite volume, HTTPS and `SECURE_COOKIE=1`.

## Create and share

- Start with the green flag. Press Space to try **Looks → Turn color into**. Click its color swatch to change the color.
- Drag **Events → when stop sign clicked** into a script. The red stop button cancels active scripts before running these handlers once. A stop-all block does not dispatch another click.
- Open **Costumes → Edit costume** or **Stage → Edit backdrop** to paint and rename artwork. Select a vector shape to move or recolor it. Drag the lower-right handle to resize it. Bitmap conversion flattens shapes. Switching back places pixels in one image layer. Use Duplicate to keep the original.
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
