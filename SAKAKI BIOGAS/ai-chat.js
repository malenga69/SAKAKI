// Online AI chat client — forwards questions to server proxy at /api/ai-chat
(function(){
    // Runtime text sanitization to correct common mojibake sequences
    function sanitizePage() {
        const map = {
            'ðŸŽ¨':'🎨','ðŸ„':'🐄','ðŸ”¥':'🔥','ðŸŒ±':'🌱','ðŸ›¡ï¸':'⚠️','ðŸ¤':'🤝',
            'â†':'←','â‹®':'☰','â€¢':'•','Â©':'©','Â':'' , 'ï¸':''
        };

        function replaceText(n){
            try{
                let txt = n.nodeValue;
                for(const k in map){ if(txt.includes(k)) txt = txt.split(k).join(map[k]); }
                if(txt !== n.nodeValue) n.nodeValue = txt;
            }catch(e){}
        }

        function walker(root){
            const treeWalker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
            let node;
            while(node = treeWalker.nextNode()){
                const parent = node.parentNode;
                if(parent && (parent.tagName==='SCRIPT' || parent.tagName==='STYLE' || parent.isContentEditable)) continue;
                replaceText(node);
            }
        }

        walker(document.body);
    }

    function buildUI(){
        // try to fix mojibake in existing page text
        try{ sanitizePage(); } catch(e){}
        const style = document.createElement('style');
        style.textContent = `
            .ai-chat-wrapper{position:fixed;right:6px;bottom:90px;display:flex;flex-direction:column;align-items:center;gap:6px;z-index:9999}
            .ai-chat-btn{background:#059669;color:#fff;border-radius:999px;padding:12px 16px;border:none;box-shadow:0 6px 18px rgba(0,0,0,.12);cursor:pointer}
            .ai-chat-label{font-size:0.75rem;color:#065f46;background:rgba(255,255,255,.95);padding:4px 8px;border-radius:999px;box-shadow:0 4px 12px rgba(0,0,0,.08);font-weight:600}
            .ai-chat-status{display:flex;align-items:center;gap:6px;font-size:0.75rem;color:#065f46;background:rgba(255,255,255,.95);padding:4px 8px;border-radius:999px;box-shadow:0 4px 12px rgba(0,0,0,.08);}
            .ai-chat-status-dot{width:8px;height:8px;border-radius:50%;background:#22c55e;display:inline-block}
            .ai-chat-status-dot.offline{background:#ef4444}
            .ai-chat-panel{position:fixed;right:6px;bottom:138px;width:340px;max-width:calc(100% - 36px);background:#fff;border-radius:12px;box-shadow:0 10px 30px rgba(2,6,23,.2);z-index:9999;overflow:hidden;font-family:Inter,system-ui,Arial}
            .ai-chat-header{background:#10b981;color:#fff;padding:12px 14px;font-weight:600}
            .ai-chat-body{padding:12px;max-height:280px;overflow:auto}
            .ai-chat-input{display:flex;border-top:1px solid #eee}
            .ai-chat-input input{flex:1;padding:10px;border:none}
            .ai-chat-input button{background:#065f46;color:#fff;border:none;padding:10px 12px;cursor:pointer}
            .ai-chat-msg{margin-bottom:10px}
            .ai-chat-msg .who{font-weight:600;margin-bottom:4px}
            .ai-chat-msg .txt{background:#f3f4f6;padding:8px;border-radius:8px}
        `;
        document.head.appendChild(style);

        const wrapper = document.createElement('div'); wrapper.className='ai-chat-wrapper';
        const btn = document.createElement('button'); btn.className='ai-chat-btn'; btn.textContent='Ask Biogas AI';
        const label = document.createElement('div'); label.className='ai-chat-label'; label.textContent='Chat AI';
        const status = document.createElement('div'); status.className='ai-chat-status'; status.innerHTML = '<span class="ai-chat-status-dot offline"></span>AI offline';
        wrapper.appendChild(btn);
        wrapper.appendChild(label);
        wrapper.appendChild(status);
        document.body.appendChild(wrapper);

        const panel = document.createElement('div'); panel.className='ai-chat-panel hidden';
        panel.innerHTML = '<div class="ai-chat-header">Biogas Assistant</div><div class="ai-chat-body" id="aiChatBody"><div class="ai-chat-msg"><div class="who">Tip</div><div class="txt">Ask me anything about biogas: what it is, how it is produced, safety, or troubleshooting.</div></div></div><div class="ai-chat-input"><input id="aiChatInput" placeholder="Type your question..." aria-label="Ask Biogas AI"/><button id="aiChatSend">Send</button></div>';
        document.body.appendChild(panel);

        function open(){ panel.classList.remove('hidden'); }
        function close(){ panel.classList.add('hidden'); }

        btn.addEventListener('click', ()=>{ if(panel.classList.contains('hidden')) open(); else close(); });

        const body = panel.querySelector('#aiChatBody');
        const input = panel.querySelector('#aiChatInput');
        const send = panel.querySelector('#aiChatSend');

        function appendMsg(who, txt){ const m = document.createElement('div'); m.className='ai-chat-msg'; m.innerHTML = `<div class="who">${who}</div><div class="txt">${txt}</div>`; body.appendChild(m); body.scrollTop = body.scrollHeight; }

        const apiUrl = window.location.protocol === 'file:' ? 'http://localhost:5000/api/ai-chat' : '/api/ai-chat';

        async function askServer(q){
            appendMsg('You', q);
            const loading = document.createElement('div'); loading.className='ai-chat-msg'; loading.id='aiLoading'; loading.innerHTML = `<div class="who">AI</div><div class="txt">Thinking…</div>`; body.appendChild(loading); body.scrollTop = body.scrollHeight;
            try{
                const r = await fetch(apiUrl, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ message: q }) });
                const j = await r.json().catch(() => null);
                if (!r.ok) {
                    const errorText = (j && (j.error || j.message || j.details)) ? (j.error || j.message || j.details) : `Server error ${r.status}`;
                    throw new Error(errorText);
                }
                const reply = (j && j.reply) ? j.reply : 'No answer from AI.';
                const l = document.getElementById('aiLoading'); if(l) l.remove(); appendMsg('AI', reply);
            }catch(err){ const l = document.getElementById('aiLoading'); if(l) l.remove(); const message = err.message.includes('Failed to fetch') ? 'Cannot reach AI server. Start the local server at http://localhost:5000.' : err.message; appendMsg('AI', `AI error: ${message}`); console.error(err); }
        }

async function updateStatus(){
            try{
                const statusUrl = window.location.protocol === 'file:' ? 'http://localhost:5000/api/ai-chat-status' : '/api/ai-chat-status';
                const r = await fetch(statusUrl, { method:'GET' });
                if (!r.ok) throw new Error(`status ${r.status}`);
                status.innerHTML = '<span class="ai-chat-status-dot"></span>AI online';
                status.querySelector('.ai-chat-status-dot').classList.remove('offline');
            }catch(err){
                status.innerHTML = '<span class="ai-chat-status-dot offline"></span>AI offline';
            }
        }

        updateStatus();
        setInterval(updateStatus, 15000);
        send.addEventListener('click', ()=>{ const q = input.value.trim(); if(!q) return; askServer(q); input.value=''; input.focus(); });
        input.addEventListener('keydown', (e)=>{ if(e.key==='Enter'){ send.click(); e.preventDefault(); } });
    }

    if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildUI); else buildUI();
})();
