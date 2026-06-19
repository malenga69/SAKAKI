#!/usr/bin/env node
// Translate HTML files to English using local server proxy at /api/ai-chat (mode=translate)
// Usage: node tools/translate_html.js

const fs = require('fs');
const path = require('path');
const fetch = (...args) => import('node-fetch').then(m => m.default(...args));
const { JSDOM } = require('jsdom');

const ROOT = path.resolve(__dirname, '..');

function findHtmlFiles(dir){
    const out = [];
    const items = fs.readdirSync(dir);
    for(const it of items){
        const full = path.join(dir, it);
        const stat = fs.statSync(full);
        if(stat.isDirectory()){
            out.push(...findHtmlFiles(full));
        } else if(stat.isFile() && full.endsWith('.html')){
            out.push(full);
        }
    }
    return out;
}

async function translateTexts(texts){
    if(!texts.length) return [];
    const joined = texts.map(t => t.replace(/\n/g, '\\n')).join('\n<<<SEP>>>\n');
    const payload = { message: joined, mode: 'translate' };
    const r = await fetch('http://localhost:5000/api/ai-chat', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(payload) });
    const j = await r.json();
    if(j.error) throw new Error(j.error);
    const reply = (j.reply || '');
    // Split on separator; assume model outputs translations joined similarly
    // Try to split by '<<<SEP>>>' or by newlines if not present
    let parts = [];
    if(reply.includes('<<<SEP>>>')) parts = reply.split('<<<SEP>>>' );
    else parts = reply.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
    // If count mismatch, fallback: return single translation for all
    if(parts.length !== texts.length){
        // attempt simple split by the exact number using '---'
        const fallback = reply.split('\n');
        if(fallback.length === texts.length) parts = fallback;
        else {
            // return original reply for each
            return texts.map(_=> reply);
        }
    }
    return parts.map(p => p.replace(/\\n/g, '\n'));
}

(async function main(){
    console.log('Scanning HTML files...');
    const files = findHtmlFiles(ROOT);
    console.log('Found', files.length, 'HTML files');

    for(const file of files){
        console.log('Processing', path.relative(ROOT, file));
        const src = fs.readFileSync(file, 'utf8');
        const dom = new JSDOM(src);
        const doc = dom.window.document;
        const walker = doc.createTreeWalker(doc.body, dom.window.NodeFilter.SHOW_TEXT, null, false);
        const nodes = [];
        let n;
        while(n = walker.nextNode()){
            const parent = n.parentNode;
            if(!parent) continue;
            const tag = parent.tagName || '';
            if(['SCRIPT','STYLE','NOSCRIPT'].includes(tag)) continue;
            const txt = n.nodeValue.trim();
            if(!txt) continue;
            // skip English-like short tokens (avoid translating nav classnames)
            if(txt.length < 2) continue;
            nodes.push(n);
        }

        // Batch nodes into groups to avoid huge prompts
        const BATCH = 30;
        for(let i=0;i<nodes.length;i+=BATCH){
            const batch = nodes.slice(i,i+BATCH);
            const texts = batch.map(nd => nd.nodeValue.trim());
            try{
                const translations = await translateTexts(texts);
                for(let k=0;k<batch.length;k++){
                    batch[k].nodeValue = translations[k];
                }
                console.log('Translated', texts.length, 'segments');
            }catch(err){
                console.error('Translation error for', file, err.message);
            }
        }

        // write file back
        fs.writeFileSync(file, dom.serialize(), 'utf8');
        console.log('Updated', path.relative(ROOT, file));
    }

    console.log('Done. Review files and commit changes.');
})();
