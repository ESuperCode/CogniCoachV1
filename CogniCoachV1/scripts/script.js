const muscleCheckboxIds = [
    'biceps', 'deltoids', 'forearms', 'triceps',
    'trapezius', 'lats',
    'abs', 'obliques', 'pectorals',
    'adductors', 'calves', 'hamstrings', 'glutes', 'quads'
];

// Global drills list: array of strings in the form "drillname + description"
window.globalDrillsList = [];

// Session events for the read-aloud, mobile timer dock and screen-reader helpers
// (scripts/read-aloud.js, scripts/session-dock.js). Fire-and-forget: nothing here depends on a listener.
function emitSessionEvent(name, detail) {
    try { document.dispatchEvent(new CustomEvent('cognicoach:' + name, { detail: detail || {} })); } catch (e) {}
}
// Set when the user asked for the next drill, so its title gets keyboard/screen-reader focus once it shows.
let focusDrillOnRender = false;

function updateGlobalDrillsList(drillData) {
    if (!drillData) return;
    const name = drillData.name || drillData.Name || 'Drill';
    const desc = drillData.description || drillData.Description || '';
    const entry = `${name} + ${desc}`;
    if (!window.globalDrillsList.includes(entry)) {
        window.globalDrillsList.push(entry);
    }
}

const muscleSvgGroupIds = {
    biceps: 'Biceps',
    deltoids: 'Deltoids',
    forearms: 'Forearms',
    triceps: 'Triceps',
    trapezius: 'Trapezius',
    lats: 'Lats',
    abs: 'Abs',
    obliques: 'Obliques',
    pectorals: 'Pectorals',
    adductors: 'Adductors',
    calves: 'Calves',
    hamstrings: 'Hamstrings',
    glutes: 'Glutes',
    quads: 'Quads'
};

async function loadMuscleDiagram() {
    const container = document.getElementById('muscleSvgHost');
    if (!container) {
        return;
    }

    try {
        const response = await fetch('assets/muscle-diagram.svg');
        if (!response.ok) {
            throw new Error(`Unable to load muscle diagram (${response.status})`);
        }

        container.innerHTML = await response.text();
    } catch (error) {
        console.error('Failed to load muscle diagram:', error);
        container.innerHTML = '<p class="text-muted">Unable to load muscle diagram.</p>';
    }
}

// State Management
let appState = {
    setup: {
        sport: '',
        location: '',
        focus: '',
        muscleGroup: '',
        level: 'intermediate',
        workoutLength: 60,
        sections: [
            { name: 'Warm Up', color: '#FFD700' },
            { name: 'Main Work', color: '#FF6347' },
            { name: 'Cool Down', color: '#4682B4' },
            { name: 'Recovery', color: '#32CD32' }
        ],
        timeline: []
    },
    session: {
        currentDrillIndex: 0,
        drills: [],
        timerInterval: null,
        timeRemaining: 0,
        totalTime: 0,
        isPaused: false,
        timerStarted: false
    }
};

function applySportPresetFromQuery() {
    const params = new URLSearchParams(window.location.search);
    const sport = params.get('sport');
    const location = params.get('location');
    const focus = params.get('focus');
    const workoutLength = params.get('workoutLength');

    if (sport) {
        const sportInput = document.getElementById('sport');
        if (sportInput) {
            sportInput.value = sport;
        }
        // Keep the Quick Start sport switcher (scripts/profile.js) in sync
        // so clicking "Start Quick Workout" doesn't stomp this back to the
        // saved default sport.
        if (typeof window !== 'undefined') {
            window.__quickStartSportOverride = sport;
        }
        if (typeof renderSportSwitcher === 'function') renderSportSwitcher();
        if (typeof prefillQuickStartFields === 'function') prefillQuickStartFields(sport);
    }

    if (location) {
        const locationInput = document.getElementById('location');
        if (locationInput) {
            locationInput.value = location;
        }
    }

    if (focus) {
        const focusInput = document.getElementById('focus');
        if (focusInput) {
            focusInput.value = focus;
        }
    }

    if (workoutLength) {
        const workoutLengthInput = document.getElementById('workoutLength');
        if (workoutLengthInput) {
            workoutLengthInput.value = workoutLength;
        }
        updateSliderValue();
    }
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {

    // If this page load came from a sport landing page's "Start a
    // session" link (e.g. index.html?sport=Basketball), always land
    // on the setup form with the field filled in — don't silently
    // resume a previous in-progress session that may still be saved
    // in localStorage.
    const incomingParams = new URLSearchParams(window.location.search);
    if (incomingParams.has('sport')) {
        const saved = localStorage.getItem('cognicoach-state');
        if (saved) {
            try {
                const parsedState = JSON.parse(saved);
                parsedState.session = {
                    currentDrillIndex: 0,
                    drills: [],
                    timerInterval: null,
                    timeRemaining: 0,
                    totalTime: 0,
                    isPaused: false,
                    timerStarted: false
                };
                localStorage.setItem('cognicoach-state', JSON.stringify(parsedState));
            } catch (e) {
                // If the saved state can't be parsed, leave it alone;
                // loadState() below will handle/ignore it safely.
            }
        }
    }

    // Ensure the Skip-to-End button exists BEFORE loadState() runs.
    // loadState() can synchronously resume an in-progress session (when the
    // current drill was already cached, loadCurrentDrill() never hits an
    // `await`), which calls prepareTimer() immediately. If the button isn't
    // in the DOM yet at that point, prepareTimer()'s attempt to show it is
    // silently a no-op and it stays hidden until the next drill loads.
    ensureSkipToEndButton();

    loadState();

    const params = new URLSearchParams(window.location.search);
    const details = document.querySelector('.seo-section');
    if (details && details.hasAttribute('open')) {
        details.removeAttribute('open');
    }

    applySportPresetFromQuery();
    initializeColorLegend();
    initializeTimeline();
    updateSliderValue();
    loadMuscleDiagram().then(() => {
        initializeMuscleDiagramInteractions();
        // Re-apply any muscle selections (e.g. restored from a saved
        // session) now that the SVG groups actually exist in the DOM.
        syncAllMuscleSelectionStates();
    });
    
    // Update slider value on change
    document.getElementById('workoutLength').addEventListener('input', updateSliderValue);
});

// Create the Skip-to-End button next to the start button if it doesn't
// already exist. Safe to call multiple times. Called both on page load
// (before loadState()) and defensively at the top of prepareTimer(), so
// the button is guaranteed to exist by the time anything tries to show it,
// regardless of call order.
function ensureSkipToEndButton() {
    const startBtn = document.getElementById('startTimerBtn');
    if (!startBtn) return;

    let skipBtn = document.getElementById('skipToEndBtn');
    if (!skipBtn) {
        skipBtn = document.createElement('button');
        skipBtn.id = 'skipToEndBtn';
        skipBtn.className = 'btn btn-secondary';
        skipBtn.style.display = 'none';
        skipBtn.style.marginLeft = '8px';
        skipBtn.textContent = 'Skip this drill';
        skipBtn.addEventListener('click', skipToEnd);
        startBtn.parentNode.insertBefore(skipBtn, startBtn.nextSibling);
    }
}

// The background's pointer tilt now lives in scripts/depth.js so every page has it.
// Update slider display
function updateSliderValue() {
    const slider = document.getElementById('workoutLength');
    const value = document.getElementById('workoutLengthValue');
    value.textContent = slider.value + ' min';
}

// Initialize color legend
function initializeColorLegend() {
    const legend = document.getElementById('colorLegend');
    legend.innerHTML = '';
    
    appState.setup.sections.forEach((section, index) => {
        const item = document.createElement('div');
        item.className = 'legend-item';
        item.innerHTML = `
            <div class="color-picker-wrapper">
                <input type="color" value="${section.color}" aria-label="Colour for section ${index + 1}" onchange="updateSectionColor(${index}, this.value)">
                <input type="text" class="legend-label" value="${section.name}" aria-label="Name of section ${index + 1}" onchange="updateSectionName(${index}, this.value)">
            </div>
        `;
        legend.appendChild(item);
    });
}

// Update section color
function updateSectionColor(index, color) {
    appState.setup.sections[index].color = color;
    updateTimelineColors();
    saveState();
}

// Update section name
function updateSectionName(index, name) {
    appState.setup.sections[index].name = name;
    renderDrillBank();
    saveState();
}

// Initialize timeline and drill bank
function initializeTimeline() {
    renderDrillBank();
    renderTimeline();
}

function clearCurrentWorkoutData() {
    appState.session.drills = [];
    appState.session.currentDrillIndex = 0;
    appState.session.timerInterval = null;
    appState.session.timeRemaining = 0;
    appState.session.totalTime = 0;
    appState.session.isPaused = false;
    appState.session.timerStarted = false;
    saveState();
}

function useDefaultWorkout() {
    // short workouts get fewer, longer drills (about 5 minutes each) instead of eight 2-3 minute ones
    const len = Number((document.getElementById('workoutLength') || {}).value) || appState.setup.workoutLength || 60;
    const shape = len <= 15 ? [0, 1, 1] : len <= 20 ? [0, 1, 1, 2] : len <= 30 ? [0, 1, 1, 1, 2, 3] : [0, 0, 1, 1, 1, 1, 2, 3];
    appState.setup.timeline = shape.map((section, i) => ({ section, id: 'drill-' + Date.now() + '-' + (i + 1) }));
    appState.setup.timelineAuto = true;   // made for this length: Quick Start may remake it for another length
    renderTimeline();
    saveState();
}

// Render timeline
function renderTimeline() {
    const timeline = document.getElementById('timelineBar');
    timeline.innerHTML = '';

    if (appState.setup.timeline.length === 0) {
        const emptyState = document.createElement('div');
        emptyState.className = 'timeline-empty';
        emptyState.textContent = 'Drag section squares here to build your workout timeline.';
        timeline.appendChild(emptyState);
        return;
    }

    appState.setup.timeline.forEach((drill) => {
        const square = createDrillSquare(drill);
        timeline.appendChild(square);
    });
}

function renderDrillBank() {
    const bank = document.getElementById('drillBank');
    bank.innerHTML = '';

    appState.setup.sections.forEach((section, index) => {
        const square = document.createElement('div');
        square.className = 'drill-square';
        square.draggable = true;
        square.id = `bank-section-${index}`;
        square.dataset.source = 'bank';
        square.dataset.section = index;
        square.dataset.label = section.name;
        square.style.backgroundColor = section.color;
        square.textContent = section.name.charAt(0).toUpperCase();
        square.ondragstart = drag;
        // keyboard: Enter or Space adds a drill of this section to the end of the timeline
        square.tabIndex = 0;
        square.setAttribute('role', 'button');
        square.setAttribute('aria-label', 'Add a ' + section.name + ' drill to the timeline');
        square.addEventListener('keydown', (e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            appState.setup.timelineAuto = false;
            appState.setup.timeline.push({ section: index, id: 'drill-' + Date.now() + '-' + Math.floor(Math.random() * 10000) });
            renderTimeline();
            saveState();
            const status = document.getElementById('timelineKbStatus');
            if (status) status.textContent = section.name + ' drill added. ' + appState.setup.timeline.length + ' drills in the timeline.';
        });
        bank.appendChild(square);
    });
}

// Create drill square
function createDrillSquare(drill) {
    const square = document.createElement('div');
    square.className = 'drill-square';
    square.draggable = true;
    square.id = drill.id;
    square.dataset.source = 'timeline';
    square.dataset.section = drill.section;
    square.style.backgroundColor = appState.setup.sections[drill.section].color;
    square.ondragstart = drag;
    // keyboard: Delete or Backspace removes this drill from the timeline
    const name = appState.setup.sections[drill.section].name;
    square.tabIndex = 0;
    square.setAttribute('role', 'button');
    square.setAttribute('aria-label', name + ' drill. Press Delete to remove it.');
    square.addEventListener('keydown', (e) => {
        if (e.key !== 'Delete' && e.key !== 'Backspace') return;
        e.preventDefault();
        const i = appState.setup.timeline.findIndex((x) => x.id === drill.id);
        appState.setup.timelineAuto = false;
        appState.setup.timeline = appState.setup.timeline.filter((x) => x.id !== drill.id);
        renderTimeline();
        saveState();
        const left = document.querySelectorAll('#timelineBar .drill-square');
        if (left.length) left[Math.min(i, left.length - 1)].focus();
        const status = document.getElementById('timelineKbStatus');
        if (status) status.textContent = name + ' drill removed. ' + appState.setup.timeline.length + ' drills left.';
    });
    return square;
}

function clearTimeline() {
    appState.setup.timeline = [];
    renderTimeline();
    saveState();
}

function getDropInsertIndex(dropTarget, event) {
    if (!dropTarget) {
        return appState.setup.timeline.length;
    }

    const timelineSquares = Array.from(document.querySelectorAll('#timelineBar .drill-square'));
    const targetIndex = timelineSquares.indexOf(dropTarget);
    const rect = dropTarget.getBoundingClientRect();
    const insertBeforeTarget = event.clientX < rect.left + (rect.width / 2);

    return insertBeforeTarget ? targetIndex : targetIndex + 1;
}

// Drag and drop functions
function allowDrop(ev) {
    ev.preventDefault();
}

function drag(ev) {
    ev.dataTransfer.setData("text", ev.target.id);
    ev.dataTransfer.setData("source", ev.target.dataset.source || 'timeline');
    ev.dataTransfer.setData("section", ev.target.dataset.section || '');
    ev.target.classList.add('dragging');
}

function drop(ev) {
    ev.preventDefault();
    const data = ev.dataTransfer.getData("text");
    const source = ev.dataTransfer.getData("source");
    const section = ev.dataTransfer.getData("section");
    performDrop({ data, source, section, clientX: ev.clientX, targetEl: ev.target });
}

// Shared drop logic used by both the native (mouse) drag-and-drop handler
// above and the touch drag-and-drop shim below, since touch devices never
// fire dragstart/dragover/drop at all.
function performDrop({ data, source, section, clientX, targetEl }) {
    appState.setup.timelineAuto = false;
    const draggedElement = document.getElementById(data);
    const dropTarget = targetEl.closest('.drill-square');
    const droppedInTimeline = targetEl.id === 'timelineBar' || targetEl.closest('#timelineBar');
    const droppedInTrash = targetEl.id === 'trashBin' || targetEl.closest('#trashBin');

    if (draggedElement) {
        draggedElement.classList.remove('dragging');
    }

    if (droppedInTrash) {
        if (source === 'timeline') {
            appState.setup.timeline = appState.setup.timeline.filter(drill => drill.id !== data);
            renderTimeline();
            saveState();
        }
        return;
    }

    if (!droppedInTimeline) {
        return;
    }

    if (source === 'bank') {
        const newDrill = {
            section: parseInt(section, 10),
            id: 'drill-' + Date.now() + '-' + Math.floor(Math.random() * 10000)
        };

        if (dropTarget && dropTarget.dataset.source === 'timeline') {
            const insertIndex = getDropInsertIndex(dropTarget, { clientX });
            appState.setup.timeline.splice(insertIndex, 0, newDrill);
        } else {
            appState.setup.timeline.push(newDrill);
        }

        renderTimeline();
        saveState();
        return;
    }

    if (source === 'timeline' && draggedElement) {
        const draggedIndex = appState.setup.timeline.findIndex(drill => drill.id === data);
        if (draggedIndex === -1) {
            return;
        }

        const [movedDrill] = appState.setup.timeline.splice(draggedIndex, 1);

        if (dropTarget && dropTarget !== draggedElement && dropTarget.dataset.source === 'timeline') {
            let insertIndex = getDropInsertIndex(dropTarget, { clientX });
            const targetIndexAfterRemoval = appState.setup.timeline.findIndex(drill => drill.id === dropTarget.id);

            if (targetIndexAfterRemoval !== -1 && insertIndex > targetIndexAfterRemoval + 1) {
                insertIndex = targetIndexAfterRemoval + 1;
            }

            appState.setup.timeline.splice(insertIndex, 0, movedDrill);
        } else {
            appState.setup.timeline.push(movedDrill);
        }

        renderTimeline();
        saveState();
    }
}

// ---------------------------------------------------------------------
// Touch drag-and-drop shim.
//
// The workout timeline builder uses the native HTML5 drag-and-drop API
// (draggable="true" / dragstart / dragover / drop), which simply never
// fires on touch devices — so on a phone, dragging drill squares into the
// timeline (or into the trash) did nothing at all. This listens for touch
// gestures on .drill-square elements directly and reuses performDrop()
// above, so touch and mouse behave the same way.
// ---------------------------------------------------------------------
(function initializeTouchDragAndDrop() {
    const DRAG_THRESHOLD_PX = 8;
    let touchDrag = null;

    function createGhost(square) {
        const rect = square.getBoundingClientRect();
        const ghost = square.cloneNode(true);
        ghost.removeAttribute('id');
        ghost.classList.add('drag-ghost');
        ghost.style.position = 'fixed';
        ghost.style.left = rect.left + 'px';
        ghost.style.top = rect.top + 'px';
        ghost.style.width = rect.width + 'px';
        ghost.style.height = rect.height + 'px';
        ghost.style.margin = '0';
        ghost.style.pointerEvents = 'none';
        ghost.style.zIndex = '9999';
        ghost.style.transform = 'scale(1.08)';
        ghost.style.opacity = '0.95';
        document.body.appendChild(ghost);
        return ghost;
    }

    function clearDropHighlight() {
        document.querySelectorAll('.drop-target-active').forEach(el => {
            el.classList.remove('drop-target-active');
        });
    }

    function elementUnderTouch(x, y, ghost) {
        // Hide the ghost so elementFromPoint doesn't just return it.
        ghost.style.display = 'none';
        const el = document.elementFromPoint(x, y);
        ghost.style.display = '';
        return el;
    }

    document.addEventListener('touchstart', event => {
        const square = event.target.closest && event.target.closest('.drill-square');
        if (!square) return;
        const touch = event.touches[0];
        touchDrag = {
            id: square.id,
            source: square.dataset.source || 'timeline',
            section: square.dataset.section || '',
            startX: touch.clientX,
            startY: touch.clientY,
            moved: false,
            ghost: null,
            original: square
        };
    }, { passive: true });

    document.addEventListener('touchmove', event => {
        if (!touchDrag) return;
        const touch = event.touches[0];

        if (!touchDrag.moved) {
            const dx = Math.abs(touch.clientX - touchDrag.startX);
            const dy = Math.abs(touch.clientY - touchDrag.startY);
            if (dx < DRAG_THRESHOLD_PX && dy < DRAG_THRESHOLD_PX) return;
            touchDrag.moved = true;
            touchDrag.original.classList.add('dragging');
            touchDrag.ghost = createGhost(touchDrag.original);
        }

        // We're now dragging — stop the page itself from scrolling.
        event.preventDefault();

        touchDrag.ghost.style.left = (touch.clientX - touchDrag.ghost.offsetWidth / 2) + 'px';
        touchDrag.ghost.style.top = (touch.clientY - touchDrag.ghost.offsetHeight / 2) + 'px';

        const under = elementUnderTouch(touch.clientX, touch.clientY, touchDrag.ghost);
        clearDropHighlight();
        if (!under) return;

        const dropSquare = under.closest('.drill-square');
        const dropZone = under.closest('#timelineBar') || under.closest('#trashBin');
        if (dropSquare && dropSquare !== touchDrag.original) {
            dropSquare.classList.add('drop-target-active');
        } else if (dropZone) {
            dropZone.classList.add('drop-target-active');
        }
    }, { passive: false });

    function endTouchDrag(event) {
        if (!touchDrag) return;
        clearDropHighlight();
        touchDrag.original.classList.remove('dragging');
        if (touchDrag.ghost) {
            touchDrag.ghost.remove();
        }

        if (touchDrag.moved && event.changedTouches && event.changedTouches[0]) {
            const touch = event.changedTouches[0];
            const under = document.elementFromPoint(touch.clientX, touch.clientY);
            if (under) {
                performDrop({
                    data: touchDrag.id,
                    source: touchDrag.source,
                    section: touchDrag.section,
                    clientX: touch.clientX,
                    targetEl: under
                });
            }
        }

        touchDrag = null;
    }

    document.addEventListener('touchend', endTouchDrag);
    document.addEventListener('touchcancel', endTouchDrag);
})();

// Update timeline colors
function updateTimelineColors() {
    renderDrillBank();

    const squares = document.querySelectorAll('#timelineBar .drill-square');
    squares.forEach(square => {
        const drill = appState.setup.timeline.find(d => d.id === square.id);
        if (drill) {
            square.style.backgroundColor = appState.setup.sections[drill.section].color;
        }
    });
}

// Start session
async function startSession() {
    const hasCurrentWorkoutData = appState.session.drills.length > 0;

    if (hasCurrentWorkoutData) {
        const shouldClear = confirm('You have an unfinished workout in progress. Starting a new one will clear it. Continue?');
        if (!shouldClear) {
            return;
        }
        clearCurrentWorkoutData();
    }

    // Collect form data
    appState.setup.sport = document.getElementById('sport').value || 'General';

    // Canonicalize the sport name (e.g. "swim" -> "Swimming") BEFORE it's
    // used for anything else below, so learned preferences, session
    // history, and Competition Mode notes all group under one consistent
    // key regardless of exactly how it was typed this time. See
    // scripts/sport-normalize.js.
    if (typeof normalizeSportName === 'function') {
        try {
            appState.setup.sport = await normalizeSportName(appState.setup.sport);
            const sportInput = document.getElementById('sport');
            if (sportInput) sportInput.value = appState.setup.sport;
        } catch (e) {
            console.warn('Sport normalization failed, continuing with the raw value:', e);
        }
    }

    appState.setup.location = document.getElementById('location').value || 'Any';
    appState.setup.focus = document.getElementById('focus').value || 'General';
    appState.setup.muscleGroup = document.getElementById('muscleGroup').value || 'Full Body';
    // The #level select is "Auto" (blank) by default — if it's blank,
    // getLevelFieldForApi() sends the user's raw age instead, so the level
    // field the worker sees is either an explicit skill-level word or a
    // number, depending on whether the user overrode it.
    appState.setup.level = (typeof getLevelFieldForApi === 'function')
        ? getLevelFieldForApi(document.getElementById('level').value, appState.setup.sport)
        : (document.getElementById('level').value || 'intermediate');
    appState.setup.workoutLength = parseInt(document.getElementById('workoutLength').value);
    // Training program (scripts/programs.js): starting the program's next session (its focus is in the
    // focus field) makes this a program session; its key work goes with every drill request.
    appState.setup.program = null;
    if (window.CogniPrograms) {
        try { appState.setup.program = window.CogniPrograms.matchSetup(appState.setup); } catch (e) {}
    }

    // Validate
    if (appState.setup.timeline.length === 0) {
        alert('Please add at least one drill to your workout!');
        return;
    }

    // Teach the personalization system what was actually chosen, so
    // Quick Start gets smarter defaults next time (see scripts/profile.js).
    if (typeof recordSessionPreferences === 'function') {
        recordSessionPreferences(appState.setup);
    }

    // Kick off Competition Mode's background note-taking for this sport.
    // Deliberately NOT awaited — this should never delay the workout the
    // person is about to do. See scripts/competition.js.
    if (typeof generateCompetitionNotes === 'function') {
        generateCompetitionNotes({ ...appState.setup });
    }

    // Calculate drill times (smart, human-friendly distribution)
    const totalSeconds = appState.setup.workoutLength * 60;
    const drillCount = appState.setup.timeline.length;

    const times = computeDrillTimes(totalSeconds, drillCount);

    // Prepare drills
    appState.session.drills = appState.setup.timeline.map((drill, index) => ({
        ...drill,
        drillTime: times[index] || Math.max(5, Math.floor(totalSeconds / Math.max(1, drillCount))),
        sectionName: appState.setup.sections[drill.section].name,
        generatedDrill: null
    }));

    // blend mode: some main drills carry the program session's key work (scripts/programs.js)
    if (appState.setup.program && window.CogniPrograms && window.CogniPrograms.planDrills) {
        try { window.CogniPrograms.planDrills(appState.session.drills, appState.setup.program); } catch (e) {}
    }
    // conditioning drills (or every main drill, if chosen) run as work / rest intervals (scripts/workout-intervals.js)
    if (window.CogniIntervals) {
        try { window.CogniIntervals.planDrills(appState.session.drills, appState.setup); } catch (e) {}
    }

    appState.session.currentDrillIndex = 0;
    appState.session.finished = false;
    appState.session.startedAt = Date.now();   // XP boosts running when the session started still count
    appState.session.usedCoachMode = false;

    // Show session view
    document.getElementById('setupView').style.display = 'none';
    document.getElementById('sessionView').classList.add('active');
    document.getElementById('marketingIntro')?.classList.add('hidden');

    // Load first drill
    focusDrillOnRender = true;
    loadCurrentDrill();
    saveState();
}

// ---- Drill prefetch --------------------------------------------------------
// While the athlete works through drill N, drill N+1 is generated in the background, so "Next
// Drill" is usually instant. Same request as before (including recentDrills, which by then holds
// every drill shown so far), one drill ahead only, so quality and backend load are unchanged.
const drillPrefetch = new Map();   // drills array index -> { drills, promise }

function buildDrillRequest(drill) {
    const request = {
        sport: appState.setup.sport,
        focus: appState.setup.focus,
        "muscle group": appState.setup.muscleGroup,
        level: appState.setup.level,
        "drill time": drill.drillTime,
        section: drill.sectionName,
        location: appState.setup.location
    };
    // Adaptive coach (scripts/coach-adapt.js): today's readiness and the athlete's
    // "too easy / too hard" feedback nudge the intensity of drills not generated yet.
    let req = request;
    if (window.CogniCoachAdapt) {
        try { req = window.CogniCoachAdapt.adjustRequest(request, drill); } catch (e) {}
    }
    if (appState.setup.program && window.CogniPrograms) {
        try { req = window.CogniPrograms.applyRequest(req, appState.setup.program, drill); } catch (e) {}
    }
    if (window.CogniIntervals) {
        try { req = window.CogniIntervals.applyRequest(req, drill); } catch (e) {}
    }
    // Your coach (scripts/coach-profile.js): the athlete's own description and what the coach has
    // learned from their training ride along in the focus field the backend already uses.
    if (window.CogniCoachProfile) {
        try { req = window.CogniCoachProfile.apply(req, appState.setup.sport); } catch (e) {}
    }
    return req;
}

// Throw away the prepared next drill (if it hasn't been shown yet) and prepare it again,
// e.g. after the athlete says the current one is too easy or too hard.
function refreshUpcomingDrill() {
    const index = appState.session.currentDrillIndex + 1;
    const drill = appState.session.drills[index];
    if (!drill) return;
    const pending = drillPrefetch.get(index);
    if (pending) pending.cancelled = true;
    drillPrefetch.delete(index);
    drill.generatedDrill = null;
    saveState();
    setTimeout(() => prefetchDrill(index), 200);
}

function prefetchDrill(index) {
    const drills = appState.session.drills;
    const drill = drills && drills[index];
    if (!drill || drill.generatedDrill || drillPrefetch.has(index)) return;
    const entry = { drills, promise: null };
    entry.promise = getDrill(buildDrillRequest(drill)).then((data) => {
        if (entry.cancelled) return data;
        // only keep it if this is still the same session
        if (appState.session.drills === drills && drills[index] && !drills[index].generatedDrill) {
            drills[index].generatedDrill = data;
            saveState();
        }
        return data;
    }).catch((error) => {
        console.warn('Prefetching the next drill failed (it will load normally):', error);
        drillPrefetch.delete(index);
        throw error;
    });
    entry.promise.catch(() => {});
    drillPrefetch.set(index, entry);
}

// Load current drill
async function loadCurrentDrill() {
    const drill = appState.session.drills[appState.session.currentDrillIndex];
    
    emitSessionEvent('drill-loading', { index: appState.session.currentDrillIndex });
    // Show loading
    document.getElementById('loadingContainer').classList.add('active');
    document.getElementById('drillContent').classList.add('hidden');

    // Prepare data for getDrill
    const drillRequest = buildDrillRequest(drill);

    try {
        const index = appState.session.currentDrillIndex;
        const pending = drillPrefetch.get(index);
        let prefetched = null;
        if (!drill.generatedDrill && pending && !pending.cancelled && pending.drills === appState.session.drills) {
            prefetched = await pending.promise.catch(() => null);   // already on its way: wait for it
        }
        drillPrefetch.delete(index);
        // The first drill is a warm-up: start it instantly from the coach's warm-up routines (the drill
        // library) while the AI writes the rest of the session - no wait after pressing Start.
        let instant = null;
        if (!drill.generatedDrill && !prefetched && index === 0 && /warm/i.test(drill.sectionName || '') && window.CogniDrillFallback) {
            try { instant = await window.CogniDrillFallback.pick(drillRequest, { instant: true }); } catch (e) { instant = null; }
        }
        const drillData = drill.generatedDrill
            ? normalizeDrillData(
                typeof drill.generatedDrill === 'string'
                    ? parseDrillResponse(drill.generatedDrill)
                    : drill.generatedDrill
            )
            : instant ? { ...normalizeDrillData(instant), instantWarmup: true } : prefetched || await getDrill(drillRequest);

        if (!drill.generatedDrill) {
            appState.session.drills[appState.session.currentDrillIndex].generatedDrill = drillData;
            saveState();
        }

        renderDrill(drill, drillData);
        // start on the next drill while this one is being done
        setTimeout(() => prefetchDrill(appState.session.currentDrillIndex + 1), 300);

    } catch (error) {
        console.error('Error loading drill:', error);
        // Show error state
        document.getElementById('loadingContainer').classList.remove('active');
        document.getElementById('drillContent').classList.remove('hidden');
        document.getElementById('drillName').textContent = 'Error Loading Drill';
        document.getElementById('drillDescription').innerHTML = 'There was an error loading the drill. Please try again.';
        delete document.getElementById('timerStatus').dataset.idle; document.getElementById('timerStatus').textContent = 'Unable to load the drill.';
    }
}

// The Cerebras key lives only on the Worker now — it never ships to
// the browser, so there's nothing here to hide or encode anymore.
const DRILL_API_URL = "https://cognicoach-backend.bodhishanbhag.workers.dev/api/drill";
const PRODUCTION_URL = "https://cognicoachai.com/CogniCoachV1/";

// Turnstile site keys are public by design (unlike the secret key, which
// only lives on the Worker) — safe to have here in plain view.
const TURNSTILE_SITE_KEY = "0x4AAAAAAD1cShM7YT2v5dHL";

// ---- Invisible Turnstile bot check for drill generation ----------------
// Rendered once, in "invisible" mode (no checkbox, no visible UI at all
// unless Cloudflare decides an interactive challenge is actually needed).
//
// Tokens are single-use and expire ~5 minutes after being issued, so we
// can't fetch all 8 drills' tokens once and stockpile them — by drill 5
// or 6 an early one would likely be stale. Instead we PREFETCH one token
// ahead of time and hide the wait behind time the user is already
// spending elsewhere:
//   - The very first token starts fetching the moment Turnstile's script
//     loads, in parallel with the person filling out the setup form.
//   - Every subsequent token starts fetching immediately after the
//     current one gets used, hidden behind the time they spend on that
//     drill before clicking "Next Drill."
// If a prefetched token turns out to be stale by the time it's used
// (e.g. someone lingers on a drill for a while), getDrill() transparently
// retries once with a freshly fetched token instead of showing an error.
let turnstileWidgetId = null;
let pendingTurnstileResolve = null;
let pendingTurnstileReject = null;
let turnstileBusy = false;       // true while an execute() call is in flight
let prefetchedToken = null;      // a token fetched ahead of time, ready to use
let prefetchInFlight = null;     // promise for a prefetch currently running

function onTurnstileLoad() {
    turnstileWidgetId = turnstile.render('#turnstileContainer', {
        sitekey: TURNSTILE_SITE_KEY,
        size: 'invisible',
        callback: (token) => {
            turnstileBusy = false;
            if (pendingTurnstileResolve) {
                pendingTurnstileResolve(token);
                pendingTurnstileResolve = null;
                pendingTurnstileReject = null;
            }
        },
        'error-callback': () => {
            turnstileBusy = false;
            if (pendingTurnstileReject) {
                pendingTurnstileReject(new Error('Bot check failed to load. Please refresh and try again.'));
                pendingTurnstileResolve = null;
                pendingTurnstileReject = null;
            }
        }
    });

    // Start warming up the first token right away, while the person is
    // still filling out the setup form — by the time they click "Begin
    // Session," this is usually already done.
    prefetchNextToken();
}

// Low-level: actually asks Cloudflare for one fresh token.
function getTurnstileToken() {
    return new Promise((resolve, reject) => {
        if (typeof turnstile === 'undefined' || turnstileWidgetId === null) {
            reject(new Error('Bot check isn\'t ready yet. Please wait a moment and try again.'));
            return;
        }
        if (turnstileBusy) {
            reject(new Error('Bot check already in progress.'));
            return;
        }
        turnstileBusy = true;
        pendingTurnstileResolve = resolve;
        pendingTurnstileReject = reject;
        turnstile.reset(turnstileWidgetId);
        turnstile.execute(turnstileWidgetId);
    });
}

// Kicks off a background token fetch and stashes the result for later use.
// Safe to call repeatedly — won't start a second fetch while one's running.
function prefetchNextToken() {
    if (prefetchInFlight) return prefetchInFlight;

    prefetchInFlight = getTurnstileToken()
        .then((token) => {
            prefetchedToken = token;
        })
        .catch((error) => {
            console.warn('Prefetching Turnstile token failed:', error);
            // Leave prefetchedToken null — a fresh fetch will be tried
            // the next time a token is actually needed.
        })
        .finally(() => {
            prefetchInFlight = null;
        });

    return prefetchInFlight;
}

// Hands back a token for immediate use — the prefetched one if it's
// ready, or fetches one fresh on the spot as a fallback (e.g. if the
// person clicks through faster than the prefetch could finish).
async function consumeToken() {
    if (prefetchInFlight) {
        await prefetchInFlight;
    }
    if (prefetchedToken) {
        const token = prefetchedToken;
        prefetchedToken = null;
        return token;
    }
    return getTurnstileToken();
}

// sessionStorage clears automatically when the tab is closed, which
// is exactly the "remember for this tab only" behavior we want.
function getAppPassword() {
    const isProduction = window.location.href.startsWith(PRODUCTION_URL);
    if (isProduction) {
        return null; // production requests don't need a password
    }

    let password = sessionStorage.getItem("cognicoach_dev_password");
    if (!password) {
        password = window.prompt("This isn't the production site. Enter the dev password to generate drills:");
        if (password) {
            sessionStorage.setItem("cognicoach_dev_password", password);
        }
    }
    return password;
}

async function requestDrillFromApi(drillRequest, turnstileToken) {
    const temperatureInput = String(document.getElementById("temperature").value || '').trim();
    const temperature = temperatureInput === '' ? NaN : Number(temperatureInput);

    const payload = {
        ...drillRequest,
        recentDrills: window.globalDrillsList,
        turnstileToken
    };
    if (Number.isFinite(temperature)) {
        payload.temperature = temperature;
    }

    const headers = { "Content-Type": "application/json" };
    const appPassword = getAppPassword();
    if (appPassword) {
        headers["X-App-Password"] = appPassword;
    }

    console.log('Drill request:', payload);
    const response = await fetch(DRILL_API_URL, {
        method: "POST",
        headers,
        body: JSON.stringify(payload)
    });

    if (response.status === 401) {
        // Wrong/missing password — clear it so the next attempt re-prompts.
        sessionStorage.removeItem("cognicoach_dev_password");
    }

    return response;
}

// Any failure (no connection, the service is down, the bot check fails) falls back to a drill from
// CogniCoach's own library (scripts/drill-fallback.js), so the session carries on.
function withTimeLimit(promise, ms, what) {
    let timer;
    const limit = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(what + ' took too long')), ms); });
    return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

async function getDrill(drillRequest) {
    try {
        // a hung bot check or request (weak signal) counts as a failure too, so the library can step in
        return await withTimeLimit(getDrillFromApi(drillRequest), 45000, 'The drill request');
    } catch (error) {
        if (window.CogniDrillFallback) {
            try {
                const fallback = await window.CogniDrillFallback.pick(drillRequest);
                if (fallback) {
                    console.warn('Drill service unavailable - using a drill from the library:', error && error.message);
                    return { ...normalizeDrillData(fallback), fromLibrary: true };
                }
            } catch (e) { /* no library either: report the original problem */ }
        }
        throw error;
    }
}

async function getDrillFromApi(drillRequest) {
    let turnstileToken;
    try {
        turnstileToken = await withTimeLimit(consumeToken(), 15000, 'The bot check');
    } catch (error) {
        console.error("Turnstile check failed:", error);
        throw new Error("Bot check failed. Please refresh the page and try again.");
    }

    try {
        let response = await requestDrillFromApi(drillRequest, turnstileToken);

        if (response.status === 403) {
            // Likely a stale prefetched token (e.g. the person lingered
            // on the previous drill past the ~5 minute token lifetime).
            // Retry once, transparently, with a freshly fetched token
            // rather than surfacing an error for something the person
            // didn't actually do wrong.
            console.warn("Drill request rejected (403) — retrying with a fresh Turnstile token.");
            const freshToken = await getTurnstileToken();
            response = await requestDrillFromApi(drillRequest, freshToken);
        }

        // If the backend ever refuses the longer request (athlete details in the focus field),
        // ask again without them rather than failing the drill.
        if (!response.ok && [400, 413, 422].includes(response.status) && window.CogniCoachProfile) {
            const plain = window.CogniCoachProfile.strip(drillRequest);
            if (plain) {
                console.warn(`Drill request rejected (${response.status}) with athlete details - retrying without them.`);
                const freshToken = await getTurnstileToken();
                response = await requestDrillFromApi(plain, freshToken);
            }
        }

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Drill API error ${response.status}: ${errorText}`);
        }

        const { content } = await response.json();
        console.log('Drill content:', content);

        // Start warming up the token for the NEXT drill now, hidden
        // behind the time the person spends on this one.
        prefetchNextToken();

        return normalizeDrillData(parseDrillResponse(content));
    } catch (error) {
        console.error("Drill request failed:", error);
        throw error;
    }
}

function parseDrillResponse(content) {
    if (typeof content === 'object' && content !== null) {
        return content;
    }

    const rawContent = String(content || '').trim();
    const withoutCodeFence = rawContent
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

    try {
        return JSON.parse(withoutCodeFence);
    } catch (error) {
        const objectStart = withoutCodeFence.indexOf('{');
        const objectEnd = withoutCodeFence.lastIndexOf('}');

        if (objectStart !== -1 && objectEnd !== -1 && objectEnd > objectStart) {
            return JSON.parse(withoutCodeFence.slice(objectStart, objectEnd + 1));
        }

        throw error;
    }
}

function normalizeDrillData(drillData) {
    const normalizedTargetedMuscles =
        drillData?.["targeted muscles"] ||
        drillData?.targetedMuscles ||
        drillData?.targeted_muscles ||
        [];

    // Coaching extras from the drill backend (cues, easier / harder versions): plain text only.
    const textOnly = (t) => String(t || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    const extras = {};
    if (Array.isArray(drillData?.cues)) {
        const cues = drillData.cues.map(textOnly).filter(Boolean).slice(0, 3);
        if (cues.length) extras.cues = cues;
    }
    if (textOnly(drillData?.easier)) extras.easier = textOnly(drillData.easier).slice(0, 200);
    if (textOnly(drillData?.harder)) extras.harder = textOnly(drillData.harder).slice(0, 200);

    if (drillData?.fromLibrary) extras.fromLibrary = true;   // scripts/drill-fallback.js
    if (drillData?.instantWarmup) extras.instantWarmup = true;
    return {
        ...extras,
        name: drillData?.name || drillData?.Name || 'Drill',
        description: drillData?.description || drillData?.Description || 'No description provided.',
        focus: drillData?.focus || drillData?.Focus || appState.setup.focus || 'General',
        "targeted muscles": Array.isArray(normalizedTargetedMuscles)
            ? normalizedTargetedMuscles
            : String(normalizedTargetedMuscles)
                .split(',')
                .map(item => item.trim())
                .filter(Boolean)
    };
}

function renderDrill(drill, drillData) {
    document.getElementById('loadingContainer').classList.remove('active');
    document.getElementById('drillContent').classList.remove('hidden');

    document.getElementById('currentDrill').textContent = appState.session.currentDrillIndex + 1;
    document.getElementById('totalDrills').textContent = appState.session.drills.length;
    const drillNameEl = document.getElementById('drillName');
    // hyphenated words stay on one line ("Ball-handling", not "Ball- / handling")
    drillNameEl.innerHTML = String(drillData.name || 'Drill').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]).replace(/(\S+-\S+)/g, '<span class="nobr">$1</span>');
    // the 3D animation request names the sport, so a drill is never read as another sport's movement
    drillNameEl.dataset.sport = appState.setup.sport || '';
    // This is innerHTML so <br> tags within the description are used as newlines instead of displaying <br> tags in the text
    document.getElementById('drillDescription').innerHTML = drillData.description || 'No description provided.';
    document.getElementById('drillFocus').textContent = 'Focus: ' + (drillData.focus || appState.setup.focus);

    highlightMuscles(drillData["targeted muscles"] || []);
    // Add this drill to the global drills list (name + description)
    updateGlobalDrillsList(drillData);
    prepareTimer(drill.drillTime);

    if (focusDrillOnRender) {
        focusDrillOnRender = false;
        const title = document.getElementById('drillName');
        if (title) {
            title.setAttribute('tabindex', '-1');
            title.focus({ preventScroll: true });
            const card = title.closest('.card');
            if (card) card.scrollIntoView({ block: 'start', behavior: 'smooth' });
        }
    }
    emitSessionEvent('drill-rendered', {
        index: appState.session.currentDrillIndex,
        total: appState.session.drills.length,
        seconds: drill.drillTime,
        drill: drillData
    });
}


function highlightMuscles(muscles) {
    const muscleAliases = {
        abdominal: 'abs',
        abdominals: 'abs',
        abs: 'abs',
        core: 'abs',
        chest: 'pectorals',
        pecs: 'pectorals',
        pectoral: 'pectorals',
        pectorals: 'pectorals',
        shoulder: 'deltoids',
        shoulders: 'deltoids',
        delt: 'deltoids',
        delts: 'deltoids',
        deltoid: 'deltoids',
        deltoids: 'deltoids',
        bicep: 'biceps',
        biceps: 'biceps',
        tricep: 'triceps',
        triceps: 'triceps',
        forearm: 'forearms',
        forearms: 'forearms',
        lat: 'lats',
        lats: 'lats',
        latissimus: 'lats',
        "latissimus dorsi": 'lats',
        trapezius: 'trapezius',
        trap: 'trapezius',
        traps: 'trapezius',
        oblique: 'obliques',
        obliques: 'obliques',
        quad: 'quads',
        quads: 'quads',
        quadricep: 'quads',
        quadriceps: 'quads',
        hamstring: 'hamstrings',
        hamstrings: 'hamstrings',
        calf: 'calves',
        calves: 'calves',
        glute: 'glutes',
        glutes: 'glutes',
        gluteus: 'glutes',
        adductor: 'adductors',
        adductors: 'adductors'
    };

    resetMuscleSelections();

    const muscleList = Array.isArray(muscles)
        ? muscles
        : String(muscles || '')
            .split(',')
            .map(item => item.trim())
            .filter(Boolean);

    const matchedIds = new Set();

    muscleList.forEach(muscle => {
        const normalizedMuscle = String(muscle)
            .toLowerCase()
            .replace(/[^\w\s-]/g, '')
            .trim();

        if (!normalizedMuscle) {
            return;
        }

        const directMatch = muscleCheckboxIds.find(id => normalizedMuscle === id);
        const aliasMatch = muscleAliases[normalizedMuscle];
        const phraseAliasKey = Object.keys(muscleAliases).find(alias => normalizedMuscle.includes(alias));
        const phraseAliasMatch = phraseAliasKey ? muscleAliases[phraseAliasKey] : null;
        const partialMatch = muscleCheckboxIds.find(id => normalizedMuscle.includes(id) || id.includes(normalizedMuscle));
        const resolvedId = directMatch || aliasMatch || phraseAliasMatch || partialMatch;

        if (resolvedId) {
            matchedIds.add(resolvedId);
        }
    });

    matchedIds.forEach(id => {
        const input = document.getElementById(id);
        if (input) {
            input.dataset.aiSelected = 'true';
            input.dataset.manualSelected = 'false';
            syncMuscleSelectionState(id);
        }
    });
}

function resetMuscleSelections() {
    muscleCheckboxIds.forEach(id => {
        const input = document.getElementById(id);
        if (!input) {
            return;
        }

        input.checked = false;
        input.disabled = false;
        input.dataset.aiSelected = 'false';
        input.dataset.manualSelected = 'false';
        syncMuscleSelectionState(id);
    });
}

function syncMuscleSelectionState(id) {
    const input = document.getElementById(id);
    const label = document.querySelector(`.muscle-groups label[for="${id}"]`);
    const groupId = muscleSvgGroupIds[id];
    const svgGroup = groupId
        ? document.querySelector(`.muscle-groups #muscleSvgHost svg g g[id="${groupId}"]`)
        : null;

    if (!input) {
        return;
    }

    const isAiSelected = input.dataset.aiSelected === 'true';
    const isManualSelected = input.dataset.manualSelected === 'true';

    // Checked = shown as worked (by the AI pick or the user's own pick). The checkbox is visually hidden but
    // keyboard-focusable, so screen reader and keyboard users can toggle muscles too.
    input.checked = isAiSelected || isManualSelected;
    input.disabled = false;

    if (label) {
        label.classList.toggle('ai-selected', isAiSelected);
        label.classList.toggle('manual-selected', isManualSelected);
        const name = label.dataset.muscleName || (label.dataset.muscleName = label.textContent.trim());
        input.setAttribute('aria-label', name + (isAiSelected ? ', worked by this drill' : ''));
    }

    if (svgGroup) {
        svgGroup.classList.toggle('ai-selected', isAiSelected);
        svgGroup.classList.toggle('manual-selected', isManualSelected);
    }
}

function syncAllMuscleSelectionStates() {
    muscleCheckboxIds.forEach(id => syncMuscleSelectionState(id));
}

function toggleManualMuscle(id) {
    const input = document.getElementById(id);
    if (!input) {
        return;
    }

    const isManualSelected = input.dataset.manualSelected === 'true';
    input.dataset.manualSelected = isManualSelected ? 'false' : 'true';
    syncMuscleSelectionState(id);
}

function prepareTimer(seconds) {
    if (appState.session.timerInterval) {
        clearInterval(appState.session.timerInterval);
    }

    appState.session.timerInterval = null;
    appState.session.totalTime = seconds;
    appState.session.timeRemaining = seconds;
    appState.session.isPaused = false;
    appState.session.timerStarted = false;

    document.getElementById('nextDrillContainer').style.display = 'none';
    document.getElementById('startTimerBtn').style.display = 'inline-block';
    ensureSkipToEndButton();
    const skipBtnEl = document.getElementById('skipToEndBtn');
    if (skipBtnEl) { skipBtnEl.style.display = 'inline-block'; skipBtnEl.textContent = 'Skip this drill'; }
    document.getElementById('pauseBtn').textContent = 'Pause';
    document.getElementById('pauseBtn').disabled = true;
    document.getElementById('pauseBtn').setAttribute('aria-pressed', 'false');
    document.getElementById('timerStatus').textContent = 'Drill loaded. Start when you are ready.';
    document.getElementById('timerStatus').dataset.idle = '1';

    updateTimerDisplay();
    saveState();
}

// Start timer
function startTimer() {
    if (appState.session.timerStarted) {
        return;
    }

    if (appState.session.timerInterval) {
        clearInterval(appState.session.timerInterval);
    }

    appState.session.isPaused = false;
    appState.session.timerStarted = true;

    document.getElementById('nextDrillContainer').style.display = 'none';
    document.getElementById('startTimerBtn').style.display = 'none';
    document.getElementById('pauseBtn').textContent = 'Pause';
    document.getElementById('pauseBtn').disabled = false;
    delete document.getElementById('timerStatus').dataset.idle;
    document.getElementById('timerStatus').textContent = 'Timer is running.';
    doneLabel();

    updateTimerDisplay();
    emitSessionEvent('timer', { state: 'running', remaining: appState.session.timeRemaining, total: appState.session.totalTime });

    appState.session.timerInterval = setInterval(() => {
        if (!appState.session.isPaused) {
            appState.session.timeRemaining--;
            const tr = sessionTrack().trained, ix = appState.session.currentDrillIndex;
            tr[ix] = (tr[ix] || 0) + 1;
            doneLabel();

            updateTimerDisplay();
            emitSessionEvent('timer', { state: 'tick', remaining: appState.session.timeRemaining, total: appState.session.totalTime });

            if (appState.session.timeRemaining <= 0) {
                clearInterval(appState.session.timerInterval);
                drillComplete();
            }

            saveState();
        }
    }, 1000);
}

// Update timer display
function updateTimerDisplay() {
    const minutes = Math.floor(appState.session.timeRemaining / 60);
    const seconds = appState.session.timeRemaining % 60;
    document.getElementById('timerDisplay').textContent = 
        `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

    const progress = appState.session.totalTime > 0
        ? ((appState.session.totalTime - appState.session.timeRemaining) / appState.session.totalTime) * 100
        : 0;
    document.getElementById('timerProgressBar').style.width = progress + '%';
}

// Compute human-friendly drill times that sum to totalSeconds.
// Strategy:
// - Choose a sensible granularity based on the ideal per-drill time
// - Round the ideal time to that granularity for each drill
// - Distribute the remaining seconds in granularity-sized steps to drills closest to the ideal
function computeDrillTimes(totalSeconds, count) {
    if (!count || count <= 0) return [];
    const ideal = totalSeconds / count;

    // Choose granularity
    let granularity = 10; // default 10s
    if (ideal < 30) granularity = 5;
    else if (ideal >= 30 && ideal < 60) granularity = 10;
    else if (ideal >= 60 && ideal < 180) granularity = 15;
    else granularity = 30;

    // Initial rounded times
    const times = Array.from({ length: count }, () => 0);
    for (let i = 0; i < count; i++) {
        times[i] = Math.max(granularity, Math.round(ideal / granularity) * granularity);
    }

    let sum = times.reduce((a, b) => a + b, 0);
    let diff = totalSeconds - sum;

    // Helper: compute indexes sorted by how suitable they are to receive adjustments
    const indexPriority = Array.from({ length: count }, (_, i) => i).sort((a, b) => {
        const da = Math.abs(times[a] - ideal);
        const db = Math.abs(times[b] - ideal);
        return da - db; // prefer altering those closest to ideal
    });

    // Apply adjustments in steps of granularity
    const step = granularity;
    while (diff !== 0) {
        if (Math.abs(diff) < step) {
            // If remainder smaller than step, try to absorb it by adjusting a single item
            const i = indexPriority[0];
            times[i] += diff; // can be positive or negative
            diff = 0;
            break;
        }

        // Determine whether to add or subtract
        if (diff > 0) {
            // need to add time: give to the drills that are most under ideal
            let given = false;
            for (const i of indexPriority) {
                times[i] += step;
                diff -= step;
                given = true;
                break;
            }
            if (!given) break;
        } else {
            // need to remove time: remove from drills that are most above ideal but keep >= step
            let removed = false;
            for (const i of indexPriority.slice().reverse()) {
                if (times[i] - step >= Math.max(5, step)) {
                    times[i] -= step;
                    diff += step;
                    removed = true;
                    break;
                }
            }
            if (!removed) {
                // can't remove in steps; break to avoid infinite loop
                break;
            }
        }
    }

    // Final safety: if rounding left a small discrepancy, fix by adjusting first/last
    let finalSum = times.reduce((a, b) => a + b, 0);
    let remaining = totalSeconds - finalSum;
    if (remaining !== 0) {
        // distribute the small remaining (can be positive or negative)
        for (let i = 0; i < count && remaining !== 0; i++) {
            const delta = Math.abs(remaining) <= 1 ? remaining : Math.sign(remaining) * Math.min(Math.abs(remaining), 1);
            times[i] += delta;
            remaining -= delta;
        }
    }

    return times.map(t => Math.max(1, Math.round(t)));
}

// What was really trained: seconds the timer ran per drill (trained) and which drills count as done (done).
// A drill counts once its time runs out, or when "Done, next drill" is pressed after at least 30 seconds
// (or a quarter of its time). "Skip this drill" before Start gives no credit.
function sessionTrack() {
    const s = appState.session;
    if (!s.trained) s.trained = {};
    if (!s.done) s.done = {};
    return s;
}
function drillsDoneCount() {
    const s = sessionTrack();
    return Object.keys(s.done).filter((k) => s.done[k] && Number(k) < s.drills.length).length;
}
function trainedMinutes() {
    const s = sessionTrack();
    const secs = Object.keys(s.trained).reduce((t, k) => t + (s.trained[k] || 0), 0);
    return Math.max(1, Math.round(secs / 60));
}

// the drill counts once it ran this long; until then the button honestly says Skip
function drillCountsNow() {
    const s = sessionTrack();
    return !!s.timerStarted && (s.trained[s.currentDrillIndex] || 0) >= Math.min(30, Math.max(5, (s.totalTime || 0) / 4));
}
function doneLabel() {
    const b = document.getElementById('skipToEndBtn');
    if (!b) return;
    const t = drillCountsNow() ? 'Done, next drill' : 'Skip this drill';
    if (b.textContent !== t) b.textContent = t;
}
// Skip this drill (before Start: no credit) / Done, next drill (while it runs: counts once it ran long enough)
function skipToEnd() {
    const s = sessionTrack(), idx = s.currentDrillIndex;
    if (drillCountsNow()) { s.done[idx] = true; }
    try {
        if (appState.session.timerInterval) {
            clearInterval(appState.session.timerInterval);
        }
    } catch (e) {}

    appState.session.timerInterval = null;
    appState.session.timerStarted = false;
    appState.session.timeRemaining = 0;
    updateTimerDisplay();
    saveState();

    // Advance to next drill
    nextDrill();
}

// Toggle pause
function togglePause() {
    if (!appState.session.timerStarted) {
        return;
    }

    appState.session.isPaused = !appState.session.isPaused;
    document.getElementById('pauseBtn').textContent = appState.session.isPaused ? 'Resume' : 'Pause';
    document.getElementById('pauseBtn').setAttribute('aria-pressed', appState.session.isPaused ? 'true' : 'false');
    document.getElementById('timerStatus').textContent = appState.session.isPaused
        ? 'Timer paused.'
        : 'Timer is running.';
    emitSessionEvent('timer', { state: appState.session.isPaused ? 'paused' : 'running', remaining: appState.session.timeRemaining, total: appState.session.totalTime });
    saveState();
}

// Drill complete
function drillComplete() {
    sessionTrack().done[appState.session.currentDrillIndex] = true;
    appState.session.timerStarted = false;
    appState.session.timerInterval = null;
    document.getElementById('startTimerBtn').style.display = 'none';
    document.getElementById('pauseBtn').disabled = true;
    document.getElementById('timerStatus').textContent = 'Drill complete.';
    const skipBtnEl = document.getElementById('skipToEndBtn');
    if (skipBtnEl) skipBtnEl.style.display = 'none';
    document.getElementById('nextDrillContainer').style.display = 'block';
    saveState();
    emitSessionEvent('timer', { state: 'complete', remaining: 0, total: appState.session.totalTime });
}

// Next drill
function nextDrill() {
    focusDrillOnRender = true;
    appState.session.currentDrillIndex++;

    if (appState.session.currentDrillIndex >= appState.session.drills.length) {
        // Session complete
        sessionComplete();
    } else {
        loadCurrentDrill();
    }
}

// Session complete
function sessionComplete() {
    if (appState.session.timerInterval) {
        clearInterval(appState.session.timerInterval);
    }

    // every drill skipped: nothing to save or celebrate
    if (drillsDoneCount() === 0) {
        returnToSetup();
        window.scrollTo(0, 0);
        return;
    }
    logSessionToHistory(true);
    appState.session.finished = true;
    saveState();
    document.getElementById('drillContent').classList.add('hidden');
    document.getElementById('sessionComplete').classList.remove('hidden');
    emitSessionEvent('session-end', { completed: true });
    const doneTitle = document.querySelector('#sessionComplete .drill-name');
    if (doneTitle) { doneTitle.setAttribute('tabindex', '-1'); doneTitle.focus(); }
}

// End session early: ask on the page (no browser pop-up), then show the recap for the drills that were done.
// With no drill finished yet there is nothing to recap, so it goes back to the setup screen.
function endSessionEarly() {
    const link = document.querySelector('.end-early-link');
    if (!link) { return; }
    let box = document.getElementById('endEarlyConfirm');
    if (box) { box.querySelector('[data-end-yes]').focus(); return; }
    const done = drillsDoneCount(), total = appState.session.drills.length;
    box = document.createElement('div');
    box.id = 'endEarlyConfirm';
    box.className = 'end-early-confirm';
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'End the session early?');
    box.innerHTML = '<p>' + (done > 0
        ? 'End now? You finished ' + done + ' of ' + total + ' drills, and they will be saved.'
        : 'End now? You have not finished a drill yet, so nothing will be saved.') + '</p>' +
        '<div class="end-early-actions"><button type="button" class="btn btn-secondary" data-end-no>Keep going</button>' +
        '<button type="button" class="btn btn-danger" data-end-yes>End session</button></div>';
    link.hidden = true;
    link.after(box);
    const close = () => { box.remove(); link.hidden = false; link.focus(); };
    box.querySelector('[data-end-no]').addEventListener('click', close);
    box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { close(); } });
    box.querySelector('[data-end-yes]').addEventListener('click', () => {
        box.remove(); link.hidden = false;
        if (appState.session.timerInterval) { clearInterval(appState.session.timerInterval); appState.session.timerInterval = null; }
        if (done > 0) {
            logSessionToHistory(false);
            appState.session.finished = true;
            saveState();
            document.getElementById('drillContent').classList.add('hidden');
            document.getElementById('sessionComplete').classList.remove('hidden');
            emitSessionEvent('session-end', { completed: false, early: true });
            document.getElementById('sessionComplete').scrollIntoView({ block: 'start' });
            const t = document.querySelector('#sessionComplete .drill-name, #sessionComplete .recap-title');
            if (t) { t.setAttribute('tabindex', '-1'); t.focus(); }
        } else {
            returnToSetup();
            window.scrollTo(0, 0);
        }
    });
    box.querySelector('[data-end-yes]').focus();
}

// Log a completed (or partially completed) session for the dashboard's
// streak calendar, goals, badges, and recommendations. Sessions where
// zero drills were done aren't logged, since nothing happened.
function logSessionToHistory(completed) {
    const drillsTotal = appState.session.drills.length;
    const drillsCompleted = drillsDoneCount();
    completed = !!completed && drillsCompleted === drillsTotal;

    if (drillsCompleted <= 0) return;

    const record = {
        date: new Date().toISOString(),
        sport: appState.setup.sport || 'General',
        location: appState.setup.location || '',
        focus: appState.setup.focus || '',
        level: appState.setup.level || 'intermediate',
        workoutLength: trainedMinutes(),   // minutes the timer really ran
        plannedLength: appState.setup.workoutLength || 0,
        actual: true,
        drillsCompleted: drillsCompleted,
        drillsTotal: drillsTotal,
        completed: !!completed
    };
    if (window.CogniCoachAdapt) {
        try { Object.assign(record, window.CogniCoachAdapt.sessionSummary()); } catch (e) {}
    }
    if (appState.session.usedCoachMode) record.coachMode = true;
    if (window.CogniIntervals) {
        try { Object.assign(record, window.CogniIntervals.sessionSummary()); } catch (e) {}
    }
    // A program session counts once it is finished, or nearly (at least 60% of its drills).
    const prog = appState.setup.program;
    if (prog && (completed || drillsCompleted / Math.max(1, drillsTotal) >= 0.6)) {
        record.program = { id: prog.id, step: prog.step };
        if (window.CogniPrograms) {
            try { window.CogniPrograms.complete(prog); } catch (e) { console.warn('Program progress failed:', e); }
        }
    }
    window.__lastSessionReward = null;

    try {
        const history = JSON.parse(localStorage.getItem('cognicoach-history') || '[]');
        history.push(record);
        localStorage.setItem('cognicoach-history', JSON.stringify(history));
    } catch (e) {
        console.error('Failed to log session history:', e);
    }
}

// Return to setup
function returnToSetup() {
    emitSessionEvent('session-end', { completed: false });
    // Reset session
    appState.session = {
        currentDrillIndex: 0,
        drills: [],
        timerInterval: null,
        timeRemaining: 0,
        totalTime: 0,
        isPaused: false,
        timerStarted: false
    };

    // Show setup view
    document.getElementById('sessionView').classList.remove('active');
    document.getElementById('sessionComplete').classList.add('hidden');
    document.getElementById('setupView').style.display = 'block';
    document.getElementById('marketingIntro')?.classList.remove('hidden');
    document.getElementById('drillContent').classList.add('hidden');
    document.getElementById('loadingContainer').classList.remove('active');

    saveState();
}

// Save state to localStorage
function saveState() {
    // a finished session stays on screen for the recap, but is never stored as one to resume
    const snap = appState.session && appState.session.finished
        ? { ...appState, session: { ...appState.session, drills: [], currentDrillIndex: 0, finished: false } }
        : appState;
    localStorage.setItem('cognicoach-state', JSON.stringify(snap));
}

// Load state from localStorage
function loadState() {
    const saved = localStorage.getItem('cognicoach-state');
    if (saved) {
        try {
            const loadedState = JSON.parse(saved);
            
            // Restore setup data
            appState.setup = { ...appState.setup, ...loadedState.setup };
            
            // Restore form fields
            if (loadedState.setup.sport) document.getElementById('sport').value = loadedState.setup.sport;
            if (loadedState.setup.location) document.getElementById('location').value = loadedState.setup.location;
            if (loadedState.setup.focus) document.getElementById('focus').value = loadedState.setup.focus;
            if (loadedState.setup.muscleGroup) document.getElementById('muscleGroup').value = loadedState.setup.muscleGroup;
            if (loadedState.setup.level && typeof PROFILE_LEVELS !== 'undefined' && PROFILE_LEVELS.includes(loadedState.setup.level)) {
                document.getElementById('level').value = loadedState.setup.level;
            }
            if (loadedState.setup.workoutLength) {
                document.getElementById('workoutLength').value = loadedState.setup.workoutLength;
                updateSliderValue();
            }

            // Restore session if active
            if (loadedState.session && loadedState.session.drills && loadedState.session.drills.length > 0) {
                appState.session = {
                    ...appState.session,
                    ...loadedState.session,
                    timerInterval: null
                };
                
                // Show session view
                document.getElementById('setupView').style.display = 'none';
                document.getElementById('sessionView').classList.add('active');
                document.getElementById('marketingIntro')?.classList.add('hidden');
                
                // Reload current drill
                loadCurrentDrill();
            }

        } catch (e) {
            console.error('Error loading state:', e);
        }
    }
}
function initializeMuscleDiagramInteractions() {
    document.querySelectorAll(".muscle-groups #muscleSvgHost svg g g[id]").forEach(function(group) {
        const id = group.id.toLowerCase();
        group.addEventListener('mouseover', function() {
            const label = document.querySelector(`.muscle-groups label[for="${id}"]`);
            if (label) label.classList.add("hover");
        });
        group.addEventListener('mouseout', function() {
            const label = document.querySelector(`.muscle-groups label[for="${id}"]`);
            if (label) label.classList.remove("hover");
        });
        group.addEventListener('click', function(event) {
            event.preventDefault();
            toggleManualMuscle(id);
        });
    });

    const svgHost = document.getElementById('muscleSvgHost');
    if (svgHost) svgHost.setAttribute('aria-hidden', 'true');   // the labels above carry the same info
    document.querySelectorAll('.muscle-groups label[for]').forEach(function(label) {
        label.addEventListener('click', function(event) {
            event.preventDefault();
            toggleManualMuscle(label.htmlFor);
        });
        // keyboard (Space on the focused checkbox)
        const box = document.getElementById(label.htmlFor);
        if (box) box.addEventListener('change', function() { toggleManualMuscle(label.htmlFor); });
    });
}