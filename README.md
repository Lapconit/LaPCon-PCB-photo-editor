# LaPCon PCB Photo Editor

Mark traces and measurements on a PCB photograph. Each project contains one original photo and editable annotations. Export the annotated board at its original resolution as a PNG.

## Quick start

1. Download the repository ZIP and extract the entire folder.
2. Open index.html in a desktop browser. Chrome or Edge is recommended for choosing the save location.
3. Choose **Open photo or project**, then select an image or an existing .pcbp project.

The editor runs locally with no installer, Python, Node.js, server or network connection. Keep the language and application files beside index.html. The same folder can be served as a static site, including from the root of a GitHub Pages branch.

## At the bench

* Click **Trace** and place vertices along the copper. A short right-click removes the last draft segment. **Finish trace** leaves the trace selected.
* Drag a vertex to move it. Double-click to remove a vertex while at least two remain. Right-click a segment to add a vertex, or an endpoint to continue the same trace.
* Click **Measurement** and a pad, or use a trace vertex's context menu. Enter accepts the label. Shift+Enter starts a new line.
* Drag a label to position the text. Double-click to edit. Right-click for font, size and colors. The leader stays attached to the measurement location.
* Zoom with the wheel and pan by dragging with the right mouse button. Width is measured in original-image pixels. **Match width** uses two clicks across the copper.
* **Save project** keeps the original image and editable annotations in a .pcbp file. **Export PNG** creates a full-resolution picture. Returning to a .pcbp project lets you edit it again.
* Opening a different file with unsaved changes offers **Save**, **Discard changes** and **Cancel**. In a browser using download-only saving, the editor keeps the current project open after handing the file to Downloads because it cannot verify the write. Confirm the downloaded file before switching projects.
* Closing the tab with unsaved work invokes the browser's own prompt where supported. Save your project before closing.

## Translation

English and Polish are included. The editor starts in the browser language when available and offers a language selector. In lang/en.js and lang/pl.js each message has the same key. To add a language, copy en.js, change its language code and native name, translate the message values and preserve placeholders such as {name}. Load the new file alongside the other language scripts in index.html. Local script dictionaries work when opening the editor directly from disk. Browser dialogs use the browser or operating system language.

## Project and contributions

The initial prototype was generated with Google Gemini. The workshop interaction design and subsequent implementation were developed with AI assistance for LaPCon IT. Sample customer photos and repair projects are excluded. To report an issue, include your browser, the steps to reproduce and the expected result. Share a board photo only if you have permission.



\## License



Copyright (C) 2026 LaPCon IT



This program is free software: you can redistribute it and/or modify it under the terms of the \*\*GNU Affero General Public License v3.0 (AGPL-3.0)\*\* as published by the Free Software Foundation. Any modified version distributed or hosted over a network must remain open source under the same license. See `LICENSE` for details.



