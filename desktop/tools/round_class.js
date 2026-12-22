class Component extends DCLogic {
  // The round and break screen, shared by all four scenes. Everything real comes in through
  // props.R (a plain snapshot of the round) and props.A (actions). Only small screen things
  // (the hold-to-end bar, the details panel, "What it sees") are kept here.
  constructor(props) {
    super(props);
    this.state = { holding: false, camInfo: false, panel: null, idea: 0 };
  }
  componentWillUnmount() { if (this.holdT) clearTimeout(this.holdT); }
  renderVals() {
    const P = this.props, s0 = this.state, R = P.R || {}, A = P.A || {};
    const nowMs = R.now || Date.now();
    const now = new Date(nowMs);
    const h = now.getHours();
    const t = h >= 5 && h < 11 ? 'morning' : h < 17 && h >= 11 ? 'afternoon' : h >= 17 && h < 20 ? 'evening' : 'night';
/*@SKY*/
    const k = SKY[t] || SKY.afternoon;
    const scene = R.scene || 'garden';
    const nook = scene === 'nook', sky = scene === 'sky';

    const fmtClock = (d) => d.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true });
    const fmt = (m) => { m = Math.floor(m); return m >= 60 ? Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : '') : m + 'm'; };
    const mmss = (secs) => { const x = Math.max(0, Math.ceil(secs - 1e-6)); const hh = Math.floor(x / 3600), mm = Math.floor(x / 60) % 60, ss = x % 60; return (hh ? hh + ':' + (mm < 10 ? '0' : '') : '') + mm + ':' + (ss < 10 ? '0' : '') + ss; };

    const phase = R.phase || 'focus';
    const inFocus = phase === 'focus';
    const ended = phase === 'ended';
    const inBreak = phase === 'break';
    const paused = !!R.paused || !!R.away;
    const total = Math.max(60, (R.planned || 25) * 60);
    const remain = Math.max(0, total - (R.focusedSecs || 0));
    // counting up: the clock shows time focused, and the visual timer fills toward each 25 minutes
    const timeText = R.countUp ? mmss(R.focusedSecs || 0) : mmss(remain);
    const prog = R.countUp ? ((R.focusedSecs || 0) % 1500) / 1500 : (total - remain) / total;
    const toast = inFocus && R.toast ? R.toast : null;
    const nudging = !!toast && toast.kind === 'phone';
    const cam = !!R.camOn;

    // ---------- the camera card ----------
    const camView = R.viewOn !== false, camInfo = s0.camInfo;
    const cs = R.camState;
    const nowRows = cam ? [
      { label: 'You', value: R.camStatus === 'starting' ? 'Starting the camera' : paused ? (R.away ? 'Away from the desk' : 'Taking a pause') : cs && cs.presence === 'away' ? 'Not seen' : 'At your desk', color: cs && cs.presence === 'away' ? '#D9C27A' : '#9DBB6A' },
      { label: 'Phone', value: cs && cs.phone ? 'In your hand' : 'Not seen', color: cs && cs.phone ? '#E3B341' : '#9DBB6A' },
      { label: 'Posture', value: !cs || !cs.posture ? 'Not checked yet' : cs.posture.learning ? 'Learning how you sit' : cs.posture.slumps.length ? 'Slumping a bit' : 'Sitting well', color: cs && cs.posture && cs.posture.slumps.length ? '#C58BB0' : '#9DBB6A' },
      { label: 'Camera', value: !cs || cs.health === 'ok' ? 'Clear picture' : cs.health === 'covered' ? 'Looks covered' : 'Picture froze', color: !cs || cs.health === 'ok' ? '#9DBB6A' : '#D98A5F' }
    ] : [{ label: 'Camera', value: R.camProblem ? 'Could not start' : 'Off this round', color: '#8F846E' }];
    const span = Math.max(1, nowMs - (R.startAt || nowMs));
    const FLAGC = { phone: '#E3B341', away: '#D9C27A', site: '#D98A5F', app: '#D98A5F' };
    const dur = (s) => s >= 60 ? Math.round(s / 60) + ' min' : Math.round(s) + ' s';
    const events = (R.flags || []).map((x) => ({
      at: fmtClock(new Date(x.at)).replace(/\s?[ap]m$/i, ''), what: x.kind === 'site' ? 'Tried ' + x.what : x.kind === 'app' ? 'Opened ' + x.what : x.what,
      dur: x.secs ? dur(x.secs) : '', color: FLAGC[x.kind] || '#D9C27A',
      pos: Math.min(99, Math.max(0, (x.at - R.startAt) / Math.max(span, total * 1000) * 100)).toFixed(1),
      w: Math.max(1.2, (x.secs || 20) * 1000 / Math.max(span, total * 1000) * 100).toFixed(1)
    }));
    const focusedM = Math.floor((R.focusedSecs || 0) / 60);
    const xtra = {
      dateText: now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }),
      clockText: fmtClock(now),
      camView, camInfo,
      camViewOn: camView ? 'true' : 'false', camViewOnBg: camView ? '#6E8E48' : '#8F846E', camViewOnKnob: camView ? 'translateX(12px)' : 'none',
      camInfoOn: camInfo ? 'true' : 'false', camInfoOnBg: camInfo ? '#6E8E48' : '#8F846E', camInfoOnKnob: camInfo ? 'translateX(12px)' : 'none',
      toggleView: () => A.setView && A.setView(!camView), toggleInfo: () => this.setState({ camInfo: !camInfo }),
      picture: cam && camView && R.picture && !R.pip ? 'data:image/jpeg;base64,' + R.picture : '',
      pipOn: !!R.pip && cam && R.phase === 'focus', camExtra: cam && R.phase === 'focus', popOut: () => A.setPip && A.setPip(!R.pip), popLabel: R.pip ? 'Back in this card' : 'Pop out',
      postureReset: () => A.postureHere && A.postureHere(), postureLabel: R.postureDone ? 'Posture reset' : 'Reset posture',
      postureOff: !cs || !cs.posture, postureDone: !!R.postureDone,
      previewAria: cam ? 'What the camera sees' : 'No camera this round',
      personOp: 0, phoneOp: 0, camOffOp: 1, hiddenOp: 0,
      camOffText: cam ? (R.pip ? 'Showing in the floating window' : R.camStatus === 'starting' ? 'Starting the camera...' : 'Checking. No picture yet.') : R.camProblem ? 'The camera could not start' : 'No camera this round',
      camShort: cam ? (R.camStatus === 'starting' ? 'Starting...' : 'Camera on') : 'No camera', nowRows, events, noEvents: events.length === 0,
      focusSummary: 'Focused ' + focusedM + ' of ' + Math.max(focusedM, Math.round(span / 60000)) + ' min',
      timelineAria: 'This round so far, with ' + events.length + ' moments flagged',
      progPct: (prog * 100).toFixed(1),
      qSunX: t === 'night' ? 740 : t === 'evening' ? 700 : t === 'morning' ? 640 : 700, qSunY: t === 'night' ? 150 : t === 'evening' ? 500 : t === 'morning' ? 470 : 210,
      glowOp: t === 'night' ? 0.16 : 0.45, windowGlow: t === 'night' || t === 'evening' ? 1 : 0.35, windowHalo: t === 'night' ? 0.35 : t === 'evening' ? 0.25 : 0, treeFar: k.tree
    };

/*@SC*/
    const sc = SC[t] || SC.afternoon;
    const shrubOn = R.shrubert !== false;
    Object.assign(xtra, {
      shrubVis: shrubOn ? 1 : 0, shrubOnA: shrubOn ? 'true' : 'false', shrubOnBg: shrubOn ? '#6E8E48' : '#8F846E', shrubOnKnob: shrubOn ? 'translateX(12px)' : 'none',
      toggleShrub: () => A.toggleShrub && A.toggleShrub(),
      wallFill: sc.wall, lampGlow: sc.lamp, dayLight: sc.day, frameCol: sc.frame, rayOp: sc.rays, lightsOp: sc.lights,
      nSunX: sc.nsx, nSunY: sc.nsy, nSunR: Math.round(k.sr * 0.7), hSunX: sc.hsx, hSunY: sc.hsy
    });

/*@VIS*/

    // ---------- the break ----------
    const bsecs = Math.max(1, R.breakSecs || 300);
    const bremain = Math.max(0, R.breakLeft ?? bsecs);
    const ending = inBreak && bremain <= 30 && bremain > 0, over = inBreak && bremain <= 0;
    const tt = mmss(bremain);
    const fresh = inBreak && bsecs - bremain < 8; // the first moments: Shrubert cheers
    const panelOpen = s0.panel ?? true;
    const IDEAS = ['Stand up and stretch, arms up high.', 'Go and fill up your water.', nook ? 'Look out of the window for a bit.' : 'Look at something far away for 20 seconds.', 'Step outside for a minute of fresh air.', 'Walk to another room and back.', 'Close your eyes and take five slow breaths.', 'Roll your shoulders and loosen your neck.'];
    const ideaI = s0.idea % IDEAS.length;
    const style = R.timer || 'stem';
    const SK = { ring: 'ring', disc: 'disc', stem: 'stem', blocks: 'blocks', sun: 'arc', bar: 'bar', numbers: 'none' };
    const sk = SK[style] || 'stem';
    const gh = (k.greet || '#F1E7D2').replace('#', ''); const onLight = sky && (parseInt(gh.slice(0, 2), 16) * 0.3 + parseInt(gh.slice(2, 4), 16) * 0.59 + parseInt(gh.slice(4, 6), 16) * 0.11) < 128;
    const showNum = R.numbers !== false || sk === 'none';
    const vf = inBreak ? bremain / bsecs : remain / total;
    const vwarn = inBreak ? (ending || over) : remain <= 60;
    const visFlags = {};
    ['ring', 'disc', 'stem', 'blocks', 'arc', 'bar', 'none'].forEach((x) => { visFlags['vis_' + x] = sk === x; });
    const cheer = fresh, stretch = inBreak && !fresh;
    const shrubLayers = !inBreak ? { cheerOp: 0, stretchOp: 0, cheerCls: '', stretchCls: '', swapOut: '', swapIn: '' } : {
      readOp: 0, nudgeOp: 0, idleOp: 0,
      cheerOp: cheer ? 1 : 0, stretchOp: stretch ? 1 : 0,
      cheerCls: cheer ? 'sh-cheer' : '', stretchCls: stretch ? 'sh-break' : '', swapOut: stretch ? 'rb-swapout' : '', swapIn: stretch ? 'rb-swapin' : ''
    };
    const O = R.result || {};

    const holdStart = () => {
      if (this.holdT) return;
      this.setState({ holding: true });
      this.holdT = setTimeout(() => { this.holdT = null; this.setState({ holding: false }); A.endEarly && A.endEarly(); }, 2000);
    };
    const holdEnd = () => { if (this.holdT) { clearTimeout(this.holdT); this.holdT = null; } if (this.state.holding) this.setState({ holding: false }); };

    const todayMin = (R.todayMin || 0) + (inFocus ? (R.focusedSecs || 0) / 60 : 0);
    const goal = R.goalMin || 120;
    const roundNo = R.roundNo || 1;
    return {
      ...xtra,
      glass: k.glass, treeFar: k.tree, inkSoft: k.ink, birdOpacity: k.birds, glow: k.glow, dotFlower: k.dot, tuft: k.tuft,
      shrubBody: k.sb, shrubShade: k.ss, shrubHi: k.sh,
      skyTop: k.top, skyMid: k.mid, skyLow: k.low,
      sunFill: k.sun, sunX: k.sx, sunY: k.sy, sunR: k.sr, craterX: k.sx - 10, craterY: k.sy - 8,
      cloud: k.cloud, hill1: k.h[0], hill2: k.h[1], hill3: k.h[2], hill4: k.h[3],
      pathColor: k.path, leaf: k.leaf, shrub: k.shrub, labelFill: k.lf, labelHalo: k.lh, starOpacity: k.stars,
      greetColor: k.greet,
      veilIn: t === 'afternoon' || t === 'morning' ? 'rgba(20,24,16,0.5)' : 'rgba(10,12,18,0.35)',
      veilOut: t === 'afternoon' || t === 'morning' ? 'rgba(20,24,16,0.22)' : 'rgba(10,12,18,0.12)',

      readOp: !paused && !nudging && !ended ? 1 : 0, idleOp: paused || ended ? 1 : 0, nudgeOp: nudging ? 1 : 0,
      subject: R.subject || 'General', subjColor: R.subjColor || '#7FA9C9',
      pausedWord: R.away ? 'Away: clock stopped' : 'Paused',
      lastMinute: inFocus && remain <= 60,
      running: !R.paused, paused: !!R.paused || !!R.away, ended, notEnded: !ended,
      togglePause: () => A.togglePause && A.togglePause(),
      nudging: !!toast, toastText: toast ? toast.text : '', dismissNudge: () => A.dismissToast && A.dismissToast(),
      holdStart, holdEnd, holdKey: (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); holdStart(); } },
      holdIdle: R.countUp ? 'Hold to finish' : 'Hold to end', endNow: () => A.endEarly && A.endEarly(),
      holdScale: s0.holding ? 1 : 0, holdDur: s0.holding ? '2s' : '0.2s', holdLabel: s0.holding ? 'Keep holding' : 'Hold to end',
      endedLine: R.endedLine || '', restart: () => A.leave && A.leave(),

      ...visVals('v', vf, inBreak ? 'break' : 'focus', onLight, vwarn, showNum),
      ...visFlags, ...shrubLayers,
      vInk: sky ? k.greet : '#F1E7D2',
      regionStyle: nook ? 'left: 660px; right: 0' : 'left: 0; right: 0',
      veilAt: '50% 38%',
      isStrike: false, focusUI: inFocus, showBreak: inBreak,
      ending, over, nearEnd: ending || over, calm: inBreak && bremain > 30, canExtend: !R.extended,
      timeText: inBreak ? tt : timeText,
      timeAria: inBreak ? tt.replace(':', ' minutes ') + ' seconds left in your break' : timeText.replace(':', ' minutes ') + ' seconds left in this round',
      breakAria: tt.replace(':', ' minutes ') + ' seconds left in your break',
      breakLabel: 'Break',
      breakNote: R.breakNote || 'Camera resting',
      roundLabel: 'Round ' + roundNo, kicker: ('Round ' + roundNo + ' of ' + (R.roundsGoal || 5) + ' · ' + (R.subject || '')).toUpperCase(),
      nextNo: roundNo + 1,
      gradeWord: O.gradeWord || 'Round done', gradeColor: O.gradeColor || '#9DBB6A', gradeLine: O.gradeLine || '',
      focusText: O.focusText || '',
      barEvents: O.barEvents || [], barAria: 'The round as a bar: ' + ((O.barEvents || []).length ? (O.barEvents || []).length + ' moments flagged' : 'nothing flagged'),
      xpText: O.xpText || '', nectar: !!O.nectarText, nectarText: O.nectarText || '', raiderText: O.raiderText || '', hasRaider: !!O.raiderText,
      todayDone: fmt(todayMin), todayPct: Math.round(Math.min(1, todayMin / goal) * 100) + '%', goalText: fmt(goal),
      idea: IDEAS[ideaI], nextIdea: () => this.setState({ idea: s0.idea + 1 }),
      nextSubject: R.nextSubject || R.subject || 'General', nextColor: R.nextColor || '#7FA9C9', cycleSubject: () => A.cycleSubject && A.cycleSubject(),
      panelOpen, panelOpenA: panelOpen ? 'true' : 'false', panelBtn: panelOpen ? 'Hide' : 'Details', togglePanel: () => this.setState({ panel: !panelOpen }),
      skipStrike: () => {},
      startNext: () => A.startNext && A.startNext(), extend: () => A.extend && A.extend(), leave: () => A.leave && A.leave()
    };
  }
}
