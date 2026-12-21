// MediCare 3D Interactive Three.js Medical Bot & Arabic Symptom Chatbot
(function () {
  function initThreeBot(canvas) {
    if (!canvas || typeof THREE === 'undefined') return null;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
    } catch (e) {
      return null;
    }

    const size = 124;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(size, size, false);
    renderer.outputEncoding = THREE.sRGBEncoding;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camera.position.set(0, 0.15, 6.2);

    // Lightweight 2-light setup (fast on integrated GPUs)
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xb8d4d2, 1.15);
    hemiLight.position.set(0, 5, 2);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 0.9);
    keyLight.position.set(3.2, 4.5, 4.5);
    scene.add(keyLight);

    // Materials
    const whiteGloss = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.24,
      metalness: 0.08
    });
    const softGrey = new THREE.MeshStandardMaterial({
      color: 0xdbe4f0,
      roughness: 0.34,
      metalness: 0.1
    });
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0x1a173b,
      roughness: 0.12,
      metalness: 0.22,
      emissive: 0x110e2d,
      emissiveIntensity: 0.35
    });
    const cyanGlowMat = new THREE.MeshBasicMaterial({
      color: 0x4df5ff
    });
    const neckGlowMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8
    });
    const darkSocketMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.4,
      metalness: 0.15
    });

    // Root Bot Group
    const botRoot = new THREE.Group();
    scene.add(botRoot);

    // ==================== HEAD (Optimized Low-Poly Geometry) ====================
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.72, 0);
    botRoot.add(headGroup);

    const helmetGeo = new THREE.SphereGeometry(0.86, 20, 16);
    const helmet = new THREE.Mesh(helmetGeo, whiteGloss);
    helmet.scale.set(1.14, 0.92, 0.94);
    headGroup.add(helmet);

    const earGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.1, 14);
    const leftEar = new THREE.Mesh(earGeo, softGrey);
    leftEar.rotation.z = Math.PI / 2;
    leftEar.position.set(-0.96, 0.0, -0.02);
    headGroup.add(leftEar);

    const rightEar = new THREE.Mesh(earGeo, softGrey);
    rightEar.rotation.z = Math.PI / 2;
    rightEar.position.set(0.96, 0.0, -0.02);
    headGroup.add(rightEar);

    const visorGeo = new THREE.SphereGeometry(0.75, 20, 14);
    const visor = new THREE.Mesh(visorGeo, visorMat);
    visor.scale.set(1.06, 0.74, 0.56);
    visor.position.set(0, -0.02, 0.43);
    headGroup.add(visor);

    const sheenGeo = new THREE.CircleGeometry(0.18, 12);
    const sheenMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18 });
    const sheen = new THREE.Mesh(sheenGeo, sheenMat);
    sheen.scale.set(1.5, 0.6, 1);
    sheen.rotation.z = 0.32;
    sheen.position.set(-0.38, 0.26, 0.81);
    headGroup.add(sheen);

    const eyeGeo = new THREE.SphereGeometry(0.165, 14, 12);
    const leftEye = new THREE.Mesh(eyeGeo, cyanGlowMat);
    leftEye.scale.set(1.0, 1.04, 0.35);
    leftEye.position.set(-0.30, 0.06, 0.84);
    headGroup.add(leftEye);

    const rightEye = new THREE.Mesh(eyeGeo, cyanGlowMat);
    rightEye.scale.set(1.0, 1.04, 0.35);
    rightEye.position.set(0.30, 0.06, 0.84);
    headGroup.add(rightEye);

    const smileGeo = new THREE.CircleGeometry(0.165, 14, Math.PI, Math.PI);
    const smileMat = new THREE.MeshBasicMaterial({ color: 0x4df5ff, side: THREE.DoubleSide });
    const smile = new THREE.Mesh(smileGeo, smileMat);
    smile.scale.set(1.15, 0.85, 1);
    smile.position.set(0, -0.21, 0.85);
    headGroup.add(smile);

    // ==================== GLOWING NECK ====================
    const neckCore = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.24, 14), darkSocketMat);
    neckCore.position.set(0, -0.04, 0);
    botRoot.add(neckCore);

    const neckRing = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.055, 10, 20), neckGlowMat);
    neckRing.rotation.x = Math.PI / 2;
    neckRing.position.set(0, -0.08, 0.04);
    botRoot.add(neckRing);

    // ==================== TORSO ====================
    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, -0.68, 0);
    botRoot.add(torsoGroup);

    const bodySphere = new THREE.Mesh(new THREE.SphereGeometry(0.74, 20, 16), whiteGloss);
    bodySphere.scale.set(0.98, 1.06, 0.86);
    torsoGroup.add(bodySphere);

    const collarCap = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.72, 0.16, 18), whiteGloss);
    collarCap.position.set(0, 0.44, 0);
    torsoGroup.add(collarCap);

    const bellyPanel = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), softGrey);
    bellyPanel.scale.set(0.85, 1.08, 0.22);
    bellyPanel.position.set(0, -0.08, 0.56);
    torsoGroup.add(bellyPanel);

    const socketGeo = new THREE.SphereGeometry(0.18, 10, 10);
    const leftSocket = new THREE.Mesh(socketGeo, darkSocketMat);
    leftSocket.position.set(-0.66, 0.22, 0);
    torsoGroup.add(leftSocket);

    const rightSocket = new THREE.Mesh(socketGeo, darkSocketMat);
    rightSocket.position.set(0.66, 0.22, 0);
    torsoGroup.add(rightSocket);

    // ==================== ARMS ====================
    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.78, -0.44, 0.05);
    botRoot.add(leftArmPivot);

    const armGeo = new THREE.SphereGeometry(0.22, 14, 12);
    const leftArm = new THREE.Mesh(armGeo, whiteGloss);
    leftArm.scale.set(0.88, 2.15, 0.85);
    leftArm.position.set(-0.18, -0.34, 0);
    leftArm.rotation.z = -0.34;
    leftArmPivot.add(leftArm);

    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.76, -0.42, 0.06);
    botRoot.add(rightArmPivot);

    const rightArm = new THREE.Mesh(armGeo, whiteGloss);
    rightArm.scale.set(0.88, 2.18, 0.85);
    rightArm.position.set(0.36, 0.22, 0.05);
    rightArm.rotation.z = -1.08;
    rightArmPivot.add(rightArm);

    const shadowGeo = new THREE.CircleGeometry(0.72, 16);
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.14 });
    const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.set(0, -1.78, 0);
    scene.add(shadowDisc);

    // ==================== INTERACTION & SCROLL PHYSICS ====================
    const state = {
      mouseX: 0,
      mouseY: 0,
      lastScrollY: window.scrollY || 0,
      scrollVel: 0,
      scrollProgress: 0,
      isHovered: false,
      isThinking: false,
      excitedTimer: 0,
      nextBlinkAt: 2.5,
      blinkProg: 0
    };

    window.addEventListener('mousemove', function (e) {
      state.mouseX = (e.clientX / window.innerWidth) * 2 - 1;
      state.mouseY = (e.clientY / window.innerHeight) * 2 - 1;
    }, { passive: true });

    window.addEventListener('scroll', function () {
      const y = window.scrollY || 0;
      const dy = y - state.lastScrollY;
      state.lastScrollY = y;
      // Smoothly accumulate scroll impulse (clamped)
      state.scrollVel = Math.max(-1.8, Math.min(1.8, state.scrollVel + dy * 0.012));
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      state.scrollProgress = Math.max(0, Math.min(1, y / maxScroll));
    }, { passive: true });

    let smoothRotY = -0.18;
    let smoothRotX = 0.04;
    let smoothHeadY = 0;
    let smoothHeadX = 0;
    let smoothBounceY = 0;

    const clock = new THREE.Clock();
    let rafId = 0;
    let disposed = false;
    let lastFrameTime = 0;

    function animate(now) {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      if (document.hidden) return;

      // Smart FPS throttling: ~28fps when idle, full 60fps during scroll/hover/chat
      const isActive = state.isHovered || state.isThinking || state.excitedTimer > 0 || Math.abs(state.scrollVel) > 0.05;
      const minInterval = isActive ? 16 : 36;
      if (now - lastFrameTime < minInterval) return;
      lastFrameTime = now;

      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.getElapsedTime();

      // Decay scroll impulse smoothly with spring damping
      state.scrollVel *= Math.pow(0.06, dt);
      if (state.excitedTimer > 0) state.excitedTimer = Math.max(0, state.excitedTimer - dt);

      // Floating hover + scroll bounce + hover/excited jump
      const idleBob = Math.sin(t * 2.4) * 0.11;
      const excitedHop = state.excitedTimer > 0 ? Math.abs(Math.sin(t * 11)) * 0.20 : 0;
      const targetBounce = -state.scrollVel * 0.18 + (state.isHovered ? 0.10 : 0) + excitedHop;
      smoothBounceY += (targetBounce - smoothBounceY) * Math.min(1, dt * 8);
      botRoot.position.y = idleBob + smoothBounceY;

      // Shadow reacts to height
      const shadowScale = Math.max(0.65, 1.0 - (botRoot.position.y + 0.1) * 0.45);
      shadowDisc.scale.set(shadowScale, shadowScale, 1);
      shadowMat.opacity = Math.max(0.06, 0.14 * shadowScale);

      // Scroll-driven 3D body rotation & pitch tilt
      const scrollOrbitY = Math.sin(state.scrollProgress * Math.PI * 2.5) * 0.34;
      const targetBodyY = -0.15 + scrollOrbitY + state.scrollVel * 0.55;
      const targetBodyX = state.scrollVel * 0.22 + (state.isHovered ? -0.08 : 0);
      smoothRotY += (targetBodyY - smoothRotY) * Math.min(1, dt * 6);
      smoothRotX += (targetBodyX - smoothRotX) * Math.min(1, dt * 7);

      botRoot.rotation.y = smoothRotY;
      botRoot.rotation.x = smoothRotX;
      botRoot.rotation.z = Math.sin(t * 1.4) * 0.04 - state.scrollVel * 0.12;

      // Head tracks cursor smoothly (or tilts thoughtfully while thinking)
      let targetHeadY = state.mouseX * 0.34;
      let targetHeadX = state.mouseY * 0.18;
      if (state.isThinking) {
        targetHeadY = Math.sin(t * 4.5) * 0.26;
        targetHeadX = -0.06 + Math.cos(t * 3.5) * 0.06;
      }
      smoothHeadY += (targetHeadY - smoothHeadY) * Math.min(1, dt * 6);
      smoothHeadX += (targetHeadX - smoothHeadX) * Math.min(1, dt * 6);
      headGroup.rotation.y = smoothHeadY;
      headGroup.rotation.x = smoothHeadX;

      // Arms wave dynamically
      const waveSpeed = (state.isHovered || state.excitedTimer > 0 || Math.abs(state.scrollVel) > 0.18) ? 7.5 : 3.0;
      const waveAmp = (state.isHovered || state.excitedTimer > 0) ? 0.30 : (0.14 + Math.min(0.22, Math.abs(state.scrollVel) * 0.2));
      rightArmPivot.rotation.z = Math.sin(t * waveSpeed) * waveAmp;
      rightArmPivot.rotation.x = Math.cos(t * waveSpeed * 0.5) * 0.10;
      leftArmPivot.rotation.z = -Math.sin(t * 2.2) * 0.12 + state.scrollVel * 0.18;

      // Periodic realistic eye blink
      if (t >= state.nextBlinkAt) {
        state.blinkProg += dt * 9.5;
        const blinkY = Math.max(0.12, Math.abs(Math.cos(state.blinkProg * Math.PI)));
        leftEye.scale.y = 1.04 * blinkY;
        rightEye.scale.y = 1.04 * blinkY;
        if (state.blinkProg >= 1) {
          state.blinkProg = 0;
          state.nextBlinkAt = t + 2.8 + Math.random() * 2.6;
          leftEye.scale.y = 1.04;
          rightEye.scale.y = 1.04;
        }
      }

      renderer.render(scene, camera);
    }

    rafId = requestAnimationFrame(animate);

    // Cleanly free WebGL context on page navigation to prevent browser crashes/leaks!
    function cleanupWebGL() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(rafId);
      scene.traverse(function (obj) {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach(function (m) { m.dispose(); });
          else obj.material.dispose();
        }
      });
      renderer.dispose();
      try { renderer.forceContextLoss(); } catch (e) {}
    }
    window.addEventListener('pagehide', cleanupWebGL);
    window.addEventListener('beforeunload', cleanupWebGL);

    return {
      setHover: function (v) { state.isHovered = !!v; },
      setThinking: function (v) { state.isThinking = !!v; },
      celebrate: function () { state.excitedTimer = 1.4; }
    };
  }

  function initMedicalChatbot() {
    const widget = document.getElementById('mc-bot-widget');
    if (!widget) return;

    const canvas = document.getElementById('mc-bot-canvas');
    const toggleBtn = document.getElementById('mc-bot-toggle');
    const panel = document.getElementById('mc-bot-panel');
    const closeBtn = document.getElementById('mc-bot-close');
    const callout = document.getElementById('mc-bot-callout');
    const calloutClose = document.getElementById('mc-bot-callout-close');
    const messagesEl = document.getElementById('mc-bot-messages');
    const form = document.getElementById('mc-bot-form');
    const input = document.getElementById('mc-bot-input');
    const sendBtn = document.getElementById('mc-bot-send');
    const askUrl = widget.getAttribute('data-ask-url') || 'local';

    const bot3d = initThreeBot(canvas);
    if (!bot3d) {
      const fb = document.getElementById('mc-bot-fallback');
      if (canvas) canvas.classList.add('hidden');
      if (fb) fb.classList.remove('hidden');
    }

    if (toggleBtn && bot3d) {
      toggleBtn.addEventListener('mouseenter', function () { bot3d.setHover(true); });
      toggleBtn.addEventListener('mouseleave', function () { bot3d.setHover(false); });
    }

    function openPanel() {
      panel.classList.remove('hidden');
      panel.classList.add('mc-bot-panel-open');
      if (callout) callout.classList.add('hidden');
      if (bot3d) bot3d.celebrate();
      setTimeout(function () { if (input) input.focus(); }, 120);
    }

    function closePanel() {
      panel.classList.add('hidden');
      panel.classList.remove('mc-bot-panel-open');
    }

    if (toggleBtn) {
      toggleBtn.addEventListener('click', function () {
        if (panel.classList.contains('hidden')) openPanel();
        else closePanel();
      });
    }

    if (closeBtn) closeBtn.addEventListener('click', closePanel);
    if (calloutClose && callout) {
      calloutClose.addEventListener('click', function (e) {
        e.stopPropagation();
        callout.classList.add('hidden');
      });
    }
    if (callout) {
      callout.addEventListener('click', openPanel);
    }

    function escapeHtml(str) {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function scrollBottom() {
      if (messagesEl) messagesEl.scrollTop = messagesEl.scrollHeight;
    }

    function appendUserBubble(text) {
      const div = document.createElement('div');
      div.className = 'flex justify-start';
      div.innerHTML =
        '<div class="max-w-[85%] rounded-2xl rounded-tr-sm bg-[#0d3236] text-white px-3.5 py-2.5 text-xs font-semibold leading-relaxed shadow-sm">' +
        escapeHtml(text) +
        '</div>';
      messagesEl.appendChild(div);
      scrollBottom();
    }

    function appendTyping() {
      const div = document.createElement('div');
      div.id = 'mc-bot-typing';
      div.className = 'flex justify-end';
      div.innerHTML =
        '<div class="rounded-2xl rounded-tl-sm bg-white border border-slate-200 px-3.5 py-2.5 text-xs font-bold text-slate-500 flex items-center gap-2 shadow-sm">' +
        '<span class="mc-bot-dots"><span></span><span></span><span></span></span>' +
        '<span>جاري تحليل الأعراض...</span>' +
        '</div>';
      messagesEl.appendChild(div);
      scrollBottom();
    }

    function removeTyping() {
      const el = document.getElementById('mc-bot-typing');
      if (el) el.remove();
    }

    function appendBotResponse(data) {
      const wrap = document.createElement('div');
      wrap.className = 'flex justify-end';

      const cardBorder = data.isEmergency ? 'border-rose-300 bg-rose-50/80' : 'border-[#dceae8] bg-white';
      const badgeCls = data.isEmergency
        ? 'bg-rose-600 text-white'
        : 'bg-[#e6f4f2] text-[#0f4d52] border border-[#cbe3df]';

      let doctorsHtml = '';
      if (Array.isArray(data.doctors) && data.doctors.length > 0) {
        doctorsHtml =
          '<div class="mt-2.5 space-y-2">' +
          data.doctors.map(function (d) {
            const actionBtn = data.canBook
              ? '<a href="' + escapeHtml(d.bookUrl) + '" class="mt-2 w-full py-2 px-3 rounded-full bg-[#c8f169] hover:bg-[#d5f682] text-[#0a2a2e] text-[11px] font-extrabold flex items-center justify-center gap-1 transition">احجز مع ' + escapeHtml(d.fullName) + ' ‹</a>'
              : '<div class="mt-2 text-[10px] font-bold text-slate-400">للحجز المباشر يرجى الدخول بحساب مريض</div>';

            return (
              '<div class="p-2.5 rounded-xl bg-[#f4f8f7] border border-[#dceae8] text-right">' +
                '<div class="flex items-center justify-between gap-2">' +
                  '<div class="text-xs font-extrabold text-[#0c292d]">' + escapeHtml(d.fullName) + '</div>' +
                  '<span class="px-2 py-0.5 rounded-full bg-[#0d3236] text-[#c8f169] text-[10px] font-extrabold">' + escapeHtml(d.consultationFee) + ' ج.م</span>' +
                '</div>' +
                '<div class="text-[10px] font-semibold text-[#587276] mt-0.5">' + escapeHtml(d.specializationName) + ' • خبرة ' + escapeHtml(d.yearsOfExperience) + ' سنوات</div>' +
                actionBtn +
              '</div>'
            );
          }).join('') +
          '</div>';
      }

      const adviceHtml = data.advice
        ? '<div class="mt-2 p-2.5 rounded-xl bg-[#f0f9f8] border border-[#cde5e2] text-[11px] text-[#0f4d52] font-semibold leading-relaxed"><strong>نصيحة سريعة:</strong> ' + escapeHtml(data.advice) + '</div>'
        : '';

      const discHtml = data.disclaimer
        ? '<div class="mt-2 pt-2 border-t border-slate-100 text-[10px] text-slate-400 font-semibold">' + escapeHtml(data.disclaimer) + '</div>'
        : '';

      wrap.innerHTML =
        '<div class="max-w-[92%] rounded-2xl rounded-tl-sm border ' + cardBorder + ' p-3.5 text-xs shadow-sm space-y-1.5">' +
          (data.diagnosisTitle
            ? '<span class="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ' + badgeCls + '">' + escapeHtml(data.diagnosisTitle) + '</span>'
            : '') +
          '<p class="text-slate-700 font-semibold leading-relaxed whitespace-pre-line">' + escapeHtml(data.reply) + '</p>' +
          adviceHtml +
          doctorsHtml +
          discHtml +
        '</div>';

      messagesEl.appendChild(wrap);
      scrollBottom();
    }

    async function sendMessage(text) {
      const clean = (text || '').trim();
      if (!clean) return;

      appendUserBubble(clean);
      if (input) input.value = '';
      if (sendBtn) sendBtn.disabled = true;
      if (bot3d) bot3d.setThinking(true);
      appendTyping();

      try {
        // مفيش سيرفر: التقييم بيتحسب محلياً بقواعد الأعراض
        let data;
        if (askUrl === 'local' && window.MC && window.MC.bot) {
          data = await window.MC.bot.answer(clean);
        } else {
          const body = new URLSearchParams();
          body.append('message', clean);
          const res = await fetch(askUrl, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
            body: body.toString()
          });
          if (!res.ok) throw new Error('HTTP ' + res.status);
          data = await res.json();
        }
        await new Promise(function (r) { setTimeout(r, 420); });
        removeTyping();
        appendBotResponse(data);
        if (bot3d) {
          bot3d.setThinking(false);
          bot3d.celebrate();
        }
      } catch (err) {
        removeTyping();
        appendBotResponse({
          diagnosisTitle: 'تعذر الاتصال مؤقتاً',
          reply: 'حدث خطأ بسيط أثناء تحليل سؤالك، حاول مرة أخرى بعد لحظات.',
          doctors: []
        });
        if (bot3d) bot3d.setThinking(false);
      } finally {
        if (sendBtn) sendBtn.disabled = false;
      }
    }

    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        sendMessage(input.value);
      });
    }

    document.querySelectorAll('.mc-bot-chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        sendMessage(chip.getAttribute('data-q'));
      });
    });
  }

  document.addEventListener('DOMContentLoaded', initMedicalChatbot);
})();
