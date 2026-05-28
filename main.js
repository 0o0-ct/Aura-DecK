document.addEventListener('DOMContentLoaded', () => {
    const html = document.documentElement;
    const turntable = document.querySelector('.turntable');
    const playPauseBtn = document.getElementById('playPauseBtn');
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    const stopBtn = document.getElementById('stopBtn');
    const ejectBtn = document.getElementById('ejectBtn');
    const audioUpload = document.getElementById('audioUpload');
    const albumLabel = document.getElementById('albumLabel');
    const labelText = document.getElementById('labelText');
    const powerBtn = document.getElementById('powerBtn');
    const vinyl = document.getElementById('vinyl');
    const volumeKnob = document.getElementById('volumeKnob');
    const knobIndicator = volumeKnob.querySelector('.knob-indicator');
    const pitchHandle = document.getElementById('pitchHandle');
    const pitchTrack = document.querySelector('.pitch-track');
    const trackTitle = document.getElementById('trackTitle');
    const trackTime = document.getElementById('trackTime');
    const pitchValue = document.getElementById('pitchValue');
    const progressFill = document.getElementById('progressFill');
    const grainRange = document.getElementById('grainRange');
    const modeDark = document.getElementById('modeDark');
    const modeLight = document.getElementById('modeLight');
    const autoOn = document.getElementById('autoOn');
    const autoOff = document.getElementById('autoOff');
    const themeChips = document.querySelectorAll('.theme-chip');
    const tonearmAssembly = document.getElementById('tonearmAssembly');
    const tonearmRotator = document.getElementById('tonearmRotator');
    const tonearmPivotCore = document.getElementById('tonearmPivotCore');

    let audio = new Audio();
    let isPlaying = false;
    let audioContext, analyser, source, dataArray;
    let playlist = [];
    let currentIndex = -1;
    let volume = 0.8;
    let pitchPercent = 0;
    let autoColor = true;
    let tonearmDragging = false;
    let tonearmAngle = 12;
    let tonearmTarget = 12;
    let tonearmVelocity = 0;

    audio.volume = volume;

    const AudioCtx = window.AudioContext || window['webkitAudioContext'];

    /* ---------- Audio analyzer ---------- */
    const setupAudioContext = () => {
        if (!audioContext) {
            audioContext = new AudioCtx();
            analyser = audioContext.createAnalyser();
            source = audioContext.createMediaElementSource(audio);
            source.connect(analyser);
            analyser.connect(audioContext.destination);
            analyser.fftSize = 256;
            dataArray = new Uint8Array(analyser.frequencyBinCount);
        }
    };
 
    /* funcion para ajustar brazo y la aguja del disco y */ 
    const tonearmMin = 7 ;
    const tonearmMax = 27;
    const tonearmRest = tonearmMin - 14;
    const tonearmPlayStart = 7;
    const tonearmPlayEnd = 26;

    const clamp = (v, a, b) => {
        const min = Math.min(a, b);
        const max = Math.max(a, b);
        return Math.max(min, Math.min(max, v));
    };
    const applyTonearmAngle = (deg) => {
        tonearmAngle = deg;
        tonearmRotator.style.transform = `rotateZ(${tonearmAngle}deg)`;
    };
    const setTonearmAngle = (deg, clampToRange = true) => {
        if (clampToRange) applyTonearmAngle(clamp(deg, tonearmMin, tonearmMax));
        else applyTonearmAngle(deg);
    };
    const snapTonearmTo = (deg, clampToRange = true) => {
        tonearmVelocity = 0;
        tonearmTarget = clampToRange ? clamp(deg, tonearmMin, tonearmMax) : deg;
        setTonearmAngle(tonearmTarget, clampToRange);
    };
    snapTonearmTo(tonearmRest, false);

    const animate = () => {
        if (isPlaying && analyser) {
            analyser.getByteFrequencyData(dataArray);
            let sum = 0;
            for (let i = 0; i < 5; i++) sum += dataArray[i];
            const avgBass = sum / 5;
            const scale = 1 + (avgBass / 255) * 0.08;
            albumLabel.style.transform = `scale(${scale})`;
            tonearmPivotCore.style.filter = `drop-shadow(0 0 ${6 + (avgBass / 255) * 12}px color-mix(in srgb, var(--c2) 72%, transparent 28%))`;
        } else {
            albumLabel.style.transform = '';
            tonearmPivotCore.style.filter = 'drop-shadow(0 0 7px color-mix(in srgb, var(--c2) 55%, transparent 45%))';
        }
        if (!tonearmDragging && audio.duration && isPlaying) {
            const t = audio.currentTime / audio.duration;
            tonearmTarget = tonearmPlayStart + (tonearmPlayEnd - tonearmPlayStart) * t;
        }
        tonearmVelocity += (tonearmTarget - tonearmAngle) * 0.08;
        tonearmVelocity *= 0.88;
        const nextAngle = tonearmAngle + tonearmVelocity;
        const playMin = Math.min(tonearmMin, tonearmMax);
        const playMax = Math.max(tonearmMin, tonearmMax);
        const targetOutsidePlayRange = tonearmTarget < playMin || tonearmTarget > playMax;
        if (targetOutsidePlayRange) {
            const restMin = Math.min(tonearmRest, playMin);
            const restMax = Math.max(tonearmRest, playMax);
            setTonearmAngle(clamp(nextAngle, restMin, restMax), false);
        } else {
            setTonearmAngle(nextAngle, true);
        }
        if (audio.duration) {
            const cur = formatTime(audio.currentTime);
            const tot = formatTime(audio.duration);
            trackTime.textContent = `${cur} / ${tot}`;
            progressFill.style.width = ((audio.currentTime / audio.duration) * 100) + '%';
        }
        requestAnimationFrame(animate);
    };

    const formatTime = (s) => {
        if (!isFinite(s)) return '00:00';
        const m = Math.floor(s / 60).toString().padStart(2,'0');
        const sec = Math.floor(s % 60).toString().padStart(2,'0');
        return `${m}:${sec}`;
    };

    /* ---------- Playback ---------- */
    const play = () => {
        if (!audio.src) return;
        setupAudioContext();
        audio.play();
        isPlaying = true;
        turntable.classList.add('playing');
        powerBtn.classList.add('active');
        playPauseBtn.textContent = '⏸';
        tonearmTarget = clamp(tonearmPlayStart, tonearmMin, tonearmMax);
        if (audioContext && audioContext.state === 'suspended') audioContext.resume();
    };
    const pause = (resetTonearm = false) => {
        audio.pause();
        isPlaying = false;
        turntable.classList.remove('playing');
        powerBtn.classList.remove('active');
        playPauseBtn.textContent = '▶';
        if (resetTonearm && !tonearmDragging) snapTonearmTo(tonearmRest, false);
    };
    const togglePlay = () => { isPlaying ? pause() : play(); };
    const stop = () => {
        pause(true);
        audio.currentTime = 0;
    };

    let loadTrack = (i) => {
        if (!playlist.length) return;
        currentIndex = (i + playlist.length) % playlist.length;
        const item = playlist[currentIndex];
        audio.src = item.url;
        audio.currentTime = 0;
        trackTitle.textContent = item.name;
        labelText.textContent = (item.name || 'AURA').slice(0, 12).toUpperCase();
        if (!tonearmDragging) snapTonearmTo(tonearmPlayStart, true);

        if (item.cover) {
            albumLabel.style.backgroundImage = `url(${item.cover})`;
            albumLabel.classList.add('has-image');
            if (autoColor) extractColor(item.cover);
        } else {
            albumLabel.style.backgroundImage = '';
            albumLabel.classList.remove('has-image');
            document.documentElement.style.removeProperty('--c1');
            document.documentElement.style.removeProperty('--c2');
        }
    };

    playPauseBtn.addEventListener('click', togglePlay);
    powerBtn.addEventListener('click', togglePlay);
    stopBtn.addEventListener('click', stop);
    prevBtn.addEventListener('click', () => { loadTrack(currentIndex - 1); play(); });
    nextBtn.addEventListener('click', () => { loadTrack(currentIndex + 1); play(); });
    ejectBtn.addEventListener('click', () => {
        pause();
        playlist = [];
        currentIndex = -1;
        audio.src = '';
        trackTitle.textContent = '— sin pista —';
        labelText.textContent = 'AURA';
        albumLabel.style.backgroundImage = '';
        albumLabel.classList.remove('has-image');
        progressFill.style.width = '0%';
        snapTonearmTo(tonearmRest, false);
        renderPlaylist();
    });
    audio.addEventListener('ended', () => {
        if (currentIndex < playlist.length - 1) { loadTrack(currentIndex + 1); play(); }
        else {
            pause();
            snapTonearmTo(tonearmRest, false);
        }
    });

    /* ---------- Cover extraction from embedded metadata ---------- */
    const extractCoverFromFile = (file) => {
        return new Promise((resolve) => {
            if (!window.jsmediatags) { resolve(null); return; }
            jsmediatags.read(file, {
                onSuccess: (tag) => {
                    const pic = tag.tags && tag.tags.picture;
                    if (!pic || !pic.data) { resolve(null); return; }
                    const base64 = btoa(
                        pic.data.reduce((acc, byte) => acc + String.fromCharCode(byte), '')
                    );
                    resolve(`data:${pic.format};base64,${base64}`);
                },
                onError: () => resolve(null)
            });
        });
    };

    /* ---------- File upload ---------- */
    const processAudioFiles = async (audioFiles, imageFiles) => {
        let uploadedCover = null;
        if (imageFiles.length) {
            uploadedCover = URL.createObjectURL(imageFiles[0]);
            albumLabel.style.backgroundImage = `url(${uploadedCover})`;
            albumLabel.classList.add('has-image');
            if (autoColor) extractColor(uploadedCover);
        }

        const entries = [];
        for (const file of audioFiles) {
            const url = URL.createObjectURL(file);
            const name = file.name.replace(/\.[^.]+$/, '');
            const cover = uploadedCover || await extractCoverFromFile(file);
            entries.push({ url, name, cover });
        }

        playlist.push(...entries);
        renderPlaylist();
        if (playlist.length && currentIndex === -1 && entries.length) {
            loadTrack(playlist.length - entries.length);
        }
    };

    audioUpload.addEventListener('change', (e) => {
        const files = Array.from(e.target.files);
        const audioFiles = files.filter(f => f.type.startsWith('audio/'));
        const imageFiles = files.filter(f => f.type.startsWith('image/'));
        processAudioFiles(audioFiles, imageFiles);
    });

    /* ---------- Playlist panel ---------- */
    const playlistList = document.getElementById('playlistList');
    const playlistUploadBtn = document.getElementById('playlistUploadBtn');
    const playlistFileInput = document.getElementById('playlistFileInput');

    const renderPlaylist = () => {
        playlistList.innerHTML = '';
        if (!playlist.length) return;
        playlist.forEach((item, i) => {
            const li = document.createElement('li');
            li.className = 'playlist-item';
            li.dataset.index = i;
            if (i === currentIndex) li.classList.add('playing');
            li.draggable = true;
            li.innerHTML = `<span class="drag-hint">⠿</span>${item.name}`;

            li.addEventListener('dragstart', (e) => {
                e.dataTransfer.setData('text/plain', String(i));
                li.classList.add('dragging');
            });
            li.addEventListener('dragend', () => {
                li.classList.remove('dragging');
            });

            li.addEventListener('click', () => {
                loadTrack(i);
                play();
            });

            playlistList.appendChild(li);
        });
    };

    playlistUploadBtn.addEventListener('click', () => playlistFileInput.click());
    playlistFileInput.addEventListener('change', (e) => {
        const audioFiles = Array.from(e.target.files).filter(f => f.type.startsWith('audio/'));
        processAudioFiles(audioFiles, []);
        e.target.value = '';
    });

    /* ---------- Drag & drop to vinyl ---------- */
    vinyl.addEventListener('dragover', (e) => {
        e.preventDefault();
        vinyl.classList.add('drag-over');
    });
    vinyl.addEventListener('dragleave', () => {
        vinyl.classList.remove('drag-over');
    });
    vinyl.addEventListener('drop', (e) => {
        e.preventDefault();
        vinyl.classList.remove('drag-over');
        const idx = parseInt(e.dataTransfer.getData('text/plain'), 10);
        if (!isNaN(idx) && idx >= 0 && idx < playlist.length) {
            loadTrack(idx);
            play();
        }
    });

    /* Sync existing loadTrack to update highlight */
    const origLoadTrack = loadTrack;
    loadTrack = (i) => {
        origLoadTrack(i);
        document.querySelectorAll('.playlist-item').forEach(el => {
            el.classList.toggle('playing', parseInt(el.dataset.index) === currentIndex);
        });
    };

    function extractColor(imageUrl) {
        const img = new Image();
        img.src = imageUrl;
        img.crossOrigin = 'Anonymous';
        img.onload = () => {
            try {
                const ColorThiefCtor = window['ColorThief'];
                if (!ColorThiefCtor) return;
                const colorThief = new ColorThiefCtor();
                const palette = colorThief.getPalette(img, 2);
                if (palette && palette.length >= 2) {
                    document.documentElement.style.setProperty('--c1', `rgb(${palette[0].join(',')})`);
                    document.documentElement.style.setProperty('--c2', `rgb(${palette[1].join(',')})`);
                }
            } catch(err) { console.warn('color extract failed', err); }
        };
    }

    /* ---------- Theme chips ---------- */
    themeChips.forEach(chip => {
        chip.addEventListener('click', () => {
            html.setAttribute('data-theme', chip.dataset.set);
            themeChips.forEach(c => c.classList.remove('active'));
            chip.classList.add('active');
            document.documentElement.style.removeProperty('--c1');
            document.documentElement.style.removeProperty('--c2');
        });
    });
    document.querySelector('.theme-chip[data-set="aurora"]').classList.add('active');

    /* ---------- Mode dark / light ---------- */
    const setMode = (m) => {
        html.setAttribute('data-mode', m);
        modeDark.classList.toggle('active', m === 'dark');
        modeLight.classList.toggle('active', m === 'light');
    };
    modeDark.addEventListener('click', () => setMode('dark'));
    modeLight.addEventListener('click', () => setMode('light'));
    setMode('dark');

    /* ---------- Auto color toggle ---------- */
    const setAuto = (v) => {
        autoColor = v;
        autoOn.classList.toggle('active', v);
        autoOff.classList.toggle('active', !v);
    };
    autoOn.addEventListener('click', () => setAuto(true));
    autoOff.addEventListener('click', () => setAuto(false));
    setAuto(true);

    /* ---------- Grain slider ---------- */
    grainRange.addEventListener('input', () => {
        document.documentElement.style.setProperty('--grain-opacity', grainRange.value / 100);
    });

    /* ---------- Volume knob (drag rotational) ---------- */
    let knobDragging = false;
    let knobStartY = 0;
    let knobStartVol = 0;
    const updateKnob = () => {
        const deg = -135 + volume * 270;
        knobIndicator.style.transform = `translateX(-50%) rotate(${deg}deg)`;
        knobIndicator.style.transformOrigin = '50% 27px';
        audio.volume = volume;
    };
    volumeKnob.addEventListener('mousedown', (e) => {
        knobDragging = true;
        knobStartY = e.clientY;
        knobStartVol = volume;
        e.preventDefault();
    });
    document.addEventListener('mousemove', (e) => {
        if (!knobDragging) return;
        const dy = knobStartY - e.clientY;
        volume = Math.max(0, Math.min(1, knobStartVol + dy / 200));
        updateKnob();
    });
    document.addEventListener('mouseup', () => { knobDragging = false; });
    volumeKnob.addEventListener('wheel', (e) => {
        e.preventDefault();
        volume = Math.max(0, Math.min(1, volume - e.deltaY / 1000));
        updateKnob();
    }, { passive: false });
    updateKnob();

    /* ---------- Pitch slider (drag vertical) ---------- */
    let pitchDragging = false;
    const updatePitch = () => {
        const pos = 50 - pitchPercent / 0.16;
        pitchHandle.style.top = `${pos}%`;
        pitchValue.textContent = `${pitchPercent >= 0 ? '+' : ''}${pitchPercent.toFixed(1)}%`;
        audio.playbackRate = 1 + pitchPercent / 100;
    };
    const handlePitchDrag = (clientY) => {
        const rect = pitchTrack.getBoundingClientRect();
        const rel = (clientY - rect.top) / rect.height;
        const clamped = Math.max(0, Math.min(1, rel));
        pitchPercent = (0.5 - clamped) * 16;
        updatePitch();
    };
    pitchHandle.addEventListener('mousedown', (e) => { pitchDragging = true; e.preventDefault(); });
    pitchTrack.addEventListener('mousedown', (e) => { pitchDragging = true; handlePitchDrag(e.clientY); });
    document.addEventListener('mousemove', (e) => { if (pitchDragging) handlePitchDrag(e.clientY); });
    document.addEventListener('mouseup', () => { pitchDragging = false; });
    pitchHandle.addEventListener('dblclick', () => { pitchPercent = 0; updatePitch(); });
    updatePitch();

    /* ---------- Tonearm dragging with atan2 pivot rotation ---------- */
    tonearmAssembly.addEventListener('mousedown', (e) => {
        if (!e.target.closest('.tonearm-grab')) return;
        tonearmDragging = true;
        tonearmVelocity = 0;
        e.preventDefault();
    });
    document.addEventListener('mousemove', (e) => {
        if (!tonearmDragging) return;
        const rect = tonearmAssembly.getBoundingClientRect();
        const px = rect.left + (222 / 260) * rect.width;
        const py = rect.top + (28 / 276) * rect.height;
        const angle = Math.atan2(e.clientY - py, e.clientX - px) * (180 / Math.PI);
        const mapped = clamp(angle + 90, tonearmMin, tonearmMax);
        tonearmTarget = mapped;
        setTonearmAngle(mapped);
        if (audio.duration) {
            const t = (tonearmPlayStart - mapped) / (tonearmPlayStart - tonearmPlayEnd);
            const clampedT = clamp(t, 0, 1);
            audio.currentTime = clampedT * audio.duration;
        }
    });
    document.addEventListener('mouseup', () => {
        if (!tonearmDragging) return;
        tonearmDragging = false;
        if (isPlaying) {
            if (audio.duration) {
                const t = audio.currentTime / audio.duration;
                tonearmTarget = tonearmPlayStart + (tonearmPlayEnd - tonearmPlayStart) * t;
            }
        } else {
            tonearmTarget = tonearmRest;
        }
    });

    /* ---------- Vinyl scratch/seek ---------- */
    let scratchActive = false;
    let scratchStartAngle = 0;
    let scratchStartTime = 0;
    const angleFrom = (cx, cy, x, y) => Math.atan2(y - cy, x - cx) * 180 / Math.PI;
    vinyl.addEventListener('mousedown', (e) => {
        if (!audio.src) return;
        const rect = vinyl.getBoundingClientRect();
        scratchActive = true;
        scratchStartAngle = angleFrom(rect.left + rect.width/2, rect.top + rect.height/2, e.clientX, e.clientY);
        scratchStartTime = audio.currentTime;
        vinyl.style.animationPlayState = 'paused';
    });
    document.addEventListener('mousemove', (e) => {
        if (!scratchActive) return;
        const rect = vinyl.getBoundingClientRect();
        const a = angleFrom(rect.left + rect.width/2, rect.top + rect.height/2, e.clientX, e.clientY);
        let diff = a - scratchStartAngle;
        if (diff > 180) diff -= 360;
        if (diff < -180) diff += 360;
        const newTime = scratchStartTime + (diff / 360) * 1.8;
        if (audio.duration) audio.currentTime = Math.max(0, Math.min(audio.duration, newTime));
    });
    document.addEventListener('mouseup', () => {
        if (scratchActive) { scratchActive = false; vinyl.style.animationPlayState = ''; }
    });

    /* ---------- Keyboard shortcuts ---------- */
    document.addEventListener('keydown', (e) => {
        if (e.target.tagName === 'INPUT') return;
        if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
        if (e.code === 'ArrowRight') nextBtn.click();
        if (e.code === 'ArrowLeft') prevBtn.click();
        if (e.code === 'ArrowUp') { volume = Math.min(1, volume + 0.05); updateKnob(); }
        if (e.code === 'ArrowDown') { volume = Math.max(0, volume - 0.05); updateKnob(); }
    });

    /* ---------- Responsive scaling ---------- */
    const turntableBody = document.querySelector('.turntable-body');
    const resizeTurntable = () => {
        const tw = turntable.clientWidth;
        const th = turntable.clientHeight;
        const bw = 740, bh = 460;
        const scale = Math.min(tw / bw, th / bh);
        turntableBody.style.transform = `scale(${scale})`;
    };
    window.addEventListener('resize', resizeTurntable);
    window.addEventListener('orientationchange', () => setTimeout(resizeTurntable, 200));
    resizeTurntable();

    /* ---------- Touch helpers ---------- */
    const addTouch = (el, handlers) => {
        const map = (e) => {
            const t = e.touches ? e.touches[0] || e.changedTouches[0] : e;
            return { clientX: t.clientX, clientY: t.clientY, origEvent: e };
        };
        if (handlers.start) {
            el.addEventListener('touchstart', (e) => handlers.start(map(e)), { passive: false });
        }
        if (handlers.move) {
            document.addEventListener('touchmove', (e) => {
                handlers.move(map(e));
                e.preventDefault();
            }, { passive: false });
        }
        if (handlers.end) {
            document.addEventListener('touchend', (e) => handlers.end(map(e)));
            document.addEventListener('touchcancel', (e) => handlers.end(map(e)));
        }
    };

    /* ---------- Volume knob touch ---------- */
    let knobTouchId = null;
    addTouch(volumeKnob, {
        start: (p) => {
            if (!knobDragging) {
                knobDragging = true;
                knobStartY = p.clientY;
                knobStartVol = volume;
                knobTouchId = p.origEvent.touches ? p.origEvent.touches[0].identifier : null;
            }
        },
        move: (p) => {
            if (!knobDragging) return;
            const dy = knobStartY - p.clientY;
            volume = Math.max(0, Math.min(1, knobStartVol + dy / 200));
            updateKnob();
        },
        end: () => { knobDragging = false; knobTouchId = null; }
    });

    /* ---------- Pitch slider touch ---------- */
    addTouch(pitchHandle, {
        start: (p) => { pitchDragging = true; handlePitchDrag(p.clientY); p.origEvent.preventDefault(); },
        move: (p) => { if (pitchDragging) handlePitchDrag(p.clientY); },
        end: () => { pitchDragging = false; }
    });
    addTouch(pitchTrack, {
        start: (p) => { pitchDragging = true; handlePitchDrag(p.clientY); },
        move: (p) => { if (pitchDragging) handlePitchDrag(p.clientY); },
        end: () => { pitchDragging = false; }
    });

    /* ---------- Tonearm touch ---------- */
    const handleTonearmMove = (clientX, clientY) => {
        if (!tonearmDragging) return;
        const rect = tonearmAssembly.getBoundingClientRect();
        const px = rect.left + (222 / 260) * rect.width;
        const py = rect.top + (28 / 276) * rect.height;
        const angle = Math.atan2(clientY - py, clientX - px) * (180 / Math.PI);
        const mapped = clamp(angle + 90, tonearmMin, tonearmMax);
        tonearmTarget = mapped;
        setTonearmAngle(mapped);
        if (audio.duration) {
            const t = (tonearmPlayStart - mapped) / (tonearmPlayStart - tonearmPlayEnd);
            const clampedT = clamp(t, 0, 1);
            audio.currentTime = clampedT * audio.duration;
        }
    };
    const handleTonearmEnd = () => {
        if (!tonearmDragging) return;
        tonearmDragging = false;
        if (isPlaying) {
            if (audio.duration) {
                const t = audio.currentTime / audio.duration;
                tonearmTarget = tonearmPlayStart + (tonearmPlayEnd - tonearmPlayStart) * t;
            }
        } else {
            tonearmTarget = tonearmRest;
        }
    };
    addTouch(tonearmAssembly, {
        start: (p) => {
            if (!p.origEvent.target.closest('.tonearm-grab')) return;
            tonearmDragging = true;
            tonearmVelocity = 0;
            p.origEvent.preventDefault();
        },
        move: (p) => handleTonearmMove(p.clientX, p.clientY),
        end: handleTonearmEnd
    });

    /* ---------- Vinyl scratch touch ---------- */
    addTouch(vinyl, {
        start: (p) => {
            if (!audio.src) return;
            const rect = vinyl.getBoundingClientRect();
            scratchActive = true;
            scratchStartAngle = angleFrom(rect.left + rect.width/2, rect.top + rect.height/2, p.clientX, p.clientY);
            scratchStartTime = audio.currentTime;
            vinyl.style.animationPlayState = 'paused';
            p.origEvent.preventDefault();
        },
        move: (p) => {
            if (!scratchActive) return;
            const rect = vinyl.getBoundingClientRect();
            const a = angleFrom(rect.left + rect.width/2, rect.top + rect.height/2, p.clientX, p.clientY);
            let diff = a - scratchStartAngle;
            if (diff > 180) diff -= 360;
            if (diff < -180) diff += 360;
            const newTime = scratchStartTime + (diff / 360) * 1.8;
            if (audio.duration) audio.currentTime = Math.max(0, Math.min(audio.duration, newTime));
        },
        end: () => {
            if (scratchActive) { scratchActive = false; vinyl.style.animationPlayState = ''; }
        }
    });

    animate();
});