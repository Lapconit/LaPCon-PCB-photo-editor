/*
 * LaPCon PCB Photo Editor
 * Copyright (C) 2026 LaPCon IT
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

'use strict';
const q = id => document.getElementById(id);
const canvas = q('board'), ctx = canvas.getContext('2d');

let image, source, title = '', items = [], draft, selected = -1, point = -1;
let mode = 'select', inserting = false, hidden = false, dirty = false, busy = false, space = false;
let zoom = 1, ox = 0, oy = 0, hover, drag, pendingNote;
const rightDragThreshold = 5;
const modes = [...document.querySelectorAll('[data-mode]')];
const current = () => items[selected];
const lineWidth = () => Math.max(1, Math.min(150, Number(q('width').value) || 18));
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);

function decode(url) {
  return new Promise((resolve,reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(t('decode')));
    img.src = url;
  });
}
function fit() {
  if (!image) return;
  zoom = Math.min(canvas.clientWidth/image.naturalWidth, canvas.clientHeight/image.naturalHeight) * .97;
  ox = (canvas.clientWidth-image.naturalWidth*zoom)/2;
  oy = (canvas.clientHeight-image.naturalHeight*zoom)/2;
  draw();
}
function resize() {
  canvas.width = Math.round(canvas.clientWidth*devicePixelRatio);
  canvas.height = Math.round(canvas.clientHeight*devicePixelRatio);
  draw();
}
function noteLayout(g,item) {
  const size = item.fontSize ?? 49;
  const rows = item.text.split('\n');
  const lineHeight = Math.round(size*1.2);
  const padding = Math.round(size*.35);
  const top = Math.floor(padding/2);
  g.font = 'bold '+size+'px '+(item.family || 'system-ui');
  const width = Math.max(...rows.map(row => g.measureText(row).width))+2*padding;
  return {rows,lineHeight,padding,top,width,labelHeight:rows.length*lineHeight+padding};
}
function scene(g, exporting) {
  g.drawImage(image,0,0);
  if (hidden && !exporting) return;
  const visible = draft && !exporting ? [...items,draft] : items;
  visible.forEach((item,index) => {
    if (draft && extension && !exporting && index === extension.index) return;
    g.save();
    g.strokeStyle = g.fillStyle = item.color;
    if (item.type === 'trace') {
      g.globalAlpha = .66;
      g.lineWidth = item.width;
      g.lineJoin = g.lineCap = 'round';
      g.beginPath();
      item.points.forEach((p,i) => i ? g.lineTo(p.x,p.y) : g.moveTo(p.x,p.y));
      if (item === draft && hover) g.lineTo(hover.x,hover.y);
      g.stroke();
      if (!exporting && (index === selected || item === draft)) {
        g.globalAlpha = 1;
        item.points.forEach((p,i) => {
          g.fillStyle = i === point && item !== draft ? item.color : '#fff';
          g.strokeStyle = '#17241e';
          g.lineWidth = 1.5/zoom;
          g.beginPath();
          g.arc(p.x,p.y,5/zoom,0,Math.PI*2);
          g.fill();
          g.stroke();
        });
      }
    } else {
      const {rows,lineHeight,padding,top,width,labelHeight} = noteLayout(g,item);
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(item.anchor.x,item.anchor.y);
      g.lineTo(
        Math.max(item.label.x,Math.min(item.label.x+width,item.anchor.x)),
        Math.max(item.label.y,Math.min(item.label.y+labelHeight,item.anchor.y))
      );
      g.stroke();
      g.fillStyle = item.background || '#111b17';
      g.fillRect(item.label.x,item.label.y,width,labelHeight);
      if (!exporting && index === selected) g.strokeRect(item.label.x,item.label.y,width,labelHeight);
      g.fillStyle = item.ink || item.color;
      g.textBaseline = 'top';
      rows.forEach((row,i) => g.fillText(row,item.label.x+padding,item.label.y+top+i*lineHeight));
    }
    g.restore();
  });
}
function draw() {
  q('emptyOpen').hidden = Boolean(image);
  q('save').disabled = q('png').disabled = !image;
  document.querySelector('nav').inert = !image || busy;
  ctx.setTransform(1,0,0,1,0,0);
  ctx.clearRect(0,0,canvas.width,canvas.height);
  if (image) {
    const ratio = devicePixelRatio;
    ctx.setTransform(zoom*ratio,0,0,zoom*ratio,ox*ratio,oy*ratio);
    scene(ctx,false);
    if (measureEdges?.length && hover) {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2/zoom; ctx.beginPath();
      ctx.moveTo(measureEdges[0].x,measureEdges[0].y);
      ctx.lineTo(hover.x,hover.y); ctx.stroke();
    }
  }
  const item = current();
  modes.forEach(button => button.setAttribute('aria-pressed',String(button.dataset.mode === mode)));
  q('finish').disabled = !draft;
  q('drawHint').hidden = !draft || !!measureEdges;
  q('insert').disabled = item?.type !== 'trace';
  q('insert').setAttribute('aria-pressed',String(inserting));
  q('remove').disabled = item?.type !== 'trace' || point < 0 || item.points.length <= 2;
  q('erase').disabled = !item;
  q('edit').disabled = item?.type !== 'note';
  q('hide').setAttribute('aria-pressed',String(hidden));
  q('hide').textContent = hidden ? t('show') : t('hide');
  q('hint').textContent = inserting ? t('chooseSegment') : mode === 'trace' ? t('drawing') : mode === 'note' ? t('pickPad') : t('selectHint');
  q('measure').setAttribute('aria-pressed',String(!!measureEdges));
  if (!image) q('hint').textContent = '';
  if (measureEdges) q('hint').textContent = measureEdges.length ? t('secondEdge') : t('firstEdge');
  q('sampleWidth').setAttribute('stroke',q('color').value);
  q('sampleWidth').setAttribute('stroke-width',lineWidth()*zoom);
  q('info').textContent = !image ? '' : title + ' · ' + Math.round(zoom*100) + '% ' + (dirty || draft ? t('dirty') : '');
}
function finish() {
  if (draft && extension) {
    if (extension.fromStart) draft.points.reverse();
    items[extension.index] = draft;
    if (draft.points.length !== extension.length) dirty = true;
  } else if (draft?.points.length > 1) { items.push(draft); dirty = true; }
  extension = null;
  draft = undefined;
  mode = "select";
}
function finishAndSelect() {
  const completedIndex = extension?.index ?? items.length;
  const complete = draft?.points.length > 1;
  finish();
  if (complete) select(completedIndex);
  draw();
}
function setMode(next) {
  measureEdges = null;
  finish();
  mode = next;
  selected = point = -1;
  inserting = false;
  if (mode !== 'select') hidden = false;
  draw();
}
function select(index) {
  selected = index;
  point = -1;
  const item = current();
  if (item) {
    q('color').value = item.color;
    if (item.type === 'trace') q('width').value = item.width;
  }
}
function coords(event) {
  const rect = canvas.getBoundingClientRect();
  return {x:event.clientX-rect.left,y:event.clientY-rect.top};
}
function world(p) { return {x:(p.x-ox)/zoom,y:(p.y-oy)/zoom}; }
function nearest(item,p) {
  let best = {distance:Infinity};
  item.points.slice(1).forEach((b,i) => {
    const a = item.points[i], dx = b.x-a.x, dy = b.y-a.y;
    const t = Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy || 1)));
    const on = {x:a.x+t*dx,y:a.y+t*dy};
    const d = distance(on,p);
    if (d < best.distance) best = {distance:d,position:on,index:i+1};
  });
  return best;
}
function noteHit(item,p) {
  const {width,labelHeight} = noteLayout(ctx,item);
  return p.x >= item.label.x && p.x <= item.label.x+width && p.y >= item.label.y && p.y <= item.label.y+labelHeight;
}
function editNote(item,anchor) {
  pendingNote = {item,anchor};
  q('noteDialog').returnValue = '';
  q('noteText').value = item?.text || '';
  q('noteDialog').showModal();
  q('noteText').focus();
}
q('noteText').onkeydown = event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    if (q('noteText').value.trim()) q('noteDialog').close('ok');
  }
};
q('noteDialog').addEventListener('close', () => {
  mode = 'select';
  draw();
  const text = q('noteText').value.trim();
  if (q('noteDialog').returnValue !== 'ok' || !text) return;
  const {item,anchor} = pendingNote;
  if (item) item.text = text;
  else items.push({type:'note',anchor,label:{x:anchor.x+65,y:Math.max(0,anchor.y-85)},text,color:q('color').value});
  dirty = true;
  draw();
});
const tip = q('gestureHint'), action = q('gestureAction');
let measureEdges = null;
let extension = null;
q('measure').onclick = () => {
  measureEdges = measureEdges ? null : [];
  hidden = false;
  draw();
};
for (const [id,key] of [['ink','ink'],['paper','background']]) {
  q(id).oninput = () => {
    if (current()?.type !== 'note') return;
    current()[key] = q(id).value;
    dirty = true;
    draw();
  };
}
q('family').onchange = () => {
  if (current()?.type !== 'note') return;
  current().family = q('family').value;
  dirty = true;
  draw();
};
q('fontSize').oninput = () => {
  const size = q('fontSize').valueAsNumber;
  if (current()?.type !== 'note' || !Number.isInteger(size) || size < 1 || size > 999) return;
  current().fontSize = size;
  dirty = true;
  draw();
};
q('fontSize').onblur = () => { q('fontSize').value = current()?.fontSize ?? 49; };
function dismiss() { tip.hidden = q('traceMenu').hidden = q('palette').hidden = true; }
function vertexAt(item,p) {
  return item?.type === 'trace' ? item.points.findIndex(v => distance(v,p)*zoom <= 8) : -1;
}
function traceAt(p) {
  return items.findLastIndex(item => item.type === 'trace'
    ? nearest(item,p).distance <= Math.max(item.width/2,8/zoom)
    : noteHit(item,p) || distance(item.anchor,p) <= Math.max(35,8/zoom));
}
function place(element,event) {
  element.hidden = false;
  element.style.left = Math.max(0,Math.min(innerWidth-element.offsetWidth,event.clientX+12))+'px';
  element.style.top = Math.max(0,Math.min(innerHeight-element.offsetHeight,event.clientY+16))+'px';
}
let handledRightGesture = false;
function contextAction(event,p) {
  const index = traceAt(p), item = items[index];
  if (item?.type === 'note') {
    select(index);
    q('ink').value = item.ink || item.color;
    q('paper').value = item.background || '#111b17';
    q('family').value = item.family || 'system-ui';
    q('fontSize').value = item.fontSize ?? 49;
    place(q('palette'),event);
    return;
  }
  if (item?.type !== 'trace') return;
  const vertex = vertexAt(item,p);
  const segment = nearest(item,p);
  select(index);
  mode = 'select';
  action.textContent = vertex >= 0 ? t('addNote') : t('addPoint');
  action.onclick = () => {
    dismiss();
    if (vertex >= 0) editNote(null,{...item.points[vertex]});
    else {
      item.points.splice(segment.index,0,segment.position);
      point = segment.index;
      dirty = true;
    }
    draw();
  };
  const resume = q('resume');
  resume.hidden = vertex !== 0 && vertex !== item.points.length-1;
  resume.onclick = () => {
    dismiss();
    extension = {index, fromStart:vertex===0, length:item.points.length};
    draft = structuredClone(item);
    if (extension.fromStart) draft.points.reverse();
    hover = draft.points.at(-1);
    mode = 'trace';
    selected = point = -1;
    draw();
  };
  place(q('traceMenu'),event);
}
document.addEventListener('pointerdown',event => { if(!q('traceMenu').contains(event.target) && !q('palette').contains(event.target)) dismiss(); });
document.addEventListener('keydown',event => { if(event.key === 'Escape') dismiss(); });
canvas.onpointerleave = () => { tip.hidden = true; };
canvas.onpointerdown = event => {
  if (!image || busy) return;
  const screen = coords(event), p = world(screen);
  if (event.button === 2) {
    handledRightGesture = false;
    event.preventDefault();
    drag = {right:true, start:screen, x:screen.x-ox, y:screen.y-oy};
    canvas.setPointerCapture(event.pointerId);
    return;
  }
  if (event.button === 1 || (event.button === 0 && space)) {
    event.preventDefault();
    drag = {pan:true,x:screen.x-ox,y:screen.y-oy};
    canvas.setPointerCapture(event.pointerId);
    return;
  }
  if (event.button !== 0 || hidden) return;
  if (measureEdges) {
    if (p.x<0 || p.y<0 || p.x>=image.naturalWidth || p.y>=image.naturalHeight) return;
    measureEdges.push(p);
    if (measureEdges.length === 2) {
      q('width').value = Math.round(distance(...measureEdges));
      q('width').value = lineWidth();
      q('width').oninput();
      measureEdges = null;
    }
    draw();
    return;
  }
  const hitIndex = draft ? -1 : items.findLastIndex(v => v.type === 'trace' ? nearest(v,p).distance <= Math.max(v.width/2,8/zoom) : noteHit(v,p) || distance(v.anchor,p) <= Math.max(35,8/zoom));
  if (hitIndex >= 0 && !draft) mode = 'select';
  if (mode !== 'select' && (p.x < 0 || p.y < 0 || p.x >= image.naturalWidth || p.y >= image.naturalHeight)) return;
  if (mode === 'trace') {
    if (!draft) draft = {type:'trace',color:q('color').value,width:lineWidth(),points:[]};
    draft.points.push(p);
    hover = p;
  } else if (mode === 'note') editNote(null,p);
  else if (inserting) {
    const hit = nearest(current(),p);
    if (hit.distance*zoom <= 12) {
      current().points.splice(hit.index,0,hit.position);
      point = hit.index;
      inserting = false;
      dirty = true;
    }
  } else {
    const item = current();
    point = item?.type === 'trace' ? item.points.findIndex(v => distance(v,p)*zoom <= 10) : -1;
    if (point >= 0) drag = {target:item.points[point], start:p};
    else {
      select(hitIndex);
      if (current()?.type === 'note' && noteHit(current(),p)) drag = {target:current().label,start:p};
    }
    if (drag) canvas.setPointerCapture(event.pointerId);
  }
  draw();
};
canvas.ondblclick = event => {
  const item = current();
  const vertex = vertexAt(item,world(coords(event)));
  if (!draft && !hidden && vertex >= 0 && item.points.length > 2) {
    item.points.splice(vertex,1);
    point = -1;
    dirty = true;
    draw();
    return;
  }
  if (event.button === 0 && !hidden && mode === 'select' && current()?.type === 'note' && noteHit(current(),world(coords(event)))) editNote(current());
};
canvas.onpointermove = event => {
  if (!image) return;
  const screen = coords(event);
  if (drag?.right && distance(screen,drag.start) >= rightDragThreshold) drag.pan = true;
  if (drag?.pan) { ox = screen.x-drag.x; oy = screen.y-drag.y; }
  hover = world(screen);
  if (drag?.target) {
    drag.target.x += hover.x-drag.start.x;
    drag.target.y += hover.y-drag.start.y;
    drag.start = hover;
    dirty = true;
  }
  tip.hidden = true;
  if (!drag && !draft && !hidden && q('traceMenu').hidden) {
    const index = traceAt(hover), item = items[index];
    if (item?.type === 'trace') {
      const v = vertexAt(item,hover);
      tip.textContent = v >= 0 && index === selected
        ? (item.points.length > 2 ? t('dragDelete') : t('drag'))
        : v >= 0 ? t('vertices') : t('segment');
      if (v === 0 || v === item.points.length-1) tip.textContent += t('continueHint');
      place(tip,event);
    } else if (item?.type === 'note') {
      tip.textContent = noteHit(item,hover) ? t('labelHint') : t('anchorHint');
      place(tip,event);
    }
  }
  if (drag || draft || measureEdges) draw();
};
canvas.onpointerup = event => {
  if (event.button !== 2 || !drag?.right) return;
  handledRightGesture = !drag.contextSeen;
  setTimeout(() => { handledRightGesture = false; },0);
  const screen = coords(event);
  if (drag.pan || distance(screen,drag.start) >= rightDragThreshold) {
    ox = screen.x-drag.x;
    oy = screen.y-drag.y;
  } else if (measureEdges) {
    measureEdges = null;
  } else if (draft) {
    if (!extension || draft.points.length > extension.length) draft.points.pop();
    if (!draft.points.length) draft = undefined;
  } else if (!hidden) contextAction(event,world(screen));
  hover = world(screen);
  draw();
};
canvas.onlostpointercapture = () => { drag = null; };
canvas.oncontextmenu = event => {
  event.preventDefault();
  if (drag?.right) { drag.contextSeen = true; return; }
  if (!handledRightGesture && image && !busy && !hidden && !draft && !measureEdges) {
    dismiss();
    contextAction(event,world(coords(event)));
    draw();
  }
  handledRightGesture = false;
};
canvas.addEventListener('wheel',event => {
  dismiss();
  if (!image) return;
  event.preventDefault();
  const screen = coords(event), p = world(screen);
  zoom = Math.max(.025,Math.min(12,zoom*Math.exp(-event.deltaY*.0015)));
  ox = screen.x-p.x*zoom;
  oy = screen.y-p.y*zoom;
  draw();
},{passive:false});
window.addEventListener('keydown',event => {
  if (event.target.matches('input,textarea,button') || q('noteDialog').open) return;
  if (event.code === 'Space') { event.preventDefault(); space = true; }
  if (event.key === 'Escape') { draft = undefined; setMode('select'); }
  if (event.key === 'Enter' && draft) finishAndSelect();
});
window.addEventListener('keyup',event => { if (event.code === 'Space') space = false; });
window.addEventListener('blur',() => { space = false; });
window.addEventListener('beforeunload',event => { if (dirty || draft) { event.preventDefault(); event.returnValue = ''; } });
modes.forEach(button => button.onclick = () => setMode(button.dataset.mode));
q('finish').onclick = finishAndSelect;
q('insert').onclick = () => { inserting = !inserting; hidden = false; draw(); };
q('remove').onclick = () => { current().points.splice(point,1); point = -1; dirty = true; draw(); };
q('erase').onclick = () => { items.splice(selected,1); select(-1); inserting = false; dirty = true; draw(); };
q('edit').onclick = () => editNote(current());
q('hide').onclick = () => { hidden = !hidden; draw(); };
q('fit').onclick = fit;
q('color').oninput = () => { if (draft || current()) { (draft || current()).color = q('color').value; dirty = true; draw(); } };
q('width').oninput = () => { const item = draft || current(); if (item?.type === 'trace') { item.width = lineWidth(); dirty = true; } draw(); };

function download(blob,name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href),30000);
}
const projectType = {get description(){return t('project')},accept:{'application/json':['.pcbp']}};
const pngType = {get description(){return t('png')},accept:{'image/png':['.png']}};
let projectHandle;
let awaitingSwitchDecision = false;
async function saveFile(isProject) {
  if (!image || busy) return;
  const name = title+(isProject ? '.pcbp' : '.png');
  busy = true;
  document.querySelector('nav').inert = true;
  try {
    let handle;
    if (typeof window.showSaveFilePicker === 'function') {
      handle = await window.showSaveFilePicker({id:'pcb-editor',suggestedName:name,
        ...(projectHandle ? {startIn:projectHandle} : {}), types:[isProject ? projectType : pngType]});
    } else if (!confirm(t('downloadAsk',{name}))) return;
    let savedItems = items;
    if (isProject && draft?.points.length > 1) {
      savedItems = items.slice();
      const trace = structuredClone(draft);
      if (extension) {
        if (extension.fromStart) trace.points.reverse();
        savedItems[extension.index] = trace;
      } else savedItems.push(trace);
    }
    if (!isProject) { finish(); draw(); }
    let blob;
    if (isProject) blob = new Blob([JSON.stringify({format:'pcb-photo',version:1,title,source,items:savedItems})],{type:'application/json'});
    else {
      const out = document.createElement('canvas');
      out.width=image.naturalWidth;
      out.height=image.naturalHeight;
      scene(out.getContext('2d'),true);
      blob=await new Promise(resolve=>out.toBlob(resolve,'image/png'));
      if (!blob) throw Error(t('pngError'));
    }
    if (handle) {
      const writer=await handle.createWritable();
      await writer.write(blob);
      await writer.close();
      if (isProject) {finish(); projectHandle=handle; dirty=false;}
      q('fileStatus').textContent=t('saved',{name:handle.name});
    } else {
      download(blob,name);
      q('fileStatus').textContent=t('download',{name});
    }
    draw();
    return Boolean(handle);
  } catch(error) {
    if (error.name !== 'AbortError') alert(t('saveError',{error:error.message}));
  } finally {busy=false; document.querySelector('nav').inert=false;}
}
q('save').onclick=()=>saveFile(true);
q('png').onclick=()=>saveFile(false);
function validPoint(p) { return p && Number.isFinite(p.x) && Number.isFinite(p.y); }
function validItem(item) {
  return item && typeof item.color === 'string' && /^#[\da-f]{6}$/i.test(item.color) &&
    (item.type === 'trace' ? Array.isArray(item.points) && item.points.length >= 2 && item.points.every(validPoint) &&
      Number.isFinite(item.width) && item.width >= 1 && item.width <= 150 :
      item.type === 'note' && (item.family === undefined || [...q('family').options].some(option=>option.value===item.family)) && (item.fontSize === undefined || (Number.isInteger(item.fontSize) && item.fontSize >= 1 && item.fontSize <= 999)) && validPoint(item.anchor) && validPoint(item.label) &&
      typeof item.text === 'string' && item.text.length > 0 && item.text.length <= 1000);
}
function readPhoto(file) {
  return new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error(t('readError')));
    reader.readAsDataURL(file);
  });
}
q('open').onclick = async () => {
  if (busy) return;
  if (!window.showOpenFilePicker) {q('file').click();return;}
  try {
    const [handle]=await window.showOpenFilePicker({id:'pcb-editor',...(projectHandle ? {startIn:projectHandle} : {}),
      types:[{description:t('files'),accept:{'application/json':['.pcbp'],'image/*':['.png','.jpg','.jpeg','.webp','.bmp','.gif']}}]});
    await openFile(await handle.getFile(),handle);
  } catch(error) {if(error.name!=='AbortError') q('file').click();}
};
q('file').onchange = async event => {
  const file = event.target.files[0];
  event.target.value = '';
  await openFile(file);
};
async function openFile(file,handle) {
  if (!file || busy || awaitingSwitchDecision) return;
  if (dirty || draft) {
    const dialog = q('switchDialog');
    if (dialog.open) return;
    q('switchTitle').textContent = t('confirmOpen',{title,name:file.name});
    dialog.returnValue = 'cancel';
    const decision = new Promise(resolve => dialog.addEventListener('close',()=>resolve(dialog.returnValue),{once:true}));
    dialog.showModal();
    awaitingSwitchDecision = true;
    const choice = await decision;
    awaitingSwitchDecision = false;
    if (choice !== 'discard' && (choice !== 'save' || !await saveFile(true))) return;
  }
  busy = true;
  try {
    let next;
    if (/\.pcbp$/i.test(file.name)) {
      next = JSON.parse(await file.text());
      if (next?.format !== 'pcb-photo' || next.version !== 1 || typeof next.title !== 'string' ||
          typeof next.source !== 'string' || !/^data:image\/[\w.+-]+;base64,/i.test(next.source) ||
          !Array.isArray(next.items) || !next.items.every(validItem)) throw new Error(t('badProject'));
    } else {
      next = {title:file.name.replace(/\.[^.]+$/,''),source:await readPhoto(file),items:[]};
      if (!/^data:image\/[\w.+-]+;base64,/i.test(next.source)) throw new Error(t('badPhoto'));
    }
    const loaded = await decode(next.source);
    projectHandle = /\.pcbp$/i.test(file.name) ? handle : undefined;
    q('fileStatus').textContent=t('opened',{name:file.name});
    image = loaded;
    ({title,source,items} = next);
    draft = undefined;
    dirty = hidden = false;
    setMode('select');
    fit();
  } catch (error) { alert(error.message); }
  finally { busy = false; draw(); }
};
new ResizeObserver(resize).observe(canvas);

q('emptyOpen').onclick = () => q('open').click();
q('language').onchange = () => { setLanguage(q('language').value); dismiss(); q('fileStatus').textContent=''; draw(); };
draw();
