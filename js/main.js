(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
    const $ = (s, r = document) => r.querySelector(s);
    const $$ = (s, r = document) => [...r.querySelectorAll(s)];

    /* ---------- Split hero title into letters ---------- */
    $$('.split').forEach(el => {
        const text = el.textContent;
        el.textContent = '';
        [...text].forEach((ch, i) => {
            const s = document.createElement('span');
            s.className = 'ch';
            s.style.setProperty('--i', i);
            s.textContent = ch;
            s.setAttribute('aria-hidden', 'true');
            el.appendChild(s);
        });
    });

    /* ---------- Manifesto: split into words that light up on scroll ---------- */
    const manifesto = $('#manifesto');
    let words = [];
    if (manifesto) {
        const text = manifesto.textContent.trim();
        manifesto.setAttribute('aria-label', text);
        manifesto.textContent = '';
        text.split(/\s+/).forEach((w, i, arr) => {
            const s = document.createElement('span');
            s.className = 'w';
            s.setAttribute('aria-hidden', 'true');
            s.textContent = w;
            manifesto.appendChild(s);
            if (i < arr.length - 1) manifesto.appendChild(document.createTextNode(' '));
        });
        words = $$('.w', manifesto);
    }

    /* ---------- Nav: hide on scroll down, show on scroll up; active link ---------- */
    const nav = $('#nav');
    const links = $$('.nav-links a');
    const spy = new IntersectionObserver(entries => {
        entries.forEach(e => {
            if (e.isIntersecting) links.forEach(a => a.classList.toggle('active', a.hash === '#' + e.target.id));
        });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main section[id]').forEach(s => spy.observe(s));

    /* ---------- Scroll-driven effects (one rAF per frame) ---------- */
    const bandRows = $$('.band-row');
    let lastY = scrollY, ticking = false;
    const onScroll = () => {
        const y = scrollY, vh = innerHeight;
        nav.classList.toggle('hide', y > lastY && y > vh * 0.6);
        lastY = y;

        if (!reduce) {
            bandRows.forEach(row => {
                const r = row.parentElement.getBoundingClientRect();
                if (r.bottom < 0 || r.top > vh) return;
                // Leftward rows start flush left; rightward rows start flush right, so no edge is ever empty.
                const speed = parseFloat(row.dataset.speed);
                const progress = vh - r.top;
                const overflow = row.scrollWidth - innerWidth;
                const base = speed < 0 ? 0 : -overflow;
                const x = Math.min(0, Math.max(-overflow, base + progress * speed));
                row.style.transform = `translate3d(${x}px,0,0)`;
            });
        }

        if (words.length && !reduce) {
            const r = manifesto.getBoundingClientRect();
            const p = Math.min(Math.max((vh * 0.85 - r.top) / (r.height + vh * 0.35), 0), 1);
            const lit = Math.round(p * words.length);
            words.forEach((w, i) => w.classList.toggle('on', i < lit));
        }
        ticking = false;
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
    addEventListener('resize', onScroll);
    onScroll();

    /* ---------- Reveal on enter, staggered among siblings ---------- */
    const reveal = new IntersectionObserver(entries => {
        entries.forEach(e => {
            if (!e.isIntersecting) return;
            const sibs = [...e.target.parentElement.children].filter(c => c.classList.contains('reveal'));
            const i = Math.max(0, sibs.indexOf(e.target));
            e.target.style.setProperty('--rd', `${Math.min(i * 60, 360)}ms`);
            e.target.classList.add('in');
            reveal.unobserve(e.target);
            const count = e.target.querySelector('[data-count]');
            if (count) countUp(count);
        });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    $$('.reveal').forEach(el => reveal.observe(el));

    function countUp(el) {
        const target = +el.dataset.count, suf = el.dataset.suffix || '';
        if (reduce) { el.textContent = target + suf; return; }
        const t0 = performance.now(), dur = 1400;
        const step = now => {
            const p = Math.min((now - t0) / dur, 1);
            el.textContent = Math.round(target * (1 - Math.pow(1 - p, 4))) + suf;
            if (p < 1) requestAnimationFrame(step);
        };
        el.textContent = 0 + suf;
        requestAnimationFrame(step);
    }

    /* ---------- 3D tilt + spotlight on cards (mouse only) ---------- */
    if (fine && !reduce) {
        $$('[data-tilt]').forEach(card => {
            card.addEventListener('pointermove', e => {
                const r = card.getBoundingClientRect();
                const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
                card.style.transition = 'transform 120ms linear';
                card.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 8}deg) rotateY(${(x - 0.5) * 10}deg)`;
                card.style.setProperty('--mx', `${x * 100}%`);
                card.style.setProperty('--my', `${y * 100}%`);
            });
            card.addEventListener('pointerleave', () => {
                card.style.transition = 'transform 600ms cubic-bezier(0.23, 1, 0.32, 1)';
                card.style.transform = '';
            });
        });

        // Magnetic email button
        $$('.magnetic').forEach(btn => {
            btn.addEventListener('pointermove', e => {
                const r = btn.getBoundingClientRect();
                const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
                btn.style.transform = `translate(${dx * 0.15}px, ${dy * 0.3}px)`;
            });
            btn.addEventListener('pointerleave', () => { btn.style.transform = ''; });
        });
    }

    /* ---------- Copy email ---------- */
    const copyBtn = $('#copy-email');
    const copyLabel = copyBtn.querySelector('span');
    let copyTimer;
    const swapLabel = text => {
        copyBtn.classList.add('swap');
        setTimeout(() => { copyLabel.textContent = text; copyBtn.classList.remove('swap'); }, 150);
    };
    copyBtn.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText($('#email').textContent.trim()); swapLabel('Copied ✓'); }
        catch { swapLabel('Copy failed'); }
        clearTimeout(copyTimer);
        copyTimer = setTimeout(() => swapLabel('Copy'), 1800);
    });

    $('#year').textContent = new Date().getFullYear();

    /* =========================================================
       Hero: live "cluster" node graph on canvas
       Nodes drift, connect when close, push away from the cursor,
       and packets travel along the links.
       ========================================================= */
    const canvas = $('#graph');
    const ctx = canvas.getContext('2d');
    const hero = $('.hero');
    const LABELS = ['kubernetes', 'aws', 'terraform', 'argocd', 'go', 'python', 'eks', 'gh-actions', 'helm', 'kubeflow',
                    'prometheus', 'docker', 'istio', 'mlflow', 'grafana', 'flux', 'datadog', 'ansible', 'jenkins', 'pytorch'];
    const COLORS = ['#26d9ff', '#7c5cff', '#ff5ca8', '#ffb547'];
    let W = 0, H = 0, dpr = 1, nodes = [], packets = [], linkDist = 160;
    const mouse = { x: -9999, y: -9999, active: false };

    const makeNode = (x, y, label, i) => ({
        hx: x, hy: y, x, y, vx: 0, vy: 0,
        phase: Math.random() * Math.PI * 2,
        amp: label ? 8 + Math.random() * 12 : 10 + Math.random() * 22,
        r: label ? 4.5 : 1.4 + Math.random() * 1.6,
        label,
        color: COLORS[i % COLORS.length],
    });

    function build() {
        dpr = Math.min(devicePixelRatio || 1, 2);
        W = hero.clientWidth; H = hero.clientHeight;
        canvas.width = W * dpr; canvas.height = H * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        linkDist = Math.max(120, Math.min(190, W / 8));
        const count = Math.round(Math.min(80, Math.max(30, (W * H) / 18000)));
        const small = W < 700;

        // Keep labels off the hero text: collect the text boxes (padded) as no-go zones.
        const hr = hero.getBoundingClientRect();
        const pad = 18;
        const blocked = $$('.eyebrow, .split, .hero-lede, .hero-actions, .nav-inner').map(el => {
            const r = el.getBoundingClientRect();
            return { l: r.left - hr.left - pad, t: r.top - hr.top - pad, r: r.right - hr.left + pad, b: r.bottom - hr.top + pad };
        });
        // A label is a dot plus text to its right (~100px wide), plus room for its drift.
        const hitsText = (x, y) => blocked.some(z => x + 110 > z.l && x - 20 < z.r && y + 20 > z.t && y - 20 < z.b);

        const wanted = Math.min(small ? 6 : LABELS.length, count);
        const minGap = small ? 80 : 120;
        nodes = [];

        // Labeled tool nodes, spread across the whole hero wherever there's free space.
        for (let i = 0; i < wanted; i++) {
            let x, y, ok = false;
            for (let tries = 0; tries < 400 && !ok; tries++) {
                // First half of the labels go on the left half, so both sides get names.
                x = i < wanted / 2 ? W * (0.02 + Math.random() * 0.48) : W * (0.03 + Math.random() * 0.86);
                y = H * (0.1 + Math.random() * 0.82);
                ok = !hitsText(x, y) && !nodes.some(n => Math.hypot(n.hx - x, n.hy - y) < minGap);
            }
            if (!ok) continue;
            nodes.push(makeNode(x, y, LABELS[i], i));
        }
        // Unlabeled background nodes everywhere.
        while (nodes.length < count) {
            nodes.push(makeNode(Math.random() * W, Math.random() * H, null, nodes.length));
        }
        packets = [];
    }

    function spawnPacket() {
        const a = nodes[(Math.random() * nodes.length) | 0];
        let best = null, bd = Infinity;
        for (const b of nodes) {
            if (b === a) continue;
            const d = Math.hypot(a.x - b.x, a.y - b.y);
            if (d < linkDist && d < bd && Math.random() > 0.3) { best = b; bd = d; }
        }
        if (best) packets.push({ a, b: best, t: 0, speed: 0.006 + Math.random() * 0.01, color: a.color });
    }

    function frame(time) {
        const t = time / 1000;
        ctx.clearRect(0, 0, W, H);

        for (const n of nodes) {
            // gentle orbit around home + spring + mouse repulsion
            const tx = n.hx + Math.cos(t * 0.3 + n.phase) * n.amp;
            const ty = n.hy + Math.sin(t * 0.25 + n.phase * 1.3) * n.amp;
            n.vx += (tx - n.x) * 0.012;
            n.vy += (ty - n.y) * 0.012;
            if (mouse.active) {
                const dx = n.x - mouse.x, dy = n.y - mouse.y, d = Math.hypot(dx, dy);
                if (d < 170 && d > 0.1) {
                    const f = (1 - d / 170) * 2.2;
                    n.vx += (dx / d) * f; n.vy += (dy / d) * f;
                }
            }
            n.vx *= 0.86; n.vy *= 0.86;
            n.x += n.vx; n.y += n.vy;
        }

        // links
        ctx.lineWidth = 1;
        for (let i = 0; i < nodes.length; i++) {
            const a = nodes[i];
            for (let j = i + 1; j < nodes.length; j++) {
                const b = nodes[j];
                const dx = a.x - b.x, dy = a.y - b.y;
                const d2 = dx * dx + dy * dy;
                if (d2 > linkDist * linkDist) continue;
                const d = Math.sqrt(d2);
                let alpha = (1 - d / linkDist) * 0.22;
                if (mouse.active) {
                    const mx = (a.x + b.x) / 2 - mouse.x, my = (a.y + b.y) / 2 - mouse.y;
                    const md = Math.hypot(mx, my);
                    if (md < 220) alpha += (1 - md / 220) * 0.45;
                }
                ctx.strokeStyle = `rgba(190, 200, 255, ${alpha})`;
                ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
            }
        }

        // packets
        if (packets.length < 26 && Math.random() < 0.25) spawnPacket();
        packets = packets.filter(p => p.t <= 1);
        for (const p of packets) {
            p.t += p.speed;
            const x = p.a.x + (p.b.x - p.a.x) * p.t, y = p.a.y + (p.b.y - p.a.y) * p.t;
            ctx.fillStyle = p.color;
            ctx.shadowColor = p.color; ctx.shadowBlur = 10;
            ctx.beginPath(); ctx.arc(x, y, 1.8, 0, Math.PI * 2); ctx.fill();
        }
        ctx.shadowBlur = 0;

        // nodes
        for (const n of nodes) {
            if (n.label) {
                const pulse = 1 + Math.sin(t * 2 + n.phase) * 0.25;
                ctx.strokeStyle = n.color; ctx.globalAlpha = 0.35;
                ctx.beginPath(); ctx.arc(n.x, n.y, n.r * 2.6 * pulse, 0, Math.PI * 2); ctx.stroke();
                ctx.globalAlpha = 1;
                ctx.fillStyle = n.color; ctx.shadowColor = n.color; ctx.shadowBlur = 16;
                ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2); ctx.fill();
                ctx.shadowBlur = 0;
                ctx.font = '500 11px "Geist Mono", ui-monospace, monospace';
                ctx.fillStyle = 'rgba(244, 243, 248, .75)';
                ctx.fillText(n.label, n.x + 11, n.y + 4);
            } else {
                ctx.fillStyle = 'rgba(220, 225, 255, .55)';
                ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2); ctx.fill();
            }
        }
    }

    let running = false, rafId = 0, visible = true;
    const loop = time => { frame(time); rafId = requestAnimationFrame(loop); };
    const start = () => { if (!running && visible && !document.hidden) { running = true; rafId = requestAnimationFrame(loop); } };
    const stop = () => { running = false; cancelAnimationFrame(rafId); };

    build();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { build(); if (reduce) frame(0); });
    if (reduce) {
        frame(0);
    } else {
        new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }).observe(hero);
        document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
        start();
    }

    let resizeTimer;
    addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => { build(); if (reduce) frame(0); }, 150);
    });

    hero.addEventListener('pointermove', e => {
        const r = canvas.getBoundingClientRect();
        mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; mouse.active = true;
    });
    hero.addEventListener('pointerleave', () => { mouse.active = false; });
})();
