const fs=require('node:fs'),crypto=require('node:crypto');
const read=f=>fs.readFileSync('src/'+f,'utf8').trim().replace(/\r\n/g,'\n');
fs.writeFileSync('supabase/edge.mjs',require('./supabase/build.cjs'));
fs.writeFileSync('CURRICULUM.md',require('./course-map.cjs'));
const css=['app.css','labs.css','record.css','guides.css','annual.css'].map(read).join('\n');
const documents=['CURRICULUM.md','docs/BMSTU.md','docs/LAB_SETUP.md','docs/SOURCES.md'].map(f=>fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n').trim());
const js="'use strict';\nconst GUIDES="+JSON.stringify(documents)+";\nconst DEFAULT_NAME="+JSON.stringify(process.env.ACADEMY_NAME||'')+";\n"+['content.js','year.js','quarter1.js','quarter2.js','quarter3.js','quarter4.js','engine.js','merge.js','art.js','labs.js','storage.js','ui.js','record.js','guides.js','learn.js','examples.js','seminars.js','annual.js','app.js'].map(read).join('\n;\n');
if(/<\/script/i.test(js))throw Error('Unexpected closing tag');
const hash=crypto.createHash('sha256').update(js).digest('base64');
fs.mkdirSync('dist',{recursive:true});
const html=`<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="academy-server" content="0">
<meta name="theme-color" content="#080f1c">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; img-src data:; connect-src 'self' https://udgmhccvfntfvmtvumhy.supabase.co; base-uri 'none'; form-action 'none'; object-src 'none'">
<title>Cyber Academy 2027</title>
<style>${css}</style></head><body>
<noscript>Для запуска академии включите JavaScript.</noscript>
<aside id="rail"></aside><button id="shade" aria-label="Закрыть меню" data-do="menu"></button>
<div id="frame"><header id="top"></header><div id="notice" role="status"></div><main id="page" tabindex="-1"></main></div>
<dialog id="modal" aria-labelledby="dialogTitle"></dialog>
<script>${js}</script></body></html>`;
fs.writeFileSync('dist/index.html',html);
if(!process.env.ACADEMY_NAME)fs.writeFileSync('docs/index.html',html);
console.log('Built dist/index.html',Buffer.byteLength(html),'bytes');
